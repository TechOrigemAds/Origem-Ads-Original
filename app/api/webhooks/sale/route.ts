import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { writeCanonicalOrder } from "@/lib/orders/writeCanonicalOrder";
import { checkApiRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  asObject,
  getIntegration,
  isSupportedProvider,
  parseJsonObject,
  toNumber,
  toText,
  toTrackingId,
} from "@/lib/integrations/core";
import type { IntegrationProvider, JsonObject } from "@/lib/integrations/core/types";
import { getShopifyShopDomain, verifyShopifyHmac } from "@/lib/integrations/shopify";
import { verifySalesSourceToken } from "@/lib/sales-sources/verifySalesSourceToken";

type TenantRow = {
  id: string;
  webhook_secret: string;
  store_domain: string | null;
};

type PayloadValidationIssue = {
  field: string;
  message: string;
};

const WEBHOOK_SCOPE = "api:webhooks:sale";
const WEBHOOK_RATE_LIMIT = 120;
const RATE_LIMIT_WINDOW_SECONDS = 60;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }

  return "unknown error";
}

function extractOutcomeContext(body: JsonObject): Record<string, unknown> {
  const context: Record<string, unknown> = {};
  const conversationId = toText(body.conversation_id);
  const leadId = toText(body.lead_id);
  const currency = toText(body.currency);
  const productName = toText(body.product_name);
  const serviceName = toText(body.service_name);
  const outcomeSource = toText(body.outcome_source);
  const closedAt = toText(body.closed_at);
  const externalOrderId = toText(body.external_order_id);
  const customerEmail = toText(body.customer_email) ?? toText(body.email);
  const customerPhone = toText(body.customer_phone) ?? toText(body.phone);
  const convertedRaw = body.converted;
  const saleValueRaw = body.sale_value;
  const saleValue =
    (typeof saleValueRaw === "number" || typeof saleValueRaw === "string") &&
    Number.isFinite(toNumber(saleValueRaw))
      ? toNumber(saleValueRaw)
      : null;
  const revenueRaw = body.revenue;
  const revenueFallback =
    (typeof revenueRaw === "number" || typeof revenueRaw === "string") &&
    Number.isFinite(toNumber(revenueRaw))
      ? toNumber(revenueRaw)
      : null;

  if (conversationId) context.conversation_id = conversationId;
  if (leadId) context.lead_id = leadId;
  if (currency) context.currency = currency;
  if (productName) context.product_name = productName;
  if (serviceName) context.service_name = serviceName;
  if (outcomeSource) context.outcome_source = outcomeSource;
  if (closedAt) context.closed_at = closedAt;
  if (externalOrderId) context.external_order_id = externalOrderId;
  if (customerEmail) {
    context.customer_email = customerEmail;
    context.email = customerEmail;
  }
  if (customerPhone) {
    context.customer_phone = customerPhone;
    context.phone = customerPhone;
  }
  if (typeof convertedRaw === "boolean") context.converted = convertedRaw;
  if (saleValue !== null && saleValue >= 0) {
    context.sale_value = saleValue;
  } else if (revenueFallback !== null && revenueFallback >= 0) {
    context.sale_value = revenueFallback;
  }

  return context;
}

function resolveCurrency(body: JsonObject): string | null {
  const metadata = asObject(body.metadata);

  return toText(body.currency) ?? toText(metadata.currency);
}

function resolveExternalOrderId(body: JsonObject): string | null {
  const metadata = asObject(body.metadata);

  return (
    toText(body.external_order_id) ??
    toText(body.unique_external_id) ??
    toText(body.external_id) ??
    toText(metadata.external_order_id) ??
    toText(metadata.unique_external_id) ??
    toText(metadata.external_id)
  );
}

function getLegacySalePayloadIssues(params: {
  trackingId: string | null;
  revenue: number;
  currency: string | null;
  idempotencyKey: string | null;
}): PayloadValidationIssue[] {
  const { trackingId, revenue, currency, idempotencyKey } = params;
  const issues: PayloadValidationIssue[] = [];

  if (!trackingId) {
    issues.push({
      field: "tracking_id",
      message: "tracking_id is required.",
    });
  }

  if (!Number.isFinite(revenue)) {
    issues.push({
      field: "revenue",
      message: "revenue is required and must be numeric.",
    });
  } else if (revenue < 0) {
    issues.push({
      field: "revenue",
      message: "revenue must be >= 0.",
    });
  }

  if (!currency) {
    issues.push({
      field: "currency",
      message: "currency is required.",
    });
  }

  if (!idempotencyKey) {
    issues.push({
      field: "external_order_id",
      message:
        "external_order_id, unique_external_id or external_id is required for idempotency.",
    });
  }

  return issues;
}

async function logIntegration(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  params: {
    provider: string;
    level: "info" | "warn" | "error";
    message: string;
    payload?: Record<string, unknown>;
  }
) {
  const { provider, level, message, payload } = params;

  await supabase.from("integration_logs").insert({
    provider,
    level,
    message,
    payload: payload ?? null,
  });
}

