import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { persistClickCapture, searchParamsToJson } from "@/lib/tracking/capture";
import { generateTrackingIdentifiers } from "@/lib/tracking/ids";
import { composePrefillMessage } from "@/lib/tracking/message";
import {
  buildPublicTrackingUrl,
  buildUrlDestination,
  buildWhatsAppDestination,
} from "@/lib/tracking/redirect";

type RouteParams = Promise<{ tenant: string; slug: string }>;

type TenantRow = {
  id: string;
};

type RuntimeError = {
  code?: string;
  message: string;
};

type TrackingLinkRow = {
  id: string;
  tenant_id: string;
  slug: string;
  destination_type: string | null;
  destination_url: string | null;
  phone_number: string | null;
  prefill_message: string | null;
};

function extractFirstIp(forwardedFor: string | null, realIp: string | null): string | null {
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();

    if (first) {
      return first;
    }
  }

  return realIp?.trim() || null;
}

function hashIp(ip: string | null): string | null {
  if (!ip) {
    return null;
  }

  return createHash("sha256").update(ip).digest("hex");
}

function textOrNull(value: string | null): string | null {
  const normalized = value?.trim();
  return normalized && normalized.length > 0 ? normalized : null;
}

async function resolveTenantIdBySlug(params: {
  tenantSlug: string;
}): Promise<{ tenantId: string | null; error: string | null }> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return { tenantId: null, error: "Supabase admin client not configured" };
  }

  const { data, error } = await admin
    .from("tenants")
    .select("id")
    .eq("slug", params.tenantSlug)
    .limit(1)
    .maybeSingle();

  if (!error) {
    return {
      tenantId: (data as TenantRow | null)?.id ?? null,
      error: null,
    };
  }

  const runtimeError = error as RuntimeError;

  // Compatibility fallback for environments where tenants.slug is not available yet.
  if (runtimeError.code !== "42703") {
    return {
      tenantId: null,
      error: runtimeError.message,
    };
  }

  const fallbackColumns = ["id", "store_domain", "name"] as const;

  for (const column of fallbackColumns) {
    const { data: fallbackData, error: fallbackError } = await admin
      .from("tenants")
      .select("id")
      .eq(column, params.tenantSlug)
      .limit(1)
      .maybeSingle();

    if (!fallbackError) {
      const tenantId = (fallbackData as TenantRow | null)?.id ?? null;

      if (tenantId) {
        return {
          tenantId,
          error: null,
        };
      }

      continue;
    }

    const fallbackRuntimeError = fallbackError as RuntimeError;

    if (fallbackRuntimeError.code !== "42703") {
      return {
        tenantId: null,
        error: fallbackRuntimeError.message,
      };
    }
  }

  return {
    tenantId: null,
    error: "Tenant slug column not available and no fallback tenant match was found",
  };
}

