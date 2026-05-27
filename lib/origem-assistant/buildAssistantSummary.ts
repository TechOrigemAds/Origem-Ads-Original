import type { SupabaseClient } from "@supabase/supabase-js";

export type AssistantSummaryItem = {
  index: number;
  shortRef: string;
  trackingId: string;
  adId: string | null;
  trackingLinkId: string | null;
  label: string;
  occurredAt: string;
};

export type BuildAssistantSummaryResult = {
  status: "ready" | "empty";
  tenantId: string;
  generatedAt: string;
  windowHours: number;
  items: AssistantSummaryItem[];
  messagePreview: string | null;
};

export type BuildAssistantSummaryInput = {
  supabase: SupabaseClient;
  tenantId: string;
  windowHours?: number;
  limit?: number;
  now?: Date;
};

type TrackingSessionRow = {
  id: string;
  tracking_id: string | null;
  short_ref: string | null;
  ad_id: string | null;
  created_at: string | null;
};

const SHORT_REF_PATTERN = /^OA-[A-Z2-9]{5}$/;
const DEFAULT_WINDOW_HOURS = 24;
const DEFAULT_LIMIT = 10;

function normalizePositiveInteger(value: number | undefined, fallback: number): number {
  if (!Number.isFinite(value) || value === undefined) return fallback;
  const normalized = Math.floor(value);
  return normalized > 0 ? normalized : fallback;
}

function buildMessagePreview(count: number): string | null {
  if (count === 0) return null;

  if (count === 1) {
    return "Hoje 1 pessoa abriu seu WhatsApp pelas suas origens. Virou venda ou agendamento?";
  }

  return `Hoje ${count} pessoas abriram seu WhatsApp pelas suas origens. Alguma virou venda ou agendamento?`;
}

function buildLabel(adId: string | null, shortRef: string): string {
  if (adId) return `Anúncio ${adId.slice(0, 8)}`;
  return `Origem ${shortRef}`;
}

export async function buildAssistantSummary(
  input: BuildAssistantSummaryInput
): Promise<BuildAssistantSummaryResult> {
  const windowHours = normalizePositiveInteger(input.windowHours, DEFAULT_WINDOW_HOURS);
  const limit = normalizePositiveInteger(input.limit, DEFAULT_LIMIT);
  const now = input.now ?? new Date();
  const generatedAt = now.toISOString();
  const windowStart = new Date(now.getTime() - windowHours * 60 * 60 * 1000);

  const { data, error } = await input.supabase
    .from("tracking_sessions")
    .select("id, tracking_id, short_ref, ad_id, created_at")
    .eq("tenant_id", input.tenantId)
    .gte("created_at", windowStart.toISOString())
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []) as TrackingSessionRow[];
  const items = rows
    .filter(
      (row) =>
        typeof row.short_ref === "string" &&
        SHORT_REF_PATTERN.test(row.short_ref) &&
        typeof row.tracking_id === "string" &&
        typeof row.created_at === "string"
    )
    .map<AssistantSummaryItem>((row, index) => {
      const shortRef = row.short_ref as string;
      const adId = row.ad_id ?? null;

      return {
        index: index + 1,
        shortRef,
        trackingId: row.tracking_id as string,
        adId,
        trackingLinkId: null,
        label: buildLabel(adId, shortRef),
        occurredAt: row.created_at as string,
      };
    });

  return {
    status: items.length > 0 ? "ready" : "empty",
    tenantId: input.tenantId,
    generatedAt,
    windowHours,
    items,
    messagePreview: buildMessagePreview(items.length),
  };
}
