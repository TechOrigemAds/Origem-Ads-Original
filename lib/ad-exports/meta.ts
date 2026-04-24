import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import type { JsonObject } from "@/lib/integrations/core/types";
import type { AdPlatformExportRow } from "@/lib/ad-exports/types";

const DEFAULT_META_GRAPH_VERSION = "v22.0";
const DEFAULT_META_EVENT_SOURCE_URL = "https://origemads.com.br/teste-capi";

type RuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

type MetaConnectionRow = {
  id: string;
  account_id: string | null;
  external_account_id: string | null;
  access_token: string | null;
  pixel_id: string | null;
  test_event_code: string | null;
  active: boolean | null;
  status: string | null;
  metadata: JsonObject | null;
  token_expires_at: string | null;
};

type StoredMetaPayload = {
  event_name?: unknown;
  event_time?: unknown;
  event_id?: unknown;
  action_source?: unknown;
  event_source_url?: unknown;
  user_data?: unknown;
  custom_data?: unknown;
  test_event_code?: unknown;
  value?: unknown;
  currency?: unknown;
};

type MetaPrepareExportFailureReason =
  | "missing_connection"
  | "missing_access_token"
  | "missing_pixel_id"
  | "connection_inactive"
  | "invalid_payload";

export type MetaPreparedExportRequest = {
  endpoint: string;
  body: JsonObject;
  requestBody: string;
  connection: {
    adAccountId: string | null;
    pixelId: string;
    testEventCode: string | null;
  };
};

export type MetaPrepareExportResult =
  | {
      ok: true;
      prepared: MetaPreparedExportRequest;
    }
  | {
      ok: false;
      error: string;
      retryable: boolean;
      httpStatus: number | null;
      responseBody: JsonObject | null;
      reason: MetaPrepareExportFailureReason;
    };

export type MetaSendExportResult =
  | {
      ok: true;
      sentAt: string;
      httpStatus: number | null;
      responseBody: JsonObject | null;
      prepared: MetaPreparedExportRequest;
    }
  | {
      ok: false;
      error: string;
      retryable: boolean;
      httpStatus: number | null;
      responseBody: JsonObject | null;
      prepared?: MetaPreparedExportRequest;
      reason: MetaPrepareExportFailureReason | "request_failed" | "meta_error";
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

function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function asJsonObject(value: unknown): JsonObject | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as JsonObject;
}

function getErrorMessage(error: RuntimeError | null): string {
  return (
    error?.message ||
    error?.details ||
    error?.hint ||
    "Unknown Meta export error."
  );
}

function errorText(error: RuntimeError | null): string {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function mentionsColumn(error: RuntimeError | null, column: string): boolean {
  return errorText(error).includes(column.toLowerCase());
}

function isMissingColumn(error: RuntimeError | null, column: string): boolean {
  return error?.code === "42703" && mentionsColumn(error, column);
}

function isSha256Hex(value: string): boolean {
  return /^[a-f0-9]{64}$/i.test(value.trim());
}

function normalizeEmailHash(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  if (isSha256Hex(normalized)) {
    return normalized;
  }

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  if (!isEmail) {
    return null;
  }

  return createHash("sha256").update(normalized).digest("hex");
}

function normalizePhoneHash(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  if (isSha256Hex(normalized)) {
    return normalized;
  }

  let digits = normalized.replace(/\D+/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return createHash("sha256").update(digits).digest("hex");
}

function normalizeMetaEmailField(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const normalized = normalizeEmailHash(item);
      if (normalized) {
        return normalized;
      }
    }

    return null;
  }

  return normalizeEmailHash(value);
}

function normalizeMetaPhoneField(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const normalized = normalizePhoneHash(item);
      if (normalized) {
        return normalized;
      }
    }

    return null;
  }

  return normalizePhoneHash(value);
}

function normalizeUserData(value: JsonObject | null): JsonObject | null {
  if (!value) {
    return null;
  }

  const emailHash =
    normalizeMetaEmailField(value.em) ??
    normalizeMetaEmailField(value.email);

  const phoneHash =
    normalizeMetaPhoneField(value.ph) ??
    normalizeMetaPhoneField(value.phone) ??
    normalizeMetaPhoneField(value.phone_number) ??
    normalizeMetaPhoneField(value.whatsapp) ??
    normalizeMetaPhoneField(value.whatsapp_number) ??
    normalizeMetaPhoneField(value.mobile) ??
    normalizeMetaPhoneField(value.cellphone) ??
    normalizeMetaPhoneField(value.msisdn);

  if (!emailHash && !phoneHash) {
    return null;
  }

  const normalized: JsonObject = {};

  for (const [key, fieldValue] of Object.entries(value)) {
    if (
      key === "email" ||
      key === "phone" ||
      key === "phone_number" ||
      key === "whatsapp" ||
      key === "whatsapp_number" ||
      key === "mobile" ||
      key === "cellphone" ||
      key === "msisdn"
    ) {
      continue;
    }

    normalized[key] = fieldValue;
  }

  if (emailHash) {
    normalized.em = emailHash;
  }

  if (phoneHash) {
    normalized.ph = phoneHash;
  }

  return normalized;
}

