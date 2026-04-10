export type ConnectedAdsProvider = "meta" | "google";

export type PostConnectSyncStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export type PostConnectResolutionStatus =
  | "connected_only"
  | "inventory_discovered"
  | "binding_partial"
  | "binding_complete";

export type PostConnectNextAction =
  | "open_preview"
  | "review_bindings"
  | "create_first_link"
  | "retry_sync"
  | "wait_for_processing";

export type PostConnectWarning =
  | "post_connect_sync_failed"
  | "no_tracking_links_to_bind"
  | "inventory_without_bindings";

export type PostConnectInventorySummary = {
  adAccountsFound: number;
  campaignsFound: number;
  adsFound: number;
  activeAdsFound: number;
};

export type PostConnectBindingSummary = {
  matchedOrigins: number;
  unmatchedCampaigns: number;
  unmatchedAds: number;
  confidenceScore: number | null;
};

export type PostConnectSummary = {
  provider: ConnectedAdsProvider;
  tenantId: string;
  syncStatus: PostConnectSyncStatus;
  resolutionStatus: PostConnectResolutionStatus;
  inventory: PostConnectInventorySummary;
  binding: PostConnectBindingSummary;
  readingEnriched: boolean;
  nextAction: PostConnectNextAction;
  headline: string;
  summary: string;
  warnings: PostConnectWarning[];
  generatedAt: string;
};

