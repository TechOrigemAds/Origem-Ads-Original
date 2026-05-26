import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireTenantContext } from "@/lib/api-auth";
import { resolveCommercialPlan } from "@/lib/billingConfig";
import {
  getStripeServerClient,
  resolveStripeCheckoutReturnUrls,
  resolveStripePriceIdForSelection,
} from "@/lib/billing/stripe-server";

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

async function resolveTenantIdForCookieUser(params: {
  userId: string;
  requestedTenantId: string | null;
}): Promise<{ tenantId: string | null; fatalError: string | null }> {
  const supabase = await createClient();
  const { userId, requestedTenantId } = params;

  const profileQuery = supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1);

  const { data: profileRow, error: profileError } = requestedTenantId
    ? await profileQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await profileQuery.maybeSingle();

  if (profileError && !isSchemaFallbackError(profileError.code)) {
    return { tenantId: null, fatalError: profileError.message };
  }

  const profileTenantId = (profileRow as TenantCandidate | null)?.tenant_id ?? null;
  if (profileTenantId) return { tenantId: profileTenantId, fatalError: null };

  const ownerQuery = supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1);

  const { data: ownerRow, error: ownerError } = requestedTenantId
    ? await ownerQuery.eq("id", requestedTenantId).maybeSingle()
    : await ownerQuery.maybeSingle();

  if (ownerError && !isSchemaFallbackError(ownerError.code)) {
    return { tenantId: null, fatalError: ownerError.message };
  }

  const ownerTenantId = (ownerRow as TenantCandidate | null)?.id ?? null;
  if (ownerTenantId) return { tenantId: ownerTenantId, fatalError: null };

  const memberQuery = supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1);

  const { data: memberRow, error: memberError } = requestedTenantId
    ? await memberQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await memberQuery.maybeSingle();

  if (memberError && !isSchemaFallbackError(memberError.code)) {
    return { tenantId: null, fatalError: memberError.message };
  }

  const memberTenantId = (memberRow as TenantCandidate | null)?.tenant_id ?? null;
  if (memberTenantId) return { tenantId: memberTenantId, fatalError: null };

  const legacyQuery = supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1);

  const { data: legacyRow, error: legacyError } = requestedTenantId
    ? await legacyQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await legacyQuery.maybeSingle();

  if (legacyError && !isSchemaFallbackError(legacyError.code)) {
    return { tenantId: null, fatalError: legacyError.message };
  }

  return {
    tenantId: (legacyRow as TenantCandidate | null)?.tenant_id ?? null,
    fatalError: null,
  };
}

async function resolveServerSideTenantContext(request: NextRequest): Promise<
  | {
      ok: true;
      tenantId: string;
      userId: string;
      userEmail: string | null;
    }
  | { ok: false; response: NextResponse }
> {
  const hasBearerAuthHeader = Boolean(request.headers.get("authorization")?.trim());
  const bearerAuth = await requireTenantContext(request);

  if (bearerAuth.ok) {
    return {
      ok: true,
      tenantId: bearerAuth.context.tenantId,
      userId: bearerAuth.context.user.id,
      userEmail: bearerAuth.context.user.email ?? null,
    };
  }

  if (bearerAuth.response.status !== 401 || hasBearerAuthHeader) {
    return { ok: false, response: bearerAuth.response };
  }

  let userId: string | null = null;
  let userEmail: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

    userId = user.id;
    userEmail = user.email ?? null;
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const requestedTenantId =
    request.headers.get("x-tenant-id")?.trim() ??
    request.nextUrl.searchParams.get("tenant_id")?.trim() ??
    null;

  const tenantResolution = await resolveTenantIdForCookieUser({
    userId,
    requestedTenantId,
  });

  if (tenantResolution.fatalError) {
    console.error("[billing.checkout-session] tenant_resolution_fatal_error", {
      message: tenantResolution.fatalError,
      hasRequestedTenantId: Boolean(requestedTenantId),
      path: request.nextUrl.pathname,
    });
    return {
      ok: false,
      response: NextResponse.json({ error: tenantResolution.fatalError }, { status: 500 }),
    };
  }

  if (!tenantResolution.tenantId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: true,
    tenantId: tenantResolution.tenantId,
    userId,
    userEmail,
  };
}

