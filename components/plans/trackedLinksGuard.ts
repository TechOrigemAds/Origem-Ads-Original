type TrackingLinksReadableClient = {
  from: (table: string) => {
    select: (columns: string, options?: { count?: "exact"; head?: boolean }) => {
      eq: (
        column: string,
        value: string | boolean
      ) => {
        eq: (
          nestedColumn: string,
          nestedValue: string | boolean
        ) => Promise<{ count?: number | null } | null>;
      };
    };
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
  const safeActiveCount = Number.isFinite(activeCount) ? Math.max(0, activeCount) : 0;
  const safeMaxActive = Number.isFinite(maxActive) ? Math.max(0, maxActive) : 0;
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
  const query = supabase
    .from("tracking_links")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("active", true);

  const result = await query;

  const count =
    result && typeof result.count === "number" && Number.isFinite(result.count)
      ? result.count
      : 0;

  return count;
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

  return ensureTrackedLinksCapacity(activeCount, params.maxTrackedLinksActive);
}