function toEpochSeconds(value: unknown, fallbackIso: string): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.trunc(value);
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber) && asNumber > 0) {
      return Math.trunc(asNumber);
    }

    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) {
      return Math.trunc(parsed / 1000);
    }
  }

  const fallbackParsed = Date.parse(fallbackIso);
  if (Number.isFinite(fallbackParsed)) {
    return Math.trunc(fallbackParsed / 1000);
  }

  return Math.trunc(Date.now() / 1000);
}

function toMoney(value: unknown): number | null {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}

function toCurrency(value: unknown): string | null {
  const normalized = trimOrNull(value);
  return normalized ? normalized.toUpperCase() : null;
}

function getGraphVersion(): string {
  return trimOrNull(process.env.META_GRAPH_VERSION) || DEFAULT_META_GRAPH_VERSION;
}

function getDefaultEventSourceUrl(): string {
  const explicit =
    trimOrNull(process.env.META_EVENT_SOURCE_URL) ||
    trimOrNull(process.env.NEXT_PUBLIC_APP_URL) ||
    trimOrNull(process.env.APP_URL);

  if (!explicit) {
    return DEFAULT_META_EVENT_SOURCE_URL;
  }

  return explicit.endsWith("/") ? `${explicit}teste-capi` : `${explicit}/teste-capi`;
}

function getMetaErrorMessage(
  responseBody: JsonObject | null,
  fallback: string
): string {
  const error = asJsonObject(responseBody?.error);

  if (!error) {
    return fallback;
  }

  return (
    trimOrNull(error.message) ||
    trimOrNull(error.error_user_msg) ||
    trimOrNull(error.error_user_title) ||
    fallback
  );
}

async function resolveMetaConnection(params: {
  tenantId: string;
  supabase?: SupabaseClient | null;
}): Promise<{ connection: MetaConnectionRow | null; error: string | null }> {
  const clientResult = resolveSupabaseClient(params.supabase);

  if (!clientResult.supabase) {
    return {
      connection: null,
      error: clientResult.error,
    };
  }

  const supabase = clientResult.supabase;
  const selectColumns = [
    "id",
    "account_id",
    "external_account_id",
    "access_token",
    "pixel_id",
    "test_event_code",
    "active",
    "status",
    "metadata",
    "token_expires_at",
  ].join(",");

  let { data, error } = await supabase
    .from("ad_accounts")
    .select(selectColumns)
    .eq("tenant_id", params.tenantId)
    .eq("platform", "meta")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (isMissingColumn((error ?? null) as RuntimeError | null, "platform")) {
    const fallbackResult = await supabase
      .from("ad_accounts")
      .select(selectColumns)
      .eq("tenant_id", params.tenantId)
      .eq("provider", "meta")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    data = fallbackResult.data;
    error = fallbackResult.error;
  }

  if (error) {
    return {
      connection: null,
      error: getErrorMessage(error as RuntimeError | null),
    };
  }

  return {
    connection: (data ?? null) as MetaConnectionRow | null,
    error: null,
  };
}

