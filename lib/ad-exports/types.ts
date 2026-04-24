import type { JsonObject } from "@/lib/integrations/core/types";

export type AdPlatform = "meta" | "google";

export type AdPlatformExportStatus = "pending" | "sent" | "retry" | "failed";

export type AdPlatformExportPayload = JsonObject;

export type AdPlatformExportRow = {
  id: string;
  tenant_id: string;
  platform: AdPlatform;
  order_id: string | null;
  tracking_id: string | null;
  attribution_result_id: string | null;
  provider_account_id: string | null;
  status: AdPlatformExportStatus;
  payload_json: AdPlatformExportPayload | null;
  payload_hash: string | null;
  sent_at: string | null;
  http_status: number | null;
  response_body: JsonObject | null;
  retry_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateAdPlatformExportInput = {
  tenantId: string;
  platform: AdPlatform;
  orderId?: string | null;
  trackingId?: string | null;
  attributionResultId?: string | null;
  providerAccountId?: string | null;
  status?: Extract<AdPlatformExportStatus, "pending" | "retry">;
  payloadJson?: AdPlatformExportPayload | null;
  payloadHash?: string | null;
};

export type ListPendingAdPlatformExportsInput = {
  platform?: AdPlatform;
  tenantId?: string | null;
  limit?: number;
  includeRetry?: boolean;
};

export type MarkAdPlatformExportSentInput = {
  id: string;
  sentAt?: string | null;
  httpStatus?: number | null;
  responseBody?: JsonObject | null;
};

export type MarkAdPlatformExportFailedInput = {
  id: string;
  lastError: string;
  httpStatus?: number | null;
  responseBody?: JsonObject | null;
};

export type BumpAdPlatformExportRetryInput = {
  id: string;
  lastError: string;
  httpStatus?: number | null;
  responseBody?: JsonObject | null;
  status?: Extract<AdPlatformExportStatus, "retry" | "failed">;
};

export type AdPlatformExportWriteResult = {
  row: AdPlatformExportRow | null;
  error: string | null;
  duplicate?: boolean;
};

export type AdPlatformExportListResult = {
  rows: AdPlatformExportRow[];
  error: string | null;
};