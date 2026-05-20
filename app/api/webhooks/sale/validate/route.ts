import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { parseJsonObject, toNumber, toText, toTrackingId } from "@/lib/integrations/core";
import { verifySalesSourceToken } from "@/lib/sales-sources/verifySalesSourceToken";

type PayloadValidationIssue = {
  field: string;
  message: string;
};

function resolveCurrency(body: Record<string, unknown>): string | null {
  if (typeof body.currency === "string" && body.currency.trim()) {
    return body.currency.trim();
  }
  const metadata = body.metadata;
  if (
    metadata &&
    typeof metadata === "object" &&
    !Array.isArray(metadata) &&
    typeof (metadata as Record<string, unknown>).currency === "string"
  ) {
    const currency = ((metadata as Record<string, unknown>).currency as string).trim();
    return currency || null;
  }
  return null;
}

function resolveExternalOrderId(body: Record<string, unknown>): string | null {
  return (
    toText(body.external_order_id) ??
    toText(body.unique_external_id) ??
    toText(body.external_id) ??
    null
  );
}

function getSourceTokenFailureStatus(code: string): number {
  if (
    code === "missing_token" ||
    code === "invalid_format" ||
    code === "source_not_found" ||
    code === "token_invalid"
  ) {
    return 401;
  }

  if (code === "source_inactive" || code === "source_revoked") {
    return 403;
  }

  if (code === "lookup_failed" || code === "configuration_error") {
    return 503;
  }

  return 500;
}

function getPayloadIssues(params: {
  trackingId: string | null;
  revenue: number;
  currency: string | null;
  externalOrderId: string | null;
}): PayloadValidationIssue[] {
  const { trackingId, revenue, currency, externalOrderId } = params;
  const issues: PayloadValidationIssue[] = [];

  if (!trackingId) {
    issues.push({ field: "tracking_id", message: "tracking_id is required." });
  }

  if (!Number.isFinite(revenue)) {
    issues.push({ field: "revenue", message: "revenue is required and must be numeric." });
  } else if (revenue < 0) {
    issues.push({ field: "revenue", message: "revenue must be >= 0." });
  }

  if (!currency) {
    issues.push({ field: "currency", message: "currency is required." });
  }

  if (!externalOrderId) {
    issues.push({
      field: "external_order_id",
      message: "external_order_id, unique_external_id or external_id is required.",
    });
  }

  return issues;
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Missing server environment configuration." },
      { status: 500 }
    );
  }

  const url = new URL(req.url);
  const provider = (url.searchParams.get("provider") || "").toLowerCase();
  if (provider !== "custom") {
    return NextResponse.json(
      { error: "Only provider=custom is supported on validate endpoint." },
      { status: 400 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = parseJsonObject(await req.text());
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const sourceToken = req.headers.get("x-origem-source-token");
  const verifiedSource = await verifySalesSourceToken({ supabase, token: sourceToken });
  if (!verifiedSource.ok) {
    return NextResponse.json(
      { error: "Unauthorized sales source." },
      { status: getSourceTokenFailureStatus(verifiedSource.code) }
    );
  }

  const trackingId = toTrackingId(body.tracking_id);
  const revenueRaw = body.revenue;
  const revenue =
    revenueRaw === null || revenueRaw === undefined || revenueRaw === ""
      ? Number.NaN
      : Number(revenueRaw);
  const currency = resolveCurrency(body);
  const externalOrderId = resolveExternalOrderId(body);
  const issues = getPayloadIssues({
    trackingId,
    revenue: Number.isFinite(revenue) ? toNumber(revenueRaw) : Number.NaN,
    currency,
    externalOrderId,
  });

  if (issues.length > 0 || !trackingId) {
    return NextResponse.json(
      { error: "Invalid sale webhook payload.", issues },
      { status: 400 }
    );
  }

  const { data: session, error: sessionError } = await supabase
    .from("tracking_sessions")
    .select("tenant_id, expires_at")
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sessionExpired =
    !!session?.expires_at && new Date(session.expires_at).getTime() <= Date.now();

  if (sessionError || !session || sessionExpired) {
    return NextResponse.json(
      { error: "tracking_id not found for attribution." },
      { status: 404 }
    );
  }

  if (verifiedSource.source.tenant_id !== session.tenant_id) {
    return NextResponse.json({ error: "Unauthorized sales source." }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    valid: true,
    tracking_id: trackingId,
    tenant_matched: true,
    message:
      "Token válido. tracking_id reconhecido. Pronto para receber vendas reais.",
  });
}
