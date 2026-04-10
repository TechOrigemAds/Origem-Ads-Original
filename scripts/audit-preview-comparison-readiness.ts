import path from "node:path";
import dotenv from "dotenv";
import { getSupabaseAdminClient } from "../lib/supabase-admin";
import { loadInsightContextForTenant } from "../lib/onboarding/insight-context";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });
dotenv.config({ path: path.resolve(__dirname, "..", ".env.vercel.production.local") });

type BlockedReasonBucket =
  | "insufficient_distinct_items"
  | "no_review_signal"
  | "no_best_signal"
  | "same_ad_id_pair"
  | "source_not_allowed"
  | "other";

type TenantAuditRow = {
  tenantId: string;
  source: string;
  decisionsCount: number;
  distinctAdIdsCount: number;
  decisionCodes: string[];
  hasReviewSignal: boolean;
  hasBestSignal: boolean;
  meaningfulComparisonReady: boolean;
  comparisonReason: string | null;
  comparisonPair: {
    reviewAdId: string | null;
    bestAdId: string | null;
  };
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function parseAuditLimit(): number {
  const raw = readEnv("AUDIT_LIMIT");
  const parsed = Number(raw || "60");
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 60;
  }
  return Math.min(Math.floor(parsed), 300);
}

function parseTenantIdsCsv(): string[] {
  const csv = readEnv("AUDIT_TENANT_IDS");
  if (!csv) return [];
  return Array.from(
    new Set(
      csv
        .split(",")
        .map((value) => value.trim())
        .filter((value) => value.length > 0)
    )
  );
}

function toBlockedReasonBucket(row: TenantAuditRow): BlockedReasonBucket {
  if (row.meaningfulComparisonReady) {
    return "other";
  }

  if (
    row.comparisonPair.reviewAdId &&
    row.comparisonPair.bestAdId &&
    row.comparisonPair.reviewAdId === row.comparisonPair.bestAdId
  ) {
    return "same_ad_id_pair";
  }

  if (row.comparisonReason === "insufficient_distinct_items") {
    return "insufficient_distinct_items";
  }

  if (row.comparisonReason === "no_review_signal") {
    return "no_review_signal";
  }

  if (row.comparisonReason === "no_growth_signal") {
    return "no_best_signal";
  }

  if (row.comparisonReason === "heuristic_source_only") {
    return "source_not_allowed";
  }

  return "other";
}

function buildMissingSummary(row: TenantAuditRow): string {
  if (
    row.comparisonPair.reviewAdId &&
    row.comparisonPair.bestAdId &&
    row.comparisonPair.reviewAdId === row.comparisonPair.bestAdId
  ) {
    return "Review e best caíram no mesmo anúncio; faltou pareamento distinto.";
  }

  if (row.distinctAdIdsCount < 2) {
    return "Faltam 2 anúncios distintos com sinal real.";
  }

  if (row.hasBestSignal && !row.hasReviewSignal) {
    return "Existe melhor sinal (SCALE), mas falta sinal de revisão (PAUSE/ADJUST).";
  }

  if (row.hasReviewSignal && !row.hasBestSignal) {
    return "Existe sinal de revisão, mas falta melhor sinal (SCALE).";
  }

  return "Falta combinação mínima de sinais para o par Candidato A.";
}

function isClosestToReady(row: TenantAuditRow): boolean {
  if (row.meaningfulComparisonReady) {
    return false;
  }

  const sameAdPair =
    row.comparisonPair.reviewAdId &&
    row.comparisonPair.bestAdId &&
    row.comparisonPair.reviewAdId === row.comparisonPair.bestAdId;

  const missingOnlyReview =
    row.distinctAdIdsCount >= 2 && row.hasBestSignal && !row.hasReviewSignal;

  return Boolean(missingOnlyReview || sameAdPair);
}

async function resolveTenantIds(limit: number): Promise<string[]> {
  const explicitTenantIds = parseTenantIdsCsv();
  if (explicitTenantIds.length > 0) {
    return explicitTenantIds.slice(0, limit);
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new Error("supabase_admin_unavailable");
  }

  const [radarRows, linksRows] = await Promise.all([
    admin.from("ad_profit_radar").select("tenant_id").limit(limit * 8),
    admin.from("tracking_links").select("tenant_id").limit(limit * 8),
  ]);

  const ids = new Set<string>();
  for (const row of radarRows.data ?? []) {
    const tenantId = (row as { tenant_id?: string | null }).tenant_id ?? null;
    if (tenantId) ids.add(tenantId);
  }
  for (const row of linksRows.data ?? []) {
    const tenantId = (row as { tenant_id?: string | null }).tenant_id ?? null;
    if (tenantId) ids.add(tenantId);
  }

  return Array.from(ids).slice(0, limit);
}

async function buildTenantAuditRow(tenantId: string): Promise<TenantAuditRow> {
  const insight = await loadInsightContextForTenant(tenantId);
  const realDecisions = insight.decisions.filter((decision) => Boolean(decision.adId));
  const distinctAdIds = new Set(
    realDecisions
      .map((decision) => decision.adId)
      .filter((adId): adId is string => Boolean(adId))
  );

  const hasReviewSignal = realDecisions.some(
    (decision) => decision.decisionCode === "PAUSE" || decision.decisionCode === "ADJUST"
  );
  const hasBestSignal = realDecisions.some((decision) => decision.decisionCode === "SCALE");
  const decisionCodes = Array.from(new Set(realDecisions.map((decision) => decision.decisionCode)));

  return {
    tenantId,
    source: insight.source,
    decisionsCount: insight.decisions.length,
    distinctAdIdsCount: distinctAdIds.size,
    decisionCodes,
    hasReviewSignal,
    hasBestSignal,
    meaningfulComparisonReady: insight.meaningfulComparisonReady,
    comparisonReason: insight.comparisonReason,
    comparisonPair: {
      reviewAdId: insight.comparisonPair?.review?.adId ?? null,
      bestAdId: insight.comparisonPair?.best?.adId ?? null,
    },
  };
}

async function main() {
  const appOrigin = readEnv("APP_ORIGIN") || null;
  const limit = parseAuditLimit();
  const tenantIds = await resolveTenantIds(limit);

  const rows: TenantAuditRow[] = [];
  const errors: Array<{ tenantId: string; error: string }> = [];

  for (const tenantId of tenantIds) {
    try {
      const row = await buildTenantAuditRow(tenantId);
      rows.push(row);
    } catch (error) {
      errors.push({
        tenantId,
        error: error instanceof Error ? error.message : "unknown_error",
      });
    }
  }

  const decisionCodeDistribution: Record<string, number> = {};
  for (const row of rows) {
    for (const code of row.decisionCodes) {
      decisionCodeDistribution[code] = (decisionCodeDistribution[code] || 0) + 1;
    }
  }

  const blockedByReason: Record<BlockedReasonBucket, number> = {
    insufficient_distinct_items: 0,
    no_review_signal: 0,
    no_best_signal: 0,
    same_ad_id_pair: 0,
    source_not_allowed: 0,
    other: 0,
  };

  const blockedRows = rows.filter((row) => !row.meaningfulComparisonReady);
  for (const row of blockedRows) {
    const bucket = toBlockedReasonBucket(row);
    blockedByReason[bucket] += 1;
  }

  const topTenantsClosestToReady = rows
    .filter(isClosestToReady)
    .map((row) => ({
      tenantId: row.tenantId,
      distinctAdIdsCount: row.distinctAdIdsCount,
      decisionCodes: row.decisionCodes,
      comparisonReason: row.comparisonReason,
      missingSummary: buildMissingSummary(row),
    }))
    .slice(0, 15);

  const report = {
    ok: errors.length === 0,
    meta: {
      appOrigin,
      auditLimit: limit,
      explicitTenantIdsUsed: parseTenantIdsCsv().length > 0,
    },
    totalTenantsAudited: rows.length,
    tenantsReadyCount: rows.filter((row) => row.meaningfulComparisonReady).length,
    tenantsBlockedCount: blockedRows.length,
    blockedByReason,
    decisionCodeDistribution,
    topTenantsClosestToReady,
    tenants: rows,
    errors,
  };

  console.log(JSON.stringify(report, null, 2));

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "unknown_error",
      },
      null,
      2
    )
  );
  process.exit(1);
});

