import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  detectCommercialBucket,
  getCommercialRequestContext,
} from "@/lib/billingConfig";
import {
  getBillingEntitlement,
  getLatestSubscriptionSnapshotForUser,
  upsertCheckoutSnapshot,
} from "@/lib/billing-entitlement";
import {
  buildCheckoutRedirect,
  isPaidSurfacePlan,
  normalizePlan,
} from "@/lib/auth-redirect";
import { ensureUserAccountBootstrap } from "@/lib/account-bootstrap";
import { createClient } from "@/lib/supabase/server";
import { getStripeServerClient, resolveStripePriceId } from "@/lib/stripe";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function getOriginFromHeaders(requestHeaders: Headers): string {
  const proto = requestHeaders.get("x-forwarded-proto") ?? "http";
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");

  if (!host) {
    throw new Error("Unable to resolve request host for Stripe checkout.");
  }

  return `${proto}://${host}`;
}

async function resolveReusableCheckoutUrl(params: {
  checkoutSessionId: string | null;
  priceId: string;
  requestedPlan: "protecao" | "lucro";
}) {
  if (!params.checkoutSessionId) {
    return null;
  }

  const stripe = getStripeServerClient();
  const session = await stripe.checkout.sessions.retrieve(params.checkoutSessionId, {
    expand: ["line_items.data.price"],
  });

  const sessionPriceId =
    typeof session.line_items?.data?.[0]?.price?.id === "string"
      ? session.line_items.data[0].price.id
      : null;
  const sessionPlan = session.metadata?.plan;

  if (
    session.status === "open" &&
    session.payment_status === "unpaid" &&
    sessionPriceId === params.priceId &&
    sessionPlan === params.requestedPlan &&
    session.url
  ) {
    return session.url;
  }

  return null;
}

export default async function BillingCheckoutPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const requestedPlan = normalizePlan(toSingle(params.plan));
  const source = toSingle(params.source) ?? "pricing";

  if (!isPaidSurfacePlan(requestedPlan)) {
    redirect("/pricing");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(buildCheckoutRedirect(requestedPlan, source))}`);
  }

  await ensureUserAccountBootstrap(user);

  const snapshot = await getLatestSubscriptionSnapshotForUser(user.id);
  const entitlement = getBillingEntitlement(snapshot);

  if (entitlement.hasActiveSubscription) {
    if (entitlement.activePlan === requestedPlan) {
      redirect("/dashboard");
    }

    redirect(`/api/billing/portal?return_to=${encodeURIComponent("/dashboard/account")}`);
  }

  const requestHeaders = await headers();
  const bucket = detectCommercialBucket(getCommercialRequestContext(requestHeaders));
  const priceId = resolveStripePriceId({ bucket, plan: requestedPlan });

  const reusableCheckoutUrl =
    snapshot?.status === "checkout_pending" &&
    snapshot.plan === requestedPlan &&
    !snapshot.active
      ? await resolveReusableCheckoutUrl({
          checkoutSessionId: snapshot.checkoutSessionId,
          priceId,
          requestedPlan,
        })
      : null;

  if (reusableCheckoutUrl) {
    redirect(reusableCheckoutUrl);
  }

  const stripe = getStripeServerClient();
  const origin = getOriginFromHeaders(requestHeaders);
  const successUrl = new URL("/dashboard/account", origin);
  successUrl.searchParams.set("billing", "success");
  successUrl.searchParams.set("plan", requestedPlan);
  successUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");

  const cancelUrl = new URL("/pricing", origin);
  cancelUrl.searchParams.set("billing", "cancelled");
  cancelUrl.searchParams.set("plan", requestedPlan);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    success_url: successUrl.toString(),
    cancel_url: cancelUrl.toString(),
    client_reference_id: user.id,
    customer: snapshot?.customerId ?? undefined,
    customer_email: snapshot?.customerId ? undefined : user.email ?? undefined,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: {
      user_id: user.id,
      plan: requestedPlan,
      bucket,
      source,
    },
    subscription_data: {
      trial_period_days: 7,
      metadata: {
        user_id: user.id,
        plan: requestedPlan,
        bucket,
        source,
      },
    },
  });

  await upsertCheckoutSnapshot({
    userId: user.id,
    customerId: typeof session.customer === "string" ? session.customer : null,
    checkoutSessionId: session.id,
    subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
    priceId,
    plan: requestedPlan,
    bucket,
    status: "checkout_pending",
  });

  if (!session.url) {
    throw new Error("Stripe checkout session did not return a URL.");
  }

  redirect(session.url);
}
