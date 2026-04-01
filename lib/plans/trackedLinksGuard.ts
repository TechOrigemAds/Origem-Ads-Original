export type TrackingLinksQueryResult = {
  data?: unknown;
  error?: { message?: string } | null;
  count?: number | null;
};

export type TrackingLinksSelectBuilder = PromiseLike<TrackingLinksQueryResult> & {
  eq: (
    column: string,
    value: string | boolean
  ) => TrackingLinksSelectBuilder;
  is: (
    column: string,
    value: string | boolean | null
  ) => TrackingLinksSelectBuilder;
};

export type TrackingLinksReadableClient = {
  from: (table: string) => {
    select: (
      columns: string,
      options?: { count?: "exact"; head?: boolean }
    ) => TrackingLinksSelectBuilder;
  };
};

export type TrackingLinksLimitState = {
  activeCount: number;
  maxActive: number;
  remaining: number;
  isLimitReached: boolean;
};

export type TrackingLinksGuardResult =
  | {
      ok: true;
      state: TrackingLinksLimitState;
    }
  | {
      ok: false;
      state: TrackingLinksLimitState;
      error: string;
    };

export function buildTrackingLinksLimitState(
  activeCount: number,
  maxActive: number
): TrackingLinksLimitState {
  const safeActiveCount = Number.isFinite(activeCount)
    ? Math.max(0, activeCount)
    : 0;

  const safeMaxActive = Number.isFinite(maxActive)
    ? Math.max(0, maxActive)
    : 0;

  const remaining = Math.max(0, safeMaxActive - safeActiveCount);

  return {
    activeCount: safeActiveCount,
    maxActive: safeMaxActive,
    remaining,
    isLimitReached: safeActiveCount >= safeMaxActive,
  };
}

export function ensureTrackedLinksCapacity(
  activeCount: number,
  maxActive: number
): TrackingLinksGuardResult {
  const state = buildTrackingLinksLimitState(activeCount, maxActive);

  if (!state.isLimitReached) {
    return {
      ok: true,
      state,
    };
  }

  return {
    ok: false,
    state,
    error: `Seu plano permite até ${state.maxActive} links rastreáveis ativos. Desative um link existente ou faça upgrade.`,
  };
}

export async function getActiveTrackingLinksCount(
  supabase: TrackingLinksReadableClient,
  tenantId: string
): Promise<number> {
  const result = await supabase
    .from("tracking_links")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .is("archived_at", null);

  if (result?.error) {
    return 0;
  }

  return typeof result?.count === "number" && Number.isFinite(result.count)
    ? result.count
    : 0;
}

export async function assertCanCreateActiveTrackingLink(params: {
  supabase: TrackingLinksReadableClient;
  tenantId: string;
  maxTrackedLinksActive: number;
}): Promise<TrackingLinksGuardResult> {
  const activeCount = await getActiveTrackingLinksCount(
    params.supabase,
    params.tenantId
  );

  return ensureTrackedLinksCapacity(
    activeCount,
    params.maxTrackedLinksActive
  );
}