export async function prepareMetaAdPlatformExportRequest(params: {
  row: AdPlatformExportRow;
  supabase?: SupabaseClient | null;
}): Promise<MetaPrepareExportResult> {
  const tenantId = trimOrNull(params.row.tenant_id);

  if (!tenantId) {
    return {
      ok: false,
      error: "Export row is missing tenant_id.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "missing_connection",
    };
  }

  const connectionResult = await resolveMetaConnection({
    tenantId,
    supabase: params.supabase,
  });

  if (connectionResult.error) {
    return {
      ok: false,
      error: connectionResult.error,
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "missing_connection",
    };
  }

  const connection = connectionResult.connection;

  if (!connection) {
    return {
      ok: false,
      error: "Meta connection not found for tenant.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "missing_connection",
    };
  }

  if (connection.active === false || connection.status === "error") {
    return {
      ok: false,
      error: "Meta connection is inactive or in error state.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "connection_inactive",
    };
  }

  const accessToken = trimOrNull(connection.access_token);
  if (!accessToken) {
    return {
      ok: false,
      error: "Meta access token is missing for tenant connection.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "missing_access_token",
    };
  }

  const pixelId = trimOrNull(connection.pixel_id);
  if (!pixelId) {
    return {
      ok: false,
      error: "Meta pixel_id is missing for tenant connection.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "missing_pixel_id",
    };
  }

  const payload = (params.row.payload_json ?? {}) as StoredMetaPayload;
  const customData = asJsonObject(payload.custom_data) ?? {};

  const value = toMoney(customData.value) ?? toMoney(payload.value);
  const currency =
    toCurrency(customData.currency) ?? toCurrency(payload.currency);

  if (value === null || !currency) {
    return {
      ok: false,
      error:
        "Meta export payload is missing valid custom_data.value and/or custom_data.currency.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "invalid_payload",
    };
  }

  const userData = normalizeUserData(asJsonObject(payload.user_data));
  if (!userData) {
    return {
      ok: false,
      error: "Meta export payload is missing valid user_data.em or user_data.ph.",
      retryable: false,
      httpStatus: null,
      responseBody: null,
      reason: "invalid_payload",
    };
  }

  const eventName = trimOrNull(payload.event_name) || "Purchase";
  const eventTime = toEpochSeconds(payload.event_time, params.row.created_at);
  const eventId = trimOrNull(payload.event_id) || `oae:${params.row.id}`;
  const actionSource = trimOrNull(payload.action_source) || "website";
  const eventSourceUrl =
    trimOrNull(payload.event_source_url) || getDefaultEventSourceUrl();
  const testEventCode =
    trimOrNull(payload.test_event_code) || trimOrNull(connection.test_event_code);

  const mergedCustomData: JsonObject = {
    ...customData,
    value,
    currency,
    ...(trimOrNull(params.row.order_id)
      ? { order_id: params.row.order_id }
      : {}),
    ...(trimOrNull(params.row.tracking_id)
      ? { tracking_id: params.row.tracking_id }
      : {}),
  };

  const eventPayload: JsonObject = {
    event_name: eventName,
    event_time: eventTime,
    event_id: eventId,
    action_source: actionSource,
    event_source_url: eventSourceUrl,
    user_data: userData,
    custom_data: mergedCustomData,
  };

  const body: JsonObject = {
    data: [eventPayload],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  const endpointUrl = new URL(
    `https://graph.facebook.com/${getGraphVersion()}/${pixelId}/events`
  );
  endpointUrl.searchParams.set("access_token", accessToken);

  return {
    ok: true,
    prepared: {
      endpoint: endpointUrl.toString(),
      body,
      requestBody: JSON.stringify(body),
      connection: {
        adAccountId:
          trimOrNull(connection.account_id) ||
          trimOrNull(connection.external_account_id),
        pixelId,
        testEventCode,
      },
    },
  };
}

export async function sendMetaAdPlatformExport(params: {
  row: AdPlatformExportRow;
  supabase?: SupabaseClient | null;
}): Promise<MetaSendExportResult> {
  const preparedResult = await prepareMetaAdPlatformExportRequest({
    row: params.row,
    supabase: params.supabase,
  });

  if (!preparedResult.ok) {
    return preparedResult;
  }

  const prepared = preparedResult.prepared;

  let response: Response;
  try {
    response = await fetch(prepared.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: prepared.requestBody,
      cache: "no-store",
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Meta request failed.",
      retryable: true,
      httpStatus: null,
      responseBody: null,
      prepared,
      reason: "request_failed",
    };
  }

  const rawBody = (await response.json().catch(() => null)) as unknown;
  const responseBody = asJsonObject(rawBody);

  if (!response.ok) {
    const errorMessage = getMetaErrorMessage(
      responseBody,
      `Meta request failed (${response.status}).`
    );

    return {
      ok: false,
      error: errorMessage,
      retryable: response.status >= 500 || response.status === 429,
      httpStatus: response.status,
      responseBody,
      prepared,
      reason: "meta_error",
    };
  }

  if (responseBody?.error) {
    return {
      ok: false,
      error: getMetaErrorMessage(responseBody, "Meta returned an API error."),
      retryable: false,
      httpStatus: response.status,
      responseBody,
      prepared,
      reason: "meta_error",
    };
  }

  return {
    ok: true,
    sentAt: new Date().toISOString(),
    httpStatus: response.status,
    responseBody,
    prepared,
  };
}