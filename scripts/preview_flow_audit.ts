import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });
dotenv.config({ path: path.resolve(__dirname, "..", ".env.vercel.production.local") });

type PreviewStateAuditRow = {
  tenant_id: string | null;
  preview_business_key: string | null;
  preview_started_at: string | null;
  preview_consumed_at: string | null;
  preview_block_reason: string | null;
  source_fingerprint: string | null;
  updated_at: string | null;
};

type SubscriptionAuditRow = {
  tenant_id: string | null;
  active: boolean | null;
  updated_at: string | null;
};

function requireEnv(name: string): string {
  const value = (process.env[name] || "").trim();
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

function toIso(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function buildBlockReasonDistribution(rows: PreviewStateAuditRow[]) {
  const distribution: Record<string, number> = {};
  for (const row of rows) {
    const key = (row.preview_block_reason || "").trim() || "none";
    distribution[key] = (distribution[key] || 0) + 1;
  }
  return Object.entries(distribution)
    .sort((a, b) => b[1] - a[1])
    .map(([reason, total]) => ({ reason, total }));
}

function buildBlockedWithoutActiveSubscription(
  rows: PreviewStateAuditRow[],
  activeTenantIds: string[]
) {
  const activeSet = new Set(activeTenantIds);
  const seen = new Set<string>();
  const result: Array<{
    tenant_id: string;
    preview_business_key: string | null;
    preview_block_reason: string | null;
    preview_consumed_at: string | null;
  }> = [];

  for (const row of rows) {
    const tenantId = row.tenant_id;
    if (!tenantId || activeSet.has(tenantId) || seen.has(tenantId)) {
      continue;
    }

    seen.add(tenantId);
    result.push({
      tenant_id: tenantId,
      preview_business_key: row.preview_business_key,
      preview_block_reason: row.preview_block_reason || null,
      preview_consumed_at: toIso(row.preview_consumed_at),
    });
  }

  return result;
}

async function main() {
  const supabaseUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRole = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const supabase = createClient(supabaseUrl, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const [{ data: previewRows, error: previewError }, { data: subscriptionRows, error: subError }] =
    await Promise.all([
      supabase
        .from("preview_state")
        .select(
          "tenant_id,preview_business_key,preview_started_at,preview_consumed_at,preview_block_reason,source_fingerprint,updated_at"
        )
        .order("updated_at", { ascending: false })
        .limit(1000),
      supabase
        .from("subscriptions")
        .select("tenant_id,active,updated_at")
        .eq("active", true)
        .order("updated_at", { ascending: false })
        .limit(1000),
    ]);

  if (previewError) throw previewError;
  if (subError) throw subError;

  const safePreviewRows = (previewRows ?? []) as PreviewStateAuditRow[];
  const safeSubscriptionRows = (subscriptionRows ?? []) as SubscriptionAuditRow[];
  const activeTenantIds = Array.from(
    new Set(safeSubscriptionRows.map((row) => row.tenant_id).filter(Boolean))
  ) as string[];

  const previewsStarted = safePreviewRows.filter((row) => row.preview_started_at);
  const previewsConsumed = safePreviewRows.filter((row) => row.preview_consumed_at);
  const previewsBlocked = safePreviewRows.filter((row) => row.preview_block_reason);
  const blockReasonDistribution = buildBlockReasonDistribution(previewsBlocked);
  const blockedWithoutActiveSubscription = buildBlockedWithoutActiveSubscription(
    previewsBlocked,
    activeTenantIds
  );

  const report = {
    generated_at: new Date().toISOString(),
    totals: {
      preview_rows_observed: safePreviewRows.length,
      previews_iniciados: previewsStarted.length,
      previews_consumidos: previewsConsumed.length,
      previews_bloqueados: previewsBlocked.length,
      tenants_assinatura_ativa: activeTenantIds.length,
      tenants_bloqueados_sem_assinatura_ativa: blockedWithoutActiveSubscription.length,
    },
    distribution_by_preview_block_reason: blockReasonDistribution,
    samples: {
      previews_iniciados: previewsStarted.slice(0, 10),
      previews_consumidos: previewsConsumed.slice(0, 10),
      previews_bloqueados: previewsBlocked.slice(0, 10),
      tenants_assinatura_ativa: activeTenantIds.slice(0, 20),
      tenants_bloqueados_sem_assinatura_ativa: blockedWithoutActiveSubscription.slice(0, 20),
    },
    commands: {
      run_audit: "npx tsx scripts/preview_flow_audit.ts",
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(
    `PREVIEW_FLOW_AUDIT_ERROR: ${error instanceof Error ? error.message : "unknown_error"}`
  );
  process.exit(1);
});