function notFoundResponse(): NextResponse {
  return NextResponse.json(
    { error: "Tracking link not found" },
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

function buildRedirectResponse(params: {
  destination: string;
  clickId: string;
  trackingStatus: "recorded" | "degraded";
}): NextResponse {
  const response = NextResponse.redirect(params.destination, 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Tracking-ID", params.clickId);
  response.headers.set("X-Tracking-Status", params.trackingStatus);
  return response;
}

export async function GET(
  request: NextRequest,
  { params }: { params: RouteParams }
) {
  const { tenant: tenantSlug, slug } = await params;

  const tenantResolution = await resolveTenantIdBySlug({ tenantSlug });

  if (!tenantResolution.tenantId) {
    if (tenantResolution.error) {
      console.error({
        event: "tenant_resolution_failed",
        tenant_slug: tenantSlug,
        slug,
        error: tenantResolution.error,
        timestamp: new Date().toISOString(),
      });
    }

    return notFoundResponse();
  }

  const admin = getSupabaseAdminClient();

  if (!admin) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const tenantId = tenantResolution.tenantId;

  const { data: trackingLink, error: trackingLinkError } = await admin
    .from("tracking_links")
    .select("id, tenant_id, slug, destination_type, destination_url, phone_number, prefill_message")
    .eq("tenant_id", tenantId)
    .eq("slug", slug)
    .eq("active", true)
    .limit(1)
    .maybeSingle();

  if (trackingLinkError) {
    console.error({
      event: "tracking_link_lookup_failed",
      slug,
      tenant_slug: tenantSlug,
      error: trackingLinkError.message,
      timestamp: new Date().toISOString(),
    });

    return notFoundResponse();
  }

  const link = (trackingLink as TrackingLinkRow | null) ?? null;

  if (!link) {
    return notFoundResponse();
  }

  const nowIso = new Date().toISOString();
  const searchParams = request.nextUrl.searchParams;
  const queryParams = searchParamsToJson(searchParams);

  const ip = extractFirstIp(
    request.headers.get("x-forwarded-for"),
    request.headers.get("x-real-ip")
  );

  const ipHash = hashIp(ip);

  const userAgent = textOrNull(request.headers.get("user-agent"));
  const referer = textOrNull(request.headers.get("referer"));
  const fbclid = textOrNull(searchParams.get("fbclid"));
  const gclid = textOrNull(searchParams.get("gclid"));
  const ctwaClid = textOrNull(searchParams.get("ctwa_clid"));

  const utmSource = textOrNull(searchParams.get("utm_source"));
  const utmMedium = textOrNull(searchParams.get("utm_medium"));
  const utmCampaign = textOrNull(searchParams.get("utm_campaign"));
  const utmContent = textOrNull(searchParams.get("utm_content"));
  const utmTerm = textOrNull(searchParams.get("utm_term"));
  const sessionId = textOrNull(searchParams.get("session_id"));

  const { clickId, refCode } = generateTrackingIdentifiers();

  const prefilledMessage = composePrefillMessage(link.prefill_message, refCode);
  const publicTrackingUrl = buildPublicTrackingUrl({
    tenantSlug,
    slug,
    fallbackOrigin: request.nextUrl.origin,
  });

  const captureResult = await persistClickCapture({
    supabase: admin,
    record: {
      tracking_link_id: link.id,
      tenant_id: tenantId,
      click_id: clickId,
      ref_code: refCode,
      session_id: sessionId,
      ip_hash: ipHash,
      user_agent: userAgent,
      referer,
      country: null,
      region: null,
      fbclid,
      gclid,
      ctwa_clid: ctwaClid,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      utm_content: utmContent,
      utm_term: utmTerm,
      query_params: queryParams,
      metadata: {
        tenant_slug: tenantSlug,
        slug,
        public_tracking_url: publicTrackingUrl,
      },
      clicked_at: nowIso,
    },
  });

  const destinationType = (link.destination_type || "whatsapp").toLowerCase();

  let destination: string;

  try {
    if (destinationType === "whatsapp") {
      const phoneNumber = textOrNull(link.phone_number);

      if (!phoneNumber) {
        return NextResponse.json(
          { error: "tracking_link phone_number ausente para destino whatsapp" },
          {
            status: 400,
            headers: {
              "Cache-Control": "no-store",
            },
          }
        );
      }

      destination = buildWhatsAppDestination({
        phoneNumber,
        message: prefilledMessage,
      });
    } else if (destinationType === "url") {
      const destinationUrl = textOrNull(link.destination_url);

      if (!destinationUrl) {
        return NextResponse.json(
          { error: "tracking_link destination_url ausente para destino url" },
          {
            status: 400,
            headers: {
              "Cache-Control": "no-store",
            },
          }
        );
      }

      destination = buildUrlDestination({
        destinationUrl,
        requestSearchParams: searchParams,
      });
    } else {
      return NextResponse.json(
        { error: "tracking_link destination_type inválido" },
        {
          status: 400,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Falha ao montar destino de redirect",
      },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  if (!captureResult.ok) {
    console.error({
      event: "click_capture_failed",
      slug,
      tenant_slug: tenantSlug,
      error: captureResult.error.message,
      timestamp: nowIso,
    });

    return buildRedirectResponse({
      destination,
      clickId,
      trackingStatus: "degraded",
    });
  }

  return buildRedirectResponse({
    destination,
    clickId,
    trackingStatus: "recorded",
  });
}
