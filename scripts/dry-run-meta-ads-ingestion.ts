import { config as loadDotenv } from "dotenv";
import { createClient } from "@supabase/supabase-js";

type AdAccountRow = {
  id: string;
  tenant_id: string;
  platform: string | null;
  provider: string | null;
  status: string | null;
  access_token: string | null;
  account_id: string | null;
  external_account_id: string | null;
  account_name: string | null;
  metadata: Record<string, unknown> | null;
};

type MetaGraphAccount = {
  id?: string;
  name?: string;
  currency?: string;
  account_status?: string | number | null;
};

type MetaGraphResponse = {
  data?: MetaGraphAccount[];
  error?: {
    message?: string;
    code?: number;
    type?: string;
  };
};

type InventoryCandidate = {
  platform: "meta";
  provider_account_id: string;
  ad_account_id: string;
  name: string;
  currency: string | null;
  status: string;
};

const CONTRACT_DOC_PATH = "docs/ads-platform-ingestion-contract.md";
const REQUIRED_TENANT_ENV = "META_DRY_RUN_TENANT_ID";

const FORBIDDEN_TABLES = [
  "tracking_links",
  "tracking_sessions",
  "click_events",
  "orders",
  "attribution_results",
  "radar/decision serving",
  "ad_platform_exports",
] as const;

const FORBIDDEN_METRICS_FIELDS = ["revenue", "sales_count"] as const;
const FORBIDDEN_ADS_FIELDS = ["id", "tenant_id"] as const;

const CANDIDATE_WRITE_TARGETS = {
  ads: [],
  ad_metrics_daily: [
    "tenant_id",
    "ad_id",
    "date",
    "platform",
    "campaign_id",
    "external_ad_id",
    "spend",
    "impressions",
    "clicks",
    "conversions",
    "ingested_at",
    "updated_at",
  ],
  sync_logs: [
    "tenant_id",
    "platform",
    "account_id",
    "started_at",
    "finished_at",
    "duration_ms",
    "status",
    "records_imported",
    "error_message",
    "metadata",
  ],
  sync_locks: ["tenant_id", "platform", "locked_at"],
} as const;

const CANDIDATE_EXTERNAL_INVENTORY_FIELDS = [
  "platform",
  "provider_account_id",
  "ad_account_id",
  "name",
  "currency",
  "status",
] as const;

function loadEnv() {
  loadDotenv();
  loadDotenv({ path: ".env.local", override: false });
  loadDotenv({ path: "../supabase/.env.local", override: false });
  loadDotenv({ path: "supabase/.env.local", override: false });
}

function maskTenantId(tenantId: string): string {
  if (tenantId.length <= 8) return "***";
  return `${tenantId.slice(0, 4)}...${tenantId.slice(-4)}`;
}

function normalizeMetaStatus(code: string | number | null | undefined): string {
  const n = Number(code);
  if (!Number.isFinite(n)) return "unknown";
  const map: Record<number, string> = {
    1: "active",
    2: "disabled",
    3: "unsettled",
    7: "pending_risk_review",
    8: "pending_settlement",
    9: "in_grace_period",
    100: "pending_closure",
    101: "closed",
    201: "any_active",
  };
  return map[n] ?? "unknown";
}

function isRealConnectedMeta(row: AdAccountRow): boolean {
  const platformOrProvider = (row.platform ?? row.provider ?? "").toLowerCase();
  if (platformOrProvider !== "meta") return false;

  const status = (row.status ?? "").toLowerCase();
  if (!["connected", "active"].includes(status)) return false;

  const token = (row.access_token ?? "").trim();
  if (!token || token.toLowerCase() === "oauth_placeholder") return false;

  const placeholderFlag = row.metadata?.oauth_placeholder === true;
  if (placeholderFlag) return false;

  return true;
}

function assertContractWriteSafety() {
  const metricsFields = new Set<string>(CANDIDATE_WRITE_TARGETS.ad_metrics_daily);
  for (const forbidden of FORBIDDEN_METRICS_FIELDS) {
    if (metricsFields.has(forbidden)) {
      throw new Error(
        `Contrato violado: campo proibido detectado em plano de escrita ad_metrics_daily: ${forbidden}`
      );
    }
  }

  const adsFields = new Set<string>(CANDIDATE_WRITE_TARGETS.ads);
  for (const forbidden of FORBIDDEN_ADS_FIELDS) {
    if (adsFields.has(forbidden)) {
      throw new Error(`Contrato violado: campo proibido detectado em plano de escrita ads: ${forbidden}`);
    }
  }
}