async function resolveTenantForProvider(params: {
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  provider: IntegrationProvider;
  token: string | null;
  request: NextRequest;
  rawBody: string;
}): Promise<{ tenant: TenantRow | null; response: NextResponse | null }> {
  const { supabase, provider, token, request, rawBody } = params;

  if (provider === "shopify") {
    const hmac = request.headers.get("x-shopify-hmac-sha256");
    const shopDomain = getShopifyShopDomain(request.headers);

    if (!hmac || !shopDomain) {
      return {
        tenant: null,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

    const { data: tenant, error } = await supabase
      .from("tenants")
      .select("id, webhook_secret, store_domain")
      .eq("store_domain", shopDomain)
      .single();

    if (error || !tenant) {
      return {
        tenant: null,
        response: NextResponse.json({ error: "Tenant not found" }, { status: 404 }),
      };
    }

    const valid = verifyShopifyHmac(rawBody, hmac, tenant.webhook_secret);

    if (!valid) {
      return {
        tenant: null,
        response: NextResponse.json({ error: "Invalid signature" }, { status: 401 }),
      };
    }

    return {
      tenant,
      response: null,
    };
  }

  if (!token) {
    return {
      tenant: null,
      response: NextResponse.json({ error: "Token de tenant ausente." }, { status: 401 }),
    };
  }

  const { data: tenant, error } = await supabase
    .from("tenants")
    .select("id, webhook_secret, store_domain")
    .eq("webhook_secret", token)
    .single();

  if (error || !tenant) {
    return {
      tenant: null,
      response: NextResponse.json({ error: "Tenant not found" }, { status: 404 }),
    };
  }

  return {
    tenant,
    response: null,
  };
}

async function enqueueDecisionJob(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  tenantId: string
) {
  const { error } = await supabase.rpc("enqueue_decision_job", {
    p_tenant_id: tenantId,
  });

  return error;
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

  if (code === "lookup_failed") {
    return 503;
  }

  return 500;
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
  const providerParam = (url.searchParams.get("provider") || "shopify").toLowerCase();
  const token = url.searchParams.get("token");
  const ipAddress = extractClientIp(req);
  const sourceToken = req.headers.get("x-origem-source-token");

  const rateLimit = await checkApiRateLimit({
    supabase,
    scope: WEBHOOK_SCOPE,
    identifier: `${providerParam}:${ipAddress}`,
    limit: WEBHOOK_RATE_LIMIT,
    windowSeconds: RATE_LIMIT_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const rawBody = await req.text();
  let body: JsonObject;

  try {
    body = parseJsonObject(rawBody);
  } catch {
    await logIntegration(supabase, {
      provider: providerParam,
      level: "error",
      message: "webhook_json_parse_error",
      payload: {
        raw_body_preview: rawBody.slice(0, 500),
      },
    });

    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (isSupportedProvider(providerParam)) {
    const provider = providerParam;
    const tenantResolution = await resolveTenantForProvider({
      supabase,
      provider,
      token,
      request: req,
      rawBody,
    });

    if (tenantResolution.response) {
      await logIntegration(supabase, {
        provider,
        level: "warn",
        message: "webhook_auth_failed",
        payload: {
          reason: tenantResolution.response.status,
          ip_address: ipAddress,
        },
      });

      return tenantResolution.response;
    }

    const tenant = tenantResolution.tenant;

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const integration = getIntegration(provider);

    try {
      const normalized = integration.parse(body);
      const outcomeContext = extractOutcomeContext(body);
      const metadata = {
        ...asObject(normalized.metadata),
        ...outcomeContext,
        received_provider: provider,
      };

      const { error: insertError } = await supabase.from("tracking_events").insert({
        tenant_id: tenant.id,
        ad_id: null,
        tracking_id: normalized.trackingId,
        event_type: "sale",
        revenue: normalized.revenue,
        metadata,
        external_id: normalized.externalId,
        unique_external_id: normalized.uniqueExternalId,
        provider,
        raw_payload: body,
        normalization_status: "pending",
      });

      if (insertError) {
        if (insertError.code === "23505") {
          return NextResponse.json({ ok: true, duplicate: true });
        }

        await logIntegration(supabase, {
          provider,
          level: "error",
          message: "tracking_event_insert_failed",
          payload: {
            details: insertError.message,
            tenant_id: tenant.id,
            external_id: normalized.externalId,
          },
        });

        return NextResponse.json(
          { error: "Falha ao registrar evento de venda." },
          { status: 500 }
        );
      }

      if (normalized.trackingId) {
        const canonicalOrder = await writeCanonicalOrder({
          supabase,
          tenantId: tenant.id,
          trackingId: normalized.trackingId,
          revenue: normalized.revenue,
          uniqueExternalId: normalized.uniqueExternalId ?? null,
        });

        if (canonicalOrder.error) {
          await logIntegration(supabase, {
            provider,
            level: "error",
            message: "canonical_order_insert_failed",
            payload: {
              details: canonicalOrder.error,
              tenant_id: tenant.id,
              tracking_id: normalized.trackingId,
              order_key: canonicalOrder.orderKey,
            },
          });

          return NextResponse.json(
            { error: "Falha ao registrar order canonica." },
            { status: 500 }
          );
        }
      }

      const enqueueError = await enqueueDecisionJob(supabase, tenant.id);

      if (enqueueError) {
        await logIntegration(supabase, {
          provider,
          level: "warn",
          message: "enqueue_decision_job_failed",
          payload: {
            details: enqueueError.message,
            tenant_id: tenant.id,
          },
        });
      }

      return NextResponse.json({ ok: true, queued: true });
    } catch (error) {
      await logIntegration(supabase, {
        provider,
        level: "error",
        message: "provider_parse_failed",
        payload: {
          error: getErrorMessage(error),
          tenant_id: tenant.id,
        },
      });

      return NextResponse.json(
        { error: "Falha ao processar payload do provider." },
        { status: 400 }
      );
    }
  }

  const verifiedSource = sourceToken
    ? await verifySalesSourceToken({
        supabase,
        token: sourceToken,
      })
    : null;

  if (verifiedSource && !verifiedSource.ok) {
    await logIntegration(supabase, {
      provider: "legacy",
      level: "warn",
      message: "source_token_auth_failed",
      payload: {
        code: verifiedSource.code,
        ip_address: ipAddress,
      },
    });

    return NextResponse.json(
      { error: "Unauthorized sales source." },
      { status: getSourceTokenFailureStatus(verifiedSource.code) }
    );
  }

  const trackingId = toTrackingId(body.tracking_id);
  const revenue = toNumber(body.revenue);
  const currency = resolveCurrency(body);
  const idempotencyKey = resolveExternalOrderId(body);
  const externalOrderId = toText(body.external_order_id) ?? idempotencyKey;
  const uniqueExternalId = idempotencyKey;
  const legacyPayloadIssues = getLegacySalePayloadIssues({
    trackingId,
    revenue,
    currency,
    idempotencyKey,
  });

  if (legacyPayloadIssues.length > 0 || !trackingId) {
    return NextResponse.json(
      {
        error: "Invalid sale webhook payload.",
        issues: legacyPayloadIssues,
      },
      { status: 400 }
    );
  }

  const { data: session, error: sessionError } = await supabase
    .from("tracking_sessions")
    .select("tenant_id, ad_id, expires_at")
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

  const source = verifiedSource?.ok ? verifiedSource.source : null;

  if (source && source.tenant_id !== session.tenant_id) {
    await logIntegration(supabase, {
      provider: "legacy",
      level: "warn",
      message: "source_tenant_mismatch",
      payload: {
        sales_source_id: source.id,
        sales_source_tenant_id: source.tenant_id,
        session_tenant_id: session.tenant_id,
        tracking_id: trackingId,
      },
    });

    return NextResponse.json({ error: "Unauthorized sales source." }, { status: 403 });
  }

  const legacyOutcomeContext = extractOutcomeContext(body);
  const legacyMetadata = {
    ...asObject(body.metadata),
    ...legacyOutcomeContext,
    currency,
    ...(externalOrderId ? { external_order_id: externalOrderId } : {}),
    ...(source
      ? {
          sales_source_id: source.id,
          sales_source_type: source.source_type,
          sales_source_provider: source.provider,
        }
      : {}),
  };

  const { error: insertError } = await supabase.from("tracking_events").insert({
    tenant_id: session.tenant_id,
    ad_id: session.ad_id,
    tracking_id: trackingId,
    event_type: "sale",
    revenue,
    metadata: legacyMetadata,
    external_id: toText(body.external_id) ?? externalOrderId,
    unique_external_id: uniqueExternalId,
    provider: "legacy",
    raw_payload: body,
    normalization_status: "pending",
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json({ ok: true, duplicate: true, idempotency_key: uniqueExternalId });
    }

    await logIntegration(supabase, {
      provider: "legacy",
      level: "error",
      message: "legacy_tracking_event_insert_failed",
      payload: {
        details: insertError.message,
        tracking_id: trackingId,
        idempotency_key: uniqueExternalId,
      },
    });

    return NextResponse.json(
      { error: "Falha ao registrar evento de venda legado." },
      { status: 500 }
    );
  }

  const canonicalOrder = await writeCanonicalOrder({
    supabase,
    tenantId: session.tenant_id,
    trackingId,
    revenue,
    uniqueExternalId,
  });

  if (canonicalOrder.error) {
    await logIntegration(supabase, {
      provider: "legacy",
      level: "error",
      message: "canonical_order_insert_failed",
      payload: {
        details: canonicalOrder.error,
        tracking_id: trackingId,
        tenant_id: session.tenant_id,
        order_key: canonicalOrder.orderKey,
      },
    });

    return NextResponse.json(
      { error: "Falha ao registrar order canonica legado." },
      { status: 500 }
    );
  }

  const enqueueError = await enqueueDecisionJob(supabase, session.tenant_id);

  if (enqueueError) {
    await logIntegration(supabase, {
      provider: "legacy",
      level: "warn",
      message: "enqueue_decision_job_failed",
      payload: {
        details: enqueueError.message,
        tenant_id: session.tenant_id,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    queued: true,
    legacy: true,
    idempotency_key: uniqueExternalId,
  });
}