async function readCheckoutRequest(
  request: NextRequest
): Promise<{ plan: string | null; bucket: string | null; isFormSubmission: boolean }> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  const isFormSubmission =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  if (isFormSubmission) {
    const formData = await request.formData();
    return {
      plan: String(formData.get("plan") ?? "").trim() || null,
      bucket: String(formData.get("bucket") ?? "").trim() || null,
      isFormSubmission,
    };
  }

  const body = (await request.json().catch(() => ({}))) as {
    plan?: unknown;
    bucket?: unknown;
  };

  return {
    plan: typeof body.plan === "string" ? body.plan.trim() || null : null,
    bucket: typeof body.bucket === "string" ? body.bucket.trim() || null : null,
    isFormSubmission,
  };
}

export async function POST(request: NextRequest) {
  try {
    const auth = await resolveServerSideTenantContext(request);
    if (!auth.ok) {
      return auth.response;
    }

    const payload = await readCheckoutRequest(request);
    const plan = resolveCommercialPlan(payload.plan);

    if (!plan) {
      return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
    }

    const countryCode =
      request.headers.get("x-vercel-ip-country") ??
      request.headers.get("cf-ipcountry") ??
      request.headers.get("x-country-code");

    const selection = (() => {
      try {
        return resolveStripePriceIdForSelection({
          plan,
          countryCode,
          acceptLanguage: request.headers.get("accept-language"),
          expectedBucket: payload.bucket,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : "invalid_selection";
        return { error: reason } as const;
      }
    })();

    if ("error" in selection) {
      const status = selection.error === "bucket_mismatch" ? 400 : 422;
      return NextResponse.json({ error: selection.error }, { status });
    }

    const stripe = getStripeServerClient();
    const origin = request.nextUrl.origin;
    const returnUrls = resolveStripeCheckoutReturnUrls(origin);
    const successUrl = new URL(returnUrls.successUrl, origin);
    successUrl.pathname = "/paywall";
    successUrl.search = "checkout=success&session_id={CHECKOUT_SESSION_ID}";

    const cancelUrl = new URL(returnUrls.cancelUrl, origin);
    cancelUrl.pathname = "/paywall";
    cancelUrl.search = "checkout=cancelled";

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: selection.realPriceId, quantity: 1 }],
      success_url: successUrl.toString(),
      cancel_url: cancelUrl.toString(),
      client_reference_id: auth.tenantId,
      customer_email: auth.userEmail ?? undefined,
      metadata: {
        tenant_id: auth.tenantId,
        selected_plan: selection.plan,
        selected_bucket: selection.bucket,
        logical_price_id: selection.logicalPriceId ?? "",
        entry_source: "paywall",
      },
      subscription_data: {
        metadata: {
          tenant_id: auth.tenantId,
          selected_plan: selection.plan,
          selected_bucket: selection.bucket,
          logical_price_id: selection.logicalPriceId ?? "",
          entry_source: "paywall",
        },
      },
    });

    if (!checkoutSession.url) {
      return NextResponse.json({ error: "checkout_url_unavailable" }, { status: 502 });
    }

    if (payload.isFormSubmission) {
      return NextResponse.redirect(checkoutSession.url, { status: 303 });
    }

    return NextResponse.json(
      {
        checkoutUrl: checkoutSession.url,
        sessionId: checkoutSession.id,
        selectedPlan: selection.plan,
        selectedBucket: selection.bucket,
        logicalPriceId: selection.logicalPriceId,
        entrySource: "paywall",
      },
      { status: 200 }
    );
  } catch (error) {
    const err = error instanceof Error ? error : new Error("unknown_checkout_session_error");
    console.error("[billing.checkout-session] unhandled_error", {
      message: err.message,
      name: err.name,
      hasAuthorizationHeader: Boolean(request.headers.get("authorization")),
      hasCookieHeader: Boolean(request.headers.get("cookie")),
      path: request.nextUrl.pathname,
    });
    return NextResponse.json({ error: "checkout_session_internal_error" }, { status: 500 });
  }
}
