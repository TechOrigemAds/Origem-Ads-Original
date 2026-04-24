import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  bumpAdPlatformExportRetry,
  listPendingAdPlatformExports,
  markAdPlatformExportFailed,
  markAdPlatformExportSent,
} from "@/lib/ad-exports/repository";
import type { AdPlatform } from "@/lib/ad-exports/types";
import {
  prepareMetaAdPlatformExportRequest,
  sendMetaAdPlatformExport,
} from "@/lib/ad-exports/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type TriggerPayload = {
  platform?: unknown;
  tenant_id?: unknown;
  tenantId?: unknown;
  limit?: unknown;
  dry_run?: unknown;
  dryRun?: unknown;
};

type ExportExecutionItem = {
  id: string;
  tenant_id: string;
  platform: string;
  status: "sent" | "failed" | "retry" | "skipped";
  reason?: string | null;
  http_status?: number | null;
};

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.DECISION_EVAL_SECRET;
  if (!secret) {
    return false;
  }

  return request.headers.get("x-internal-secret") === secret;
}

function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function parsePlatform(value: unknown): AdPlatform | null {
  const normalized = trimOrNull(value)?.toLowerCase();

  if (normalized === "meta" || normalized === "google") {
    return normalized;
  }

  return null;
}

function parseLimit(value: unknown): number {
  const parsed = Number(value ?? 100);

  if (!Number.isFinite(parsed)) {
    return 100;
  }

  return Math.max(1, Math.min(500, Math.trunc(parsed)));
}

function parseBoolean(value: unknown, defaultValue = false): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["1", "true", "yes", "y", "on"].includes(normalized)) {
      return true;
    }
    if (["0", "false", "no", "n", "off"].includes(normalized)) {
      return false;
    }
  }

  return defaultValue;
}

async function executeExport(request: NextRequest, payload?: TriggerPayload) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase admin client not configured on server." },
      { status: 500 }
    );
  }

  const queryPlatform = request.nextUrl.searchParams.get("platform");
  const queryTenantId = request.nextUrl.searchParams.get("tenant_id");
  const queryLimit = request.nextUrl.searchParams.get("limit");
  const queryDryRun = request.nextUrl.searchParams.get("dry_run");

  const platform =
    parsePlatform(payload?.platform) ??
    parsePlatform(queryPlatform) ??
    "meta";

  if (platform !== "meta") {
    return NextResponse.json(
      {
        error:
          "Only platform=meta is supported by this executor in the current step.",
      },
      { status: 400 }
    );
  }

  const tenantId = trimOrNull(payload?.tenant_id) ??
    trimOrNull(payload?.tenantId) ??
    trimOrNull(queryTenantId);

  const limit = parseLimit(payload?.limit ?? queryLimit);
  const dryRun = parseBoolean(payload?.dry_run ?? payload?.dryRun ?? queryDryRun);

  const pendingResult = await listPendingAdPlatformExports({
    supabase,
    platform,
    tenantId,
    limit,
    includeRetry: true,
  });

  if (pendingResult.error) {
    return NextResponse.json(
      { error: pendingResult.error },
      { status: 500 }
    );
  }

  const items: ExportExecutionItem[] = [];
  let processed = 0;
  let sent = 0;
  let failed = 0;
  let retried = 0;
  let skipped = 0;

  for (const row of pendingResult.rows) {
    processed += 1;

    if (dryRun) {
      const prepared = await prepareMetaAdPlatformExportRequest({
        row,
        supabase,
      });

      if (!prepared.ok) {
        items.push({
          id: row.id,
          tenant_id: row.tenant_id,
          platform: row.platform,
          status: "skipped",
          reason: prepared.error,
          http_status: prepared.httpStatus,
        });
        skipped += 1;
        continue;
      }

      items.push({
        id: row.id,
        tenant_id: row.tenant_id,
        platform: row.platform,
        status: "skipped",
        reason: `dry_run_ready pixel_id=${prepared.prepared.connection.pixelId}`,
      });
      skipped += 1;
      continue;
    }

    const sendResult = await sendMetaAdPlatformExport({
      row,
      supabase,
    });

    if (sendResult.ok) {
      const markSentResult = await markAdPlatformExportSent({
        supabase,
        id: row.id,
        sentAt: sendResult.sentAt,
        httpStatus: sendResult.httpStatus,
        responseBody: sendResult.responseBody,
      });

      if (markSentResult.error) {
        items.push({
          id: row.id,
          tenant_id: row.tenant_id,
          platform: row.platform,
          status: "failed",
          reason: `mark_sent_failed: ${markSentResult.error}`,
          http_status: sendResult.httpStatus,
        });
        failed += 1;
        continue;
      }

      items.push({
        id: row.id,
        tenant_id: row.tenant_id,
        platform: row.platform,
        status: "sent",
        reason: null,
        http_status: sendResult.httpStatus,
      });
      sent += 1;
      continue;
    }

    if (sendResult.retryable) {
      const retryResult = await bumpAdPlatformExportRetry({
        supabase,
        id: row.id,
        lastError: sendResult.error,
        httpStatus: sendResult.httpStatus,
        responseBody: sendResult.responseBody,
        status: "retry",
      });

      if (retryResult.error) {
        items.push({
          id: row.id,
          tenant_id: row.tenant_id,
          platform: row.platform,
          status: "failed",
          reason: `mark_retry_failed: ${retryResult.error}`,
          http_status: sendResult.httpStatus,
        });
        failed += 1;
        continue;
      }

      items.push({
        id: row.id,
        tenant_id: row.tenant_id,
        platform: row.platform,
        status: "retry",
        reason: sendResult.error,
        http_status: sendResult.httpStatus,
      });
      retried += 1;
      continue;
    }

    const failResult = await markAdPlatformExportFailed({
      supabase,
      id: row.id,
      lastError: sendResult.error,
      httpStatus: sendResult.httpStatus,
      responseBody: sendResult.responseBody,
    });

    if (failResult.error) {
      items.push({
        id: row.id,
        tenant_id: row.tenant_id,
        platform: row.platform,
        status: "failed",
        reason: `mark_failed_failed: ${failResult.error}`,
        http_status: sendResult.httpStatus,
      });
      failed += 1;
      continue;
    }

    items.push({
      id: row.id,
      tenant_id: row.tenant_id,
      platform: row.platform,
      status: "failed",
      reason: sendResult.error,
      http_status: sendResult.httpStatus,
    });
    failed += 1;
  }

  return NextResponse.json(
    {
      status: "ok",
      platform,
      tenant_id: tenantId,
      dry_run: dryRun,
      processed,
      sent,
      failed,
      retried,
      skipped,
      items,
    },
    { status: 200 }
  );
}

export async function GET(request: NextRequest) {
  return executeExport(request);
}

export async function POST(request: NextRequest) {
  let payload: TriggerPayload | undefined;

  try {
    payload = (await request.json()) as TriggerPayload;
  } catch {
    payload = undefined;
  }

  return executeExport(request, payload);
}