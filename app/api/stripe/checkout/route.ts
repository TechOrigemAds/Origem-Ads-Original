import { NextRequest, NextResponse } from "next/server";
import { resolveUserTenantFromSession } from "@/app/api/connect/meta/shared";
import { requireTenantContext } from "@/lib/api-auth";
import { getStripeClient, resolveRequestCountry, resolveStripeProPriceId } from "@/lib/stripe";

type GeoAwareRequest = NextRequest & {
  geo?: {
    country?: string | null;
  } | null;
};

export const runtime = "nodejs";

type CheckoutIdentity = {
  userId: string;
  email: string | null;
  tenantId: string;
};

function resolveOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.trim();

  if (forwardedHost) {
    const proto = forwardedProto || "https";
    return `${proto}://${forwardedHost}`;
  }

  return request.nextUrl.origin;
}

async function resolveCheckoutIdentity(
  request: NextRequest
): Promise<{ ok: true; identity: CheckoutIdentity } | { ok: false; response: NextResponse }> {
  const authorization = request.headers.get("authorization")?.trim() ?? "";
  const hasBearerToken = authorization.startsWith("Bearer ");

  if (hasBearerToken) {
    const auth = await requireTenantContext(request);

    if (!auth.ok) {
      return { ok: false, response: auth.response };
    }

    return {
      ok: true,
      identity: {
        userId: auth.context.user.id,
        email: auth.context.user.email ?? null,
        tenantId: auth.context.tenantId,
      },
    };
  }

  const sessionContext = await resolveUserTenantFromSession();

  if (!sessionContext.ok) {
    const status = sessionContext.reason === "unauthorized" ? 401 : 403;
    return {
      ok: false,
      response: NextResponse.json(
        { error: sessionContext.error ?? sessionContext.reason },
        { status }
      ),
    };
  }

  return {
    ok: true,
    identity: {
      userId: sessionContext.user.id,
      email: sessionContext.user.email ?? null,
      tenantId: sessionContext.tenantId,
    },
  };
}

export async function POST(request: NextRequest) {
  const identityResult = await resolveCheckoutIdentity(request);

  if (!identityResult.ok) {
    return identityResult.response;
  }

  if (!identityResult.identity.email) {
    return NextResponse.json(
      { error: "Usuario sem email nao pode iniciar checkout." },
      { status: 400 }
    );
  }

  const country = resolveRequestCountry(request as GeoAwareRequest);
  const priceId = resolveStripeProPriceId(country);
  const stripe = getStripeClient();
  const origin = resolveOrigin(request);

  try {
    const session = await stripe.checkout.sessions.create({
      customer_email: identityResult.identity.email,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      payment_method_collection: "if_required",
      metadata: {
        tenant_id: identityResult.identity.tenantId,
        user_id: identityResult.identity.userId,
        country,
      },
      subscription_data: {
        trial_period_days: 14,
        metadata: {
          tenant_id: identityResult.identity.tenantId,
          user_id: identityResult.identity.userId,
        },
      },
      success_url: `${origin}/dashboard?success&plan=${encodeURIComponent(priceId)}`,
      cancel_url: `${origin}/dashboard?cancel`,
    });

    return NextResponse.json({
      checkout_url: session.url,
      checkout_session_id: session.id,
      country,
      price_id: priceId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "stripe_checkout_create_failed";
    return NextResponse.json(
      {
        error: message,
        country,
        price_id: priceId,
      },
      { status: 500 }
    );
  }
}
