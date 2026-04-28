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
  data?: Array<Record<string, unknown>>;
  error?: {
    message?: string;
    code?: number;
    type?: string;
  };
  paging?: {
    next?: string;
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

type MetaGraphCampaign = {
  id?: string;
  name?: string;
  status?: string | null;
  effective_status?: string | null;
  objective?: string | null;
  created_time?: string | null;
  updated_time?: string | null;
};

type MetaGraphAd = {
  id?: string;
  name?: string;
  status?: string | null;
  effective_status?: string | null;
  campaign_id?: string | null;
  adset_id?: string | null;
  created_time?: string | null;
  updated_time?: string | null;
};

type MetaGraphInsight = {
  date_start?: string | null;
  date_stop?: string | null;
  account_id?: string | null;
  campaign_id?: string | null;
  adset_id?: string | null;
  ad_id?: string | null;
  spend?: string | number | null;
  impressions?: string | number | null;
  clicks?: string | number | null;
  cpc?: string | number | null;
  cpm?: string | number | null;
  ctr?: string | number | null;
  frequency?: string | number | null;
};

type CampaignExternalCandidate = {
  platform: "meta";
  ad_account_id_last4: string;
  campaign_id_last4: string;
  name: string;
  status: string | null;
  effective_status: string | null;
  objective: string | null;
  created_time: string | null;
  updated_time: string | null;
};

type AdExternalCandidate = {
  platform: "meta";
  ad_account_id_last4: string;
  campaign_id_last4: string;
  adset_id_last4: string;
  external_ad_id_last4: string;
  name: string;
  status: string | null;
  effective_status: string | null;
  created_time: string | null;
  updated_time: string | null;
};

type InsightExternalCandidate = {
  platform: "meta";
  date_start: string | null;
  date_stop: string | null;
  account_id_last4: string;
  campaign_id_last4: string;
  adset_id_last4: string;
  external_ad_id_last4: string;
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  cpc: number | null;
  cpm: number | null;
  ctr: number | null;
  frequency: number | null;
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

const CANDIDATE_EXTERNAL_INVENTORY_FIELDS = [
  "platform",
  "provider_account_id",
  "ad_account_id",
  "name",
  "currency",
  "status",
] as const;

const INSIGHT_FIELDS_READ = [
  "date_start",
  "date_stop",
  "account_id",
  "campaign_id",
  "adset_id",
  "ad_id",
  "spend",
  "impressions",
  "clicks",
  "cpc",
  "cpm",
  "ctr",
  "frequency",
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

function maskLast4(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (!v) return "none";
  return v.slice(-4);
}

function parseNumberSafe(value: string | number | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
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
  const metricsBlocked = new Set<string>(FORBIDDEN_METRICS_FIELDS);
  const adsBlocked = new Set<string>(FORBIDDEN_ADS_FIELDS);
  if (!metricsBlocked.has("revenue") || !metricsBlocked.has("sales_count")) {
    throw new Error("Contrato violado: bloqueio de campos canônicos de métricas não está íntegro.");
  }
  if (!adsBlocked.has("id") || !adsBlocked.has("tenant_id")) {
    throw new Error("Contrato violado: bloqueio de chaves imutáveis de ads não está íntegro.");
  }
}

function sanitizeMessage(message: string): string {
  return message.replace(/\s+/g, " ").trim().slice(0, 180);
}

async function fetchMetaAccounts(accessToken: string): Promise<MetaGraphAccount[]> {
  const url = new URL("https://graph.facebook.com/v22.0/me/adaccounts");
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("fields", "id,name,currency,account_status");
  url.searchParams.set("limit", "200");

  const response = await fetch(url.toString(), { method: "GET", cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as MetaGraphResponse | null;

  if (!response.ok || payload?.error) {
    const msg = sanitizeMessage(payload?.error?.message ?? `Meta Graph error (${response.status})`);
    throw new Error(`Falha ao listar Meta adaccounts em modo leitura: ${msg}`);
  }

  return (payload?.data as MetaGraphAccount[] | undefined) ?? [];
}

async function fetchMetaEntity<T extends Record<string, unknown>>(
  accessToken: string,
  endpoint: string,
  fields: string,
  limit: number,
  extraParams?: Record<string, string>
): Promise<{ data: T[]; hasNextPage: boolean }> {
  const url = new URL(`https://graph.facebook.com/v22.0/${endpoint}`);
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("fields", fields);
  url.searchParams.set("limit", String(limit));

  if (extraParams) {
    for (const [key, value] of Object.entries(extraParams)) {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url.toString(), { method: "GET", cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as MetaGraphResponse | null;

  if (!response.ok || payload?.error) {
    const msg = sanitizeMessage(payload?.error?.message ?? `Meta Graph error (${response.status})`);
    throw new Error(`http=${response.status}; msg=${msg}`);
  }

  return {
    data: (payload?.data as T[] | undefined) ?? [],
    hasNextPage: Boolean(payload?.paging?.next),
  };
}

function buildAccountCandidates(accounts: MetaGraphAccount[]): InventoryCandidate[] {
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

function buildCampaignCandidates(
  adAccountId: string,
  campaigns: MetaGraphCampaign[]
): CampaignExternalCandidate[] {
  return campaigns
    .filter((c) => typeof c.id === "string" && c.id.trim().length > 0)
    .map((c) => ({
      platform: "meta",
      ad_account_id_last4: maskLast4(adAccountId),
      campaign_id_last4: maskLast4(c.id),
      name: c.name?.trim() || "Campaign sem nome",
      status: c.status ?? null,
      effective_status: c.effective_status ?? null,
      objective: c.objective ?? null,
      created_time: c.created_time ?? null,
      updated_time: c.updated_time ?? null,
    }));
}

function buildAdCandidates(adAccountId: string, ads: MetaGraphAd[]): AdExternalCandidate[] {
  return ads
    .filter((a) => typeof a.id === "string" && a.id.trim().length > 0)
    .map((a) => ({
      platform: "meta",
      ad_account_id_last4: maskLast4(adAccountId),
      campaign_id_last4: maskLast4(a.campaign_id),
      adset_id_last4: maskLast4(a.adset_id),
      external_ad_id_last4: maskLast4(a.id),
      name: a.name?.trim() || "Ad sem nome",
      status: a.status ?? null,
      effective_status: a.effective_status ?? null,
      created_time: a.created_time ?? null,
      updated_time: a.updated_time ?? null,
    }));
}

function buildInsightCandidates(insights: MetaGraphInsight[]): InsightExternalCandidate[] {
  return insights.map((i) => ({
    platform: "meta",
    date_start: i.date_start ?? null,
    date_stop: i.date_stop ?? null,
    account_id_last4: maskLast4(i.account_id),
    campaign_id_last4: maskLast4(i.campaign_id),
    adset_id_last4: maskLast4(i.adset_id),
    external_ad_id_last4: maskLast4(i.ad_id),
    spend: parseNumberSafe(i.spend),
    impressions: parseNumberSafe(i.impressions),
    clicks: parseNumberSafe(i.clicks),
    cpc: parseNumberSafe(i.cpc),
    cpm: parseNumberSafe(i.cpm),
    ctr: parseNumberSafe(i.ctr),
    frequency: parseNumberSafe(i.frequency),
  }));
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
    throw new Error(
      "Credenciais de leitura Supabase ausentes (SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)"
    );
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
  const accountCandidates = buildAccountCandidates(metaAccounts);

  assertContractWriteSafety();

  const warnings: string[] = [];
  const campaignCandidates: CampaignExternalCandidate[] = [];
  const adCandidates: AdExternalCandidate[] = [];
  const insightCandidates: InsightExternalCandidate[] = [];
  const perAccountCounts: Array<{
    account_id_last4: string;
    campaigns: number;
    ads: number;
    insights: number;
    campaigns_has_next_page: boolean;
    ads_has_next_page: boolean;
    insights_has_next_page: boolean;
  }> = [];
  let successfulEntityCalls = 0;
  let insightSuccessfulAccountCount = 0;
  let insightFailedAccountCount = 0;

  for (const account of metaAccounts) {
    const adAccountId = typeof account.id === "string" ? account.id.trim() : "";
    if (!adAccountId) continue;

    let campaignsCount = 0;
    let adsCount = 0;
    let insightsCount = 0;
    let campaignsHasNextPage = false;
    let adsHasNextPage = false;
    let insightsHasNextPage = false;

    try {
      const campaignsResult = await fetchMetaEntity<MetaGraphCampaign>(
        token,
        `${encodeURIComponent(adAccountId)}/campaigns`,
        "id,name,status,effective_status,objective,created_time,updated_time",
        100
      );
      campaignsHasNextPage = campaignsResult.hasNextPage;
      const builtCampaigns = buildCampaignCandidates(adAccountId, campaignsResult.data);
      campaignsCount = builtCampaigns.length;
      campaignCandidates.push(...builtCampaigns);
      successfulEntityCalls += 1;
      if (campaignsHasNextPage) {
        warnings.push(`campaigns_has_next_page=true; account_last4=${maskLast4(adAccountId)}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "erro desconhecido";
      warnings.push(
        `campaigns_read_failed; account_last4=${maskLast4(adAccountId)}; ${sanitizeMessage(message)}`
      );
    }

    try {
      const adsResult = await fetchMetaEntity<MetaGraphAd>(
        token,
        `${encodeURIComponent(adAccountId)}/ads`,
        "id,name,status,effective_status,campaign_id,adset_id,created_time,updated_time",
        100
      );
      adsHasNextPage = adsResult.hasNextPage;
      const builtAds = buildAdCandidates(adAccountId, adsResult.data);
      adsCount = builtAds.length;
      adCandidates.push(...builtAds);
      successfulEntityCalls += 1;
      if (adsHasNextPage) {
        warnings.push(`ads_has_next_page=true; account_last4=${maskLast4(adAccountId)}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "erro desconhecido";
      warnings.push(`ads_read_failed; account_last4=${maskLast4(adAccountId)}; ${sanitizeMessage(message)}`);
    }

    try {
      const insightsResult = await fetchMetaEntity<MetaGraphInsight>(
        token,
        `${encodeURIComponent(adAccountId)}/insights`,
        INSIGHT_FIELDS_READ.join(","),
        100,
        {
          level: "ad",
          time_increment: "1",
          date_preset: "last_7d",
        }
      );
      insightsHasNextPage = insightsResult.hasNextPage;
      const builtInsights = buildInsightCandidates(insightsResult.data);
      insightsCount = builtInsights.length;
      insightCandidates.push(...builtInsights);
      successfulEntityCalls += 1;
      insightSuccessfulAccountCount += 1;
      if (insightsHasNextPage) {
        warnings.push(`insights_has_next_page=true; account_last4=${maskLast4(adAccountId)}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "erro desconhecido";
      insightFailedAccountCount += 1;
      warnings.push(`insights_read_failed; account_last4=${maskLast4(adAccountId)}; ${sanitizeMessage(message)}`);
    }

    perAccountCounts.push({
      account_id_last4: maskLast4(adAccountId),
      campaigns: campaignsCount,
      ads: adsCount,
      insights: insightsCount,
      campaigns_has_next_page: campaignsHasNextPage,
      ads_has_next_page: adsHasNextPage,
      insights_has_next_page: insightsHasNextPage,
    });
  }

  if (successfulEntityCalls === 0) {
    throw new Error("Nenhuma chamada de campaigns/ads/insights foi bem-sucedida para as contas Meta retornadas.");
  }

  if (insightSuccessfulAccountCount === 0) {
    throw new Error("Nenhuma chamada de insights foi bem-sucedida para as contas Meta retornadas.");
  }

  const report = {
    dryRun: true,
    tenantIdMasked: maskTenantId(tenantId),
    metaConnectionRowsFound: rows.length,
    metaRealConnectionsFound: realConnected.length,
    metaAccountCount: metaAccounts.length,
    accountCandidateCount: accountCandidates.length,
    campaignCandidateCount: campaignCandidates.length,
    adCandidateCount: adCandidates.length,
    insightCandidateCount: insightCandidates.length,
    insightSuccessfulAccountCount,
    insightFailedAccountCount,
    perAccountCounts,
    insightFieldsRead: [...INSIGHT_FIELDS_READ],
    insightWindow: {
      level: "ad",
      time_increment: "1",
      date_preset: "last_7d",
    },
    candidateExternalInventoryFields: [...CANDIDATE_EXTERNAL_INVENTORY_FIELDS],
    candidateWriteTargets: {},
    explicitlyBlockedFields: {
      ad_metrics_daily: [...FORBIDDEN_METRICS_FIELDS],
      ads: [...FORBIDDEN_ADS_FIELDS],
    },
    explicitlyBlockedTables: [...FORBIDDEN_TABLES],
    safetyChecks: {
      writesRevenue: false,
      writesSalesCount: false,
      usesInsightsAsCanonicalRevenue: false,
      usesInsightsAsCanonicalSales: false,
      writesTrackingAttributionRadar: false,
      writesAdPlatformExports: false,
      writesDatabase: false,
      callsSupabaseRpc: false,
      readsOnlySupabase: true,
      readsOnlyMetaGraph: true,
    },
    sampleAccountCandidates: accountCandidates.slice(0, 3).map((c) => ({
      platform: c.platform,
      provider_account_id_last4: maskLast4(c.provider_account_id),
      ad_account_id_last4: maskLast4(c.ad_account_id),
      name: c.name,
      currency: c.currency,
      status: c.status,
    })),
    sampleCampaignCandidates: campaignCandidates.slice(0, 3),
    sampleAdCandidates: adCandidates.slice(0, 3),
    sampleInsightCandidates: insightCandidates.slice(0, 3),
    skipped: {
      writes: true,
      trackingLinkBinding: true,
      adMetricsWrite: true,
      syncLogsWrite: true,
      syncLocksWrite: true,
      conversionValue: true,
      reportedRevenue: true,
      actions: true,
      actionValues: true,
      purchaseRoas: true,
      breakdowns: true,
      demographics: true,
      pagination: true,
    },
    warnings: [
      ...warnings,
      "Dry-run somente leitura: nenhum insert/update/delete/upsert/rpc executado.",
      "Nao ha escrita em ads/ad_metrics_daily/sync_logs/sync_locks nesta etapa.",
      "Insights sao sinal auxiliar de midia; nao sao receita, venda canonica ou atribuicao canonica.",
      "ad_metrics_daily.revenue e ad_metrics_daily.sales_count permanecem bloqueados para Meta.",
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
