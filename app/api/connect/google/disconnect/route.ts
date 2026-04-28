import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  buildConnectAdsUrl,
  buildLoginUrl,
  resolveUserTenantFromSession,
  type UpsertRuntimeError,
} from "@/app/api/connect/google/shared";

type AdAccountDisconnectRow = {
  id: string;
  metadata: unknown;
};

type UpdatePayload = Record<string, unknown>;

function toMetadata(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return { ...(value as Record<string, unknown>) };
}

function errorText(error: UpsertRuntimeError | null): string {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function mentionsColumn(error: UpsertRuntimeError | null, column: string): boolean {
  return errorText(error).includes(column.toLowerCase());
}

function isMissingColumn(error: UpsertRuntimeError | null, column: string): boolean {
  if (!mentionsColumn(error, column)) {
    return false;
  }

  if (error?.code === "42703" || error?.code === "PGRST204") {
    return true;
  }

  const text = errorText(error);
  return text.includes("could not find") && text.includes("schema cache");
}

function isStatusConstraintError(error: UpsertRuntimeError | null): boolean {
  if (error?.code !== "23514") {
    return false;
  }

  const text = errorText(error);
  return text.includes("status") || text.includes("ad_accounts_status_check");
}

function getColumnDiagnostic(error: UpsertRuntimeError | null): string | null {
  if (!error) {
    return null;
  }

  if (error.code === "42703" || error.code === "PGRST204") {
    return "missing_column";
  }

  if (error.code === "23502") {
    return "invalid_null_column";
  }

  if (isStatusConstraintError(error)) {
    return "invalid_status_constraint";
  }

  return null;
}

function logDisconnectUpdateError(error: UpsertRuntimeError | null) {
  console.error("ad_account_disconnect_failed", {
    provider: "google",
    stage: "disconnect_update",
    code: error?.code ?? null,
    message: error?.message ?? "Failed to disconnect Google ad account",
    column_diagnostic: getColumnDiagnostic(error),
  });
}

async function updateWithOptionalColumns(params: {
  rowId: string;
  payload: UpdatePayload;
  optionalColumns: string[];
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { ok: false, error: "Supabase admin client not configured on server" };
  }

  const payload = { ...params.payload };

  while (true) {
    const { error } = await admin.from("ad_accounts").update(payload).eq("id", params.rowId);
    const runtimeError = (error ?? null) as UpsertRuntimeError | null;

    if (!runtimeError) {
      return { ok: true as const };
    }

    const missingOptional = params.optionalColumns.find((column) =>
      isMissingColumn(runtimeError, column)
    );

    if (missingOptional) {
      delete payload[missingOptional];
      continue;
    }

    if (payload.status === "expired" && isStatusConstraintError(runtimeError)) {
      payload.status = "error";
      continue;
    }

    logDisconnectUpdateError(runtimeError);

    return {
      ok: false as const,
      error: runtimeError.message || "Failed to disconnect Google ad account",
    };
  }
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  const session = await resolveUserTenantFromSession();

  if (!session.ok) {
    if (session.reason === "unauthorized") {
      return NextResponse.redirect(buildLoginUrl(requestUrl));
    }

    return NextResponse.redirect(
      buildConnectAdsUrl(requestUrl, { error: session.reason })
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.redirect(
      buildConnectAdsUrl(requestUrl, { error: "save_failed" })
    );
  }

  const { data: rows, error: selectError } = await admin
    .from("ad_accounts")
    .select("id,metadata")
    .eq("tenant_id", session.tenantId)
    .or("platform.eq.google,provider.eq.google");

  if (selectError) {
    return NextResponse.redirect(
      buildConnectAdsUrl(requestUrl, { error: "save_failed" })
    );
  }

  const nowIso = new Date().toISOString();
  const typedRows = (rows ?? []) as AdAccountDisconnectRow[];

  for (const row of typedRows) {
    const mergedMetadata = {
      ...toMetadata(row.metadata),
      oauth_placeholder: false,
      disconnected_at: nowIso,
      disconnected_by: session.user.id,
      disconnect_reason: "user_requested",
    };

    const updateResult = await updateWithOptionalColumns({
      rowId: row.id,
      payload: {
        access_token: null,
        refresh_token: null,
        token_expires_at: null,
        external_account_id: null,
        account_name: "placeholder",
        provider_account_id: null,
        business_id: null,
        manager_account_id: null,
        selected_customer_id: null,
        status: "expired",
        metadata: mergedMetadata,
        updated_at: nowIso,
      },
      optionalColumns: [
        "provider_account_id",
        "business_id",
        "manager_account_id",
        "selected_customer_id",
      ],
    });

    if (!updateResult.ok) {
      return NextResponse.redirect(
        buildConnectAdsUrl(requestUrl, { error: "save_failed" })
      );
    }
  }

  return NextResponse.redirect(
    buildConnectAdsUrl(requestUrl, { status: "disconnected_google" })
  );
}