async function fetchMetaAccounts(accessToken: string): Promise<MetaGraphAccount[]> {
  const url = new URL("https://graph.facebook.com/v22.0/me/adaccounts");
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("fields", "id,name,currency,account_status");
  url.searchParams.set("limit", "200");

  const response = await fetch(url.toString(), { method: "GET", cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as MetaGraphResponse | null;

  if (!response.ok || payload?.error) {
    const msg = payload?.error?.message ?? `Meta Graph error (${response.status})`;
    throw new Error(`Falha ao listar Meta adaccounts em modo leitura: ${msg}`);
  }

  return payload?.data ?? [];
}

function buildCandidates(accounts: MetaGraphAccount[]): InventoryCandidate[] {
  return accounts
    .filter((a) => typeof a.id === "string" && a.id.trim().length > 0)
    .map((a) => {
      const id = String(a.id);
      return {
        platform: "meta",
        provider_account_id: id,
        ad_account_id: id,
        name: a.name?.trim() || `Conta ${id.replace(/^act_/, "")}`,
        currency: a.currency?.trim() || null,
        status: normalizeMetaStatus(a.account_status),
      };
    });
}

async function main() {
  loadEnv();

  const fs = await import("node:fs");
  if (!fs.existsSync(CONTRACT_DOC_PATH)) {
    throw new Error(`Contrato não encontrado: ${CONTRACT_DOC_PATH}`);
  }

  const tenantId = process.env[REQUIRED_TENANT_ENV]?.trim();
  if (!tenantId) {
    throw new Error(`Env obrigatória ausente: ${REQUIRED_TENANT_ENV}`);
  }

  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Credenciais de leitura Supabase ausentes (SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("ad_accounts")
    .select(
      "id,tenant_id,platform,provider,status,access_token,account_id,external_account_id,account_name,metadata"
    )
    .eq("tenant_id", tenantId)
    .or("platform.eq.meta,provider.eq.meta")
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`Falha ao ler ad_accounts: ${error.message}`);
  }

  const rows = (data ?? []) as AdAccountRow[];
  const realConnected = rows.filter(isRealConnectedMeta);

  if (realConnected.length === 0) {
    throw new Error("Não há conexão Meta real para o tenant (status conectado/ativo + token válido sem placeholder)");
  }

  const selected = realConnected[0];
  const token = (selected.access_token ?? "").trim();
  if (!token) {
    throw new Error("Conexão Meta encontrada sem access_token válido");
  }

  const metaAccounts = await fetchMetaAccounts(token);
  const candidates = buildCandidates(metaAccounts);

  assertContractWriteSafety();

  const report = {
    dryRun: true,
    tenantIdMasked: maskTenantId(tenantId),
    metaConnectionRowsFound: rows.length,
    metaRealConnectionsFound: realConnected.length,
    metaAccountCount: metaAccounts.length,
    candidateInventoryCount: candidates.length,
    candidateExternalInventoryFields: [...CANDIDATE_EXTERNAL_INVENTORY_FIELDS],
    candidateWriteTargets: CANDIDATE_WRITE_TARGETS,
    accountLevelWritePolicy: {
      writesAdsInThisStep: false,
      reason: "Dry-run atual é account-level e não busca campaigns/ads/insights.",    },
    explicitlyBlockedFields: {
      ad_metrics_daily: [...FORBIDDEN_METRICS_FIELDS],
      ads: [...FORBIDDEN_ADS_FIELDS],
    },
    explicitlyBlockedTables: [...FORBIDDEN_TABLES],
    safetyChecks: {
      writesRevenue: false,
      writesSalesCount: false,
      writesTrackingAttributionRadar: false,
      writesAdPlatformExports: false,
      writesDatabase: false,
    },
    sampleCandidates: candidates.slice(0, 3).map((c) => ({
      platform: c.platform,
      provider_account_id: c.provider_account_id,
      ad_account_id: c.ad_account_id,
      name: c.name,
      currency: c.currency,
      status: c.status,
    })),
    warnings: [
      "Dry-run somente leitura: nenhum insert/update/delete executado.",
      "ad_metrics_daily.revenue e ad_metrics_daily.sales_count permanecem bloqueados para Meta.",
      "ad_metrics_daily.conversions deve ser tratada como conversão de mídia reportada, não venda canônica.",
      "Google Ads fora deste dry-run por limitação de Developer Token em conta de teste.",
    ],
  };

  console.log(JSON.stringify(report, null, 2));
}

main()
  .then(() => {
    process.exitCode = 0;
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    console.error(`DRY_RUN_META_INGESTION_FAILED: ${message}`);
    process.exitCode = 1;
  });