export function derivePostConnectSummary(params: {
  provider: ConnectedAdsProvider;
  tenantId: string;
  syncStatus: PostConnectSyncStatus;
  adAccountsFound: number;
  campaignsFound: number;
  adsFound: number;
  activeAdsFound: number;
  matchedOrigins: number;
  unmatchedCampaigns: number;
  unmatchedAds: number;
  confidenceScore?: number | null;
  existingTrackingLinksCount: number;
  nowIso?: string;
}): PostConnectSummary {
  const confidenceScore =
    typeof params.confidenceScore === "number" ? params.confidenceScore : null;

  const generatedAt = params.nowIso ?? new Date().toISOString();
  const hasInventory = params.campaignsFound > 0 || params.adsFound > 0;
  const hasAnyUnmatched =
    params.unmatchedCampaigns > 0 || params.unmatchedAds > 0;
  const hasTrackingLinks = params.existingTrackingLinksCount > 0;

  let resolutionStatus: PostConnectResolutionStatus = "connected_only";
  let readingEnriched = false;
  let nextAction: PostConnectNextAction = "wait_for_processing";
  let headline = "Conexão recebida";
  let summary = "Estamos preparando o contexto desta conta.";
  const warnings: PostConnectWarning[] = [];

  if (params.syncStatus === "failed") {
    return {
      provider: params.provider,
      tenantId: params.tenantId,
      syncStatus: params.syncStatus,
      resolutionStatus: "connected_only",
      inventory: {
        adAccountsFound: params.adAccountsFound,
        campaignsFound: params.campaignsFound,
        adsFound: params.adsFound,
        activeAdsFound: params.activeAdsFound,
      },
      binding: {
        matchedOrigins: params.matchedOrigins,
        unmatchedCampaigns: params.unmatchedCampaigns,
        unmatchedAds: params.unmatchedAds,
        confidenceScore,
      },
      readingEnriched: false,
      nextAction: "retry_sync",
      headline: "A conexão foi recebida, mas o contexto ainda não ficou pronto",
      summary: "Tente novamente ou revise a sincronização para continuar.",
      warnings: ["post_connect_sync_failed"],
      generatedAt,
    };
  }

  if (params.syncStatus === "queued" || params.syncStatus === "processing") {
    return {
      provider: params.provider,
      tenantId: params.tenantId,
      syncStatus: params.syncStatus,
      resolutionStatus: "connected_only",
      inventory: {
        adAccountsFound: params.adAccountsFound,
        campaignsFound: params.campaignsFound,
        adsFound: params.adsFound,
        activeAdsFound: params.activeAdsFound,
      },
      binding: {
        matchedOrigins: params.matchedOrigins,
        unmatchedCampaigns: params.unmatchedCampaigns,
        unmatchedAds: params.unmatchedAds,
        confidenceScore,
      },
      readingEnriched: false,
      nextAction: "wait_for_processing",
      headline: "Conexão confirmada",
      summary:
        "Estamos lendo a conta para descobrir campanhas, anúncios e possíveis vínculos.",
      warnings: [],
      generatedAt,
    };
  }

  if (hasInventory) {
    resolutionStatus = "inventory_discovered";
    headline = "Encontramos campanhas e anúncios nesta conta";
    summary =
      "Agora o sistema pode tentar ligar esse inventário ao que você já colocou em circulação.";
  }

  if (!hasTrackingLinks) {
    nextAction = "create_first_link";
    warnings.push("no_tracking_links_to_bind");
  } else if (!hasInventory) {
    nextAction = "open_preview";
    headline = "Conexão confirmada";
    summary =
      "A conta foi conectada, mas ainda não encontramos inventário suficiente para enriquecer a leitura. Você já pode seguir com seu fluxo principal.";
  }

  if (params.matchedOrigins > 0 && hasAnyUnmatched) {
    resolutionStatus = "binding_partial";
    readingEnriched = true;
    nextAction = hasTrackingLinks ? "review_bindings" : "create_first_link";
    headline = "Parte da conta já foi reconhecida";
    summary =
      "Algumas campanhas já parecem ligadas às suas origens, mas ainda existe contexto para revisar.";
  }

  if (hasInventory && params.matchedOrigins > 0 && !hasAnyUnmatched) {
    resolutionStatus = "binding_complete";
    readingEnriched = true;
    nextAction = "open_preview";
    headline = "Sua leitura já pode ganhar mais contexto";
    summary =
      "Os anúncios encontrados já parecem alinhados às suas origens principais.";
  }

  if (
    resolutionStatus === "inventory_discovered" &&
    params.matchedOrigins === 0 &&
    hasTrackingLinks
  ) {
    nextAction = "review_bindings";
    warnings.push("inventory_without_bindings");
    headline =
      "Encontramos a conta, mas ainda falta ligar as campanhas às suas origens";
    summary =
      "Você já tem links, mas a conexão ainda não encontrou vínculo suficiente para enriquecer a leitura.";
  }

  return {
    provider: params.provider,
    tenantId: params.tenantId,
    syncStatus: params.syncStatus,
    resolutionStatus,
    inventory: {
      adAccountsFound: params.adAccountsFound,
      campaignsFound: params.campaignsFound,
      adsFound: params.adsFound,
      activeAdsFound: params.activeAdsFound,
    },
    binding: {
      matchedOrigins: params.matchedOrigins,
      unmatchedCampaigns: params.unmatchedCampaigns,
      unmatchedAds: params.unmatchedAds,
      confidenceScore,
    },
    readingEnriched,
    nextAction,
    headline,
    summary,
    warnings,
    generatedAt,
  };
}

export function resolvePostConnectDestination(
  summary: PostConnectSummary
): {
  destination:
    | "/preview"
    | "/dashboard/tracking-links/new"
    | "/dashboard/tracking-links"
    | "/connect-ads";
  reason:
    | "reading_enriched"
    | "needs_first_link"
    | "needs_binding_review"
    | "sync_not_ready";
} {
  if (summary.nextAction === "open_preview") {
    return {
      destination: "/preview",
      reason: "reading_enriched",
    };
  }

  if (summary.nextAction === "create_first_link") {
    return {
      destination: "/dashboard/tracking-links/new",
      reason: "needs_first_link",
    };
  }

  if (summary.nextAction === "review_bindings") {
    return {
      destination: "/dashboard/tracking-links",
      reason: "needs_binding_review",
    };
  }

  return {
    destination: "/connect-ads",
    reason: "sync_not_ready",
  };
}