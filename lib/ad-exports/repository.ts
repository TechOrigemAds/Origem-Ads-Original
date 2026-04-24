import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import type {
  AdPlatform,
  AdPlatformExportListResult,
  AdPlatformExportRow,
  AdPlatformExportStatus,
  AdPlatformExportWriteResult,
  BumpAdPlatformExportRetryInput,
  CreateAdPlatformExportInput,
  ListPendingAdPlatformExportsInput,
  MarkAdPlatformExportFailedInput,
  MarkAdPlatformExportSentInput,
} from "@/lib/ad-exports/types";

const AD_PLATFORM_EXPORT_SELECT = [
  "id",
  "tenant_id",
  "platform",
  "order_id",
  "tracking_id",
  "attribution_result_id",
  "provider_account_id",
  "status",
  "payload_json",
  "payload_hash",
  "sent_at",
  "http_status",
  "response_body",
  "retry_count",
  "last_error",
  "created_at",
  "updated_at",
].join(",");

type RuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

type RetryCountRow = {
  retry_count?: number | null;
};

function resolveSupabaseClient(
  supabase?: SupabaseClient | null
): { supabase: SupabaseClient | null; error: string | null } {
  if (supabase) {
    return { supabase, error: null };
  }

  const admin = getSupabaseAdminClient();

  if (!admin) {
    return {
      supabase: null,
      error: "Supabase admin client not configured on server.",
    };
  }

  return { supabase: admin, error: null };
}

function getErrorMessage(error: RuntimeError | null): string {
  return (
    error?.message ||
    error?.details ||
    error?.hint ||
    "Unknown ad platform export repository error."
  );
}

function trimOrNull(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function normalizeLimit(value: number | null | undefined): number {
  const parsed = Number(value ?? 100);

  if (!Number.isFinite(parsed)) {
    return 100;
  }

  return Math.max(1, Math.min(500, Math.trunc(parsed)));
}

function toIsoOrNow(value: string | null | undefined): string {
  const normalized = trimOrNull(value);
  return normalized ?? new Date().toISOString();
}

function toRetryCount(value: number | null | undefined): number {
  const parsed = Number(value ?? 0);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }

  return Math.trunc(parsed);
}

async function findAdPlatformExportByOrder(params: {
  supabase: SupabaseClient;
  tenantId: string;
  platform: AdPlatform;
  orderId: string;
}): Promise<AdPlatformExportWriteResult> {
  const { supabase, tenantId, platform, orderId } = params;

  const { data, error } = await supabase
    .from("ad_platform_exports")
    .select(AD_PLATFORM_EXPORT_SELECT)
    .eq("tenant_id", tenantId)
    .eq("platform", platform)
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return {
      row: null,
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  return {
    row: (data ?? null) as AdPlatformExportRow | null,
    error: null,
  };
}

export async function listPendingAdPlatformExports(
  params: ListPendingAdPlatformExportsInput & {
    supabase?: SupabaseClient | null;
  } = {}
): Promise<AdPlatformExportListResult> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      rows: [],
      error: clientResult.error,
    };
  }

  const statuses: AdPlatformExportStatus[] = params.includeRetry
    ? ["pending", "retry"]
    : ["pending"];

  let query = clientResult.supabase
    .from("ad_platform_exports")
    .select(AD_PLATFORM_EXPORT_SELECT)
    .in("status", statuses)
    .order("created_at", { ascending: true })
    .limit(normalizeLimit(params.limit));

  if (params.platform) {
    query = query.eq("platform", params.platform);
  }

  const tenantId = trimOrNull(params.tenantId);
  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { data, error } = await query;

  if (error) {
    return {
      rows: [],
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  const rows = Array.isArray(data)
    ? ((data as unknown) as AdPlatformExportRow[])
    : [];

  return {
    rows,
    error: null,
  };
}

export async function createAdPlatformExport(
  params: CreateAdPlatformExportInput & {
    supabase?: SupabaseClient | null;
  }
): Promise<AdPlatformExportWriteResult> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      row: null,
      error: clientResult.error,
    };
  }

  const tenantId = trimOrNull(params.tenantId);
  if (!tenantId) {
    return {
      row: null,
      error: "tenantId is required.",
    };
  }

  const payload = {
    tenant_id: tenantId,
    platform: params.platform,
    order_id: trimOrNull(params.orderId),
    tracking_id: trimOrNull(params.trackingId),
    attribution_result_id: trimOrNull(params.attributionResultId),
    provider_account_id: trimOrNull(params.providerAccountId),
    status: params.status ?? "pending",
    payload_json: params.payloadJson ?? null,
    payload_hash: trimOrNull(params.payloadHash),
  };

  const { data, error } = await clientResult.supabase
    .from("ad_platform_exports")
    .insert(payload)
    .select(AD_PLATFORM_EXPORT_SELECT)
    .maybeSingle();

  if (!error) {
    return {
      row: (data ?? null) as AdPlatformExportRow | null,
      error: null,
    };
  }

  const runtimeError = error as RuntimeError | null;

  if (runtimeError?.code === "23505" && payload.order_id) {
    const existing = await findAdPlatformExportByOrder({
      supabase: clientResult.supabase,
      tenantId,
      platform: params.platform,
      orderId: payload.order_id,
    });

    if (existing.row) {
      return {
        row: existing.row,
        error: null,
        duplicate: true,
      };
    }
  }

  return {
    row: null,
    error: getErrorMessage(runtimeError),
  };
}

