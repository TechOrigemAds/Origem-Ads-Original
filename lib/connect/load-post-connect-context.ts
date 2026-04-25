import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  derivePostConnectSummary,
  resolvePostConnectDestination,
  type ConnectedAdsProvider,
  type PostConnectSummary,
} from "@/lib/connect/post-connect";

type GenericRow = Record<string, unknown>;
type AdAccountRow = Record<string, unknown>;

type PostConnectDestination =
  | "/preview"
  | "/dashboard/tracking-links/new"
  | "/dashboard/tracking-links"
  | "/connect-ads";

type PostConnectDestinationReason =
  | "reading_enriched"
  | "needs_first_link"
  | "needs_binding_review"
  | "sync_not_ready";

export type ConnectAdsPageContext = {
  connectedProviders: ConnectedAdsProvider[];
  hasConnectedProvider: boolean;
  activeProvider: ConnectedAdsProvider | null;
  postConnectSummary: PostConnectSummary | null;
  destination: PostConnectDestination | null;
  destinationReason: PostConnectDestinationReason | null;
};

function normalizeProvider(value: unknown): ConnectedAdsProvider | null {
  return value === "meta" || value === "google" ? value : null;
}

function resolveProviderFromRow(row: AdAccountRow): ConnectedAdsProvider | null {
  return normalizeProvider(
    typeof row.platform === "string" ? row.platform : row.provider
  );
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function normalizeSyncStatus(
  value: string | null | undefined
): "queued" | "processing" | "completed" | "failed" | null {
  if (
    value === "queued" ||
    value === "processing" ||
    value === "completed" ||
    value === "failed"
  ) {
    return value;
  }

  return null;
}

function readAccountStatus(row: AdAccountRow): string {
  return typeof row.status === "string" ? row.status.toLowerCase() : "";
}

function readAccessToken(row: AdAccountRow): string | null {
  if (typeof row.access_token !== "string") {
    return null;
  }

  const token = row.access_token.trim();
  return token.length > 0 ? token : null;
}

function hasGooglePlaceholderMetadata(row: AdAccountRow): boolean {
  if (!row.metadata || typeof row.metadata !== "object") {
    return false;
  }

  return (row.metadata as Record<string, unknown>).oauth_placeholder === true;
}

function isRealGoogleConnectedAccount(row: AdAccountRow): boolean {
  if (resolveProviderFromRow(row) !== "google") {
    return false;
  }

  if (readAccountStatus(row) !== "connected") {
    return false;
  }

  const token = readAccessToken(row);
  if (!token) {
    return false;
  }

  if (token.toLowerCase() === "oauth_placeholder") {
    return false;
  }

  if (hasGooglePlaceholderMetadata(row)) {
    return false;
  }

  return true;
}

function isOperationalConnectedAccount(row: AdAccountRow): boolean {
  const provider = resolveProviderFromRow(row);

  if (provider === "google") {
    return isRealGoogleConnectedAccount(row);
  }

  const status = readAccountStatus(row);
  return !status || status === "active" || status === "connected";
}

function resolveConnectedProviders(rows: AdAccountRow[]): ConnectedAdsProvider[] {
  const providers = new Set<ConnectedAdsProvider>();

  for (const row of rows) {
    if (!isOperationalConnectedAccount(row)) continue;

    const provider = resolveProviderFromRow(row);

    if (provider) {
      providers.add(provider);
    }
  }

  return [...providers];
}

function countAccountsForProvider(
  rows: AdAccountRow[],
  provider: ConnectedAdsProvider
): number {
  return rows.filter((row) => {
    if (!isOperationalConnectedAccount(row)) return false;

    const rowProvider = resolveProviderFromRow(row);

    return rowProvider === provider;
  }).length;
}

async function resolveTenantId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: tenantId, error } = await supabase.rpc("get_user_tenant");

  if (error || !tenantId || typeof tenantId !== "string") {
    return null;
  }

  return tenantId;
}

async function loadAdAccountsForTenant(tenantId: string): Promise<AdAccountRow[]> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return [];
  }

  const { data, error } = await admin
    .from("ad_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) {
    return [];
  }

  return (data ?? []) as AdAccountRow[];
}

async function countTrackingLinksForTenant(tenantId: string): Promise<number> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return 0;
  }

  const { count, error } = await admin
    .from("tracking_links")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  if (error) {
    return 0;
  }

  return count ?? 0;
}

async function loadPostConnectStateRow(params: {
  tenantId: string;
  provider: ConnectedAdsProvider;
}): Promise<GenericRow | null> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return null;
  }

  try {
    const { data, error } = await admin
      .from("post_connect_state")
      .select("*")
      .eq("tenant_id", params.tenantId)
      .eq("provider", params.provider)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return null;
    }

    return (data ?? null) as GenericRow | null;
  } catch {
    return null;
  }
}

export async function loadPostConnectContext(params?: {
  preferredProvider?: ConnectedAdsProvider | null;
  oauthStatusCode?: string | null;
}): Promise<ConnectAdsPageContext> {
  const tenantId = await resolveTenantId();

  if (!tenantId) {
    return {
      connectedProviders: [],
      hasConnectedProvider: false,
      activeProvider: null,
      postConnectSummary: null,
      destination: null,
      destinationReason: null,
    };
  }

  const adAccounts = await loadAdAccountsForTenant(tenantId);
  const connectedProviders = resolveConnectedProviders(adAccounts);
  const hasConnectedProvider = connectedProviders.length > 0;

  if (!hasConnectedProvider) {
    return {
      connectedProviders,
      hasConnectedProvider: false,
      activeProvider: null,
      postConnectSummary: null,
      destination: null,
      destinationReason: null,
    };
  }

  const activeProvider =
    params?.preferredProvider && connectedProviders.includes(params.preferredProvider)
      ? params.preferredProvider
      : connectedProviders[0] ?? null;

  if (!activeProvider) {
    return {
      connectedProviders,
      hasConnectedProvider: false,
      activeProvider: null,
      postConnectSummary: null,
      destination: null,
      destinationReason: null,
    };
  }

  const [existingTrackingLinksCount, postConnectRow] = await Promise.all([
    countTrackingLinksForTenant(tenantId),
    loadPostConnectStateRow({
      tenantId,
      provider: activeProvider,
    }),
  ]);

  const fallbackSyncStatus =
    params?.oauthStatusCode === "success" ? "queued" : "completed";

  const summary = derivePostConnectSummary({
    provider: activeProvider,
    tenantId,
    syncStatus:
      normalizeSyncStatus(readString(postConnectRow?.sync_status)) ??
      fallbackSyncStatus,
    adAccountsFound:
      postConnectRow !== null
        ? readNumber(postConnectRow.ad_accounts_found)
        : countAccountsForProvider(adAccounts, activeProvider),
    campaignsFound: readNumber(postConnectRow?.campaigns_found),
    adsFound: readNumber(postConnectRow?.ads_found),
    activeAdsFound: readNumber(postConnectRow?.active_ads_found),
    matchedOrigins: readNumber(postConnectRow?.matched_origins),
    unmatchedCampaigns: readNumber(postConnectRow?.unmatched_campaigns),
    unmatchedAds: readNumber(postConnectRow?.unmatched_ads),
    confidenceScore:
      typeof postConnectRow?.confidence_score === "number"
        ? postConnectRow.confidence_score
        : null,
    existingTrackingLinksCount,
    nowIso: new Date().toISOString(),
  });

  const destination = resolvePostConnectDestination(summary);

  return {
    connectedProviders,
    hasConnectedProvider,
    activeProvider,
    postConnectSummary: summary,
    destination: destination.destination,
    destinationReason: destination.reason,
  };
}