export async function markAdPlatformExportSent(
  params: MarkAdPlatformExportSentInput & {
    supabase?: SupabaseClient | null;
  }
): Promise<AdPlatformExportWriteResult> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      row: null,
      error: clientResult.error,
    };
  }

  const { data, error } = await clientResult.supabase
    .from("ad_platform_exports")
    .update({
      status: "sent",
      sent_at: toIsoOrNow(params.sentAt),
      http_status: params.httpStatus ?? null,
      response_body: params.responseBody ?? null,
      last_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .select(AD_PLATFORM_EXPORT_SELECT)
    .maybeSingle();

  if (error) {
    return {
      row: null,
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  return {
    row: (data ?? null) as AdPlatformExportRow | null,
    error: null,
  };
}

export async function markAdPlatformExportFailed(
  params: MarkAdPlatformExportFailedInput & {
    supabase?: SupabaseClient | null;
  }
): Promise<AdPlatformExportWriteResult> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      row: null,
      error: clientResult.error,
    };
  }

  const { data, error } = await clientResult.supabase
    .from("ad_platform_exports")
    .update({
      status: "failed",
      http_status: params.httpStatus ?? null,
      response_body: params.responseBody ?? null,
      last_error: params.lastError.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .select(AD_PLATFORM_EXPORT_SELECT)
    .maybeSingle();

  if (error) {
    return {
      row: null,
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  return {
    row: (data ?? null) as AdPlatformExportRow | null,
    error: null,
  };
}

export async function bumpAdPlatformExportRetry(
  params: BumpAdPlatformExportRetryInput & {
    supabase?: SupabaseClient | null;
  }
): Promise<AdPlatformExportWriteResult> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      row: null,
      error: clientResult.error,
    };
  }

  const { data: currentRow, error: currentError } = await clientResult.supabase
    .from("ad_platform_exports")
    .select("retry_count")
    .eq("id", params.id)
    .maybeSingle();

  if (currentError) {
    return {
      row: null,
      error: getErrorMessage(currentError as RuntimeError | null),
    };
  }

  const nextRetryCount =
    toRetryCount((currentRow as RetryCountRow | null)?.retry_count) + 1;

  const { data, error } = await clientResult.supabase
    .from("ad_platform_exports")
    .update({
      status: params.status ?? "retry",
      retry_count: nextRetryCount,
      http_status: params.httpStatus ?? null,
      response_body: params.responseBody ?? null,
      last_error: params.lastError.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .select(AD_PLATFORM_EXPORT_SELECT)
    .maybeSingle();

  if (error) {
    return {
      row: null,
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  return {
    row: (data ?? null) as AdPlatformExportRow | null,
    error: null,
  };
}