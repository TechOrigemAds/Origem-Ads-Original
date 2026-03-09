import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { getStripeClient, isActiveSubscriptionStatus } from "@/lib/stripe";

type UpsertSubscriptionParams = {
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  subscription: Stripe.Subscription;
  fallbackTenantId?: string | null;
  fallbackUserId?: string | null;
  checkoutSessionId?: string | null;
};

type ExistingSubscriptionRow = {
  tenant_id?: string | null;
  user_id?: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const runtime = "nodejs";

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }

  return value;
}

function asUuidOrNull(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return UUID_PATTERN.test(trimmed) ? trimmed : null;
}

function unixSecondsToIso(value: number | null | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }

  return new Date(value * 1000).toISOString();
}

function resolveStripeCustomerId(customer: Stripe.Subscription["customer"]): string | null {
  if (typeof customer === "string") {
    return customer;
  }

  if (customer && typeof customer === "object" && "id" in customer) {
    return customer.id;
  }

  return null;
}

async function resolveTenantAndUser(params: {
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  subscriptionId: string;
  metadataTenantId?: string | null;
  metadataUserId?: string | null;
}): Promise<{ tenantId: string; userId: string | null }> {
  const metadataTenantId = asUuidOrNull(params.metadataTenantId ?? null);
  const metadataUserId = asUuidOrNull(params.metadataUserId ?? null);

  if (metadataTenantId) {
    return {
      tenantId: metadataTenantId,
      userId: metadataUserId,
    };
  }

  const { data, error } = await params.supabase
    .from("subscriptions")
    .select("tenant_id, user_id")
    .eq("stripe_subscription_id", params.subscriptionId)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`subscriptions_lookup_failed: ${error.message}`);
  }

  const row = (data as ExistingSubscriptionRow | null) ?? null;
  const tenantId = asUuidOrNull(row?.tenant_id ?? null);

  if (!tenantId) {
    throw new Error("stripe_subscription_missing_tenant_id");
  }

  const resolvedUserId = metadataUserId ?? asUuidOrNull(row?.user_id ?? null);

  return {
    tenantId,
    userId: resolvedUserId,
  };
}

async function upsertSubscriptionFromStripe(params: UpsertSubscriptionParams): Promise<void> {
  const stripeCustomerId = resolveStripeCustomerId(params.subscription.customer);

  if (!stripeCustomerId) {
    throw new Error("stripe_subscription_missing_customer_id");
  }

  const metadataTenantId = params.subscription.metadata?.tenant_id ?? params.fallbackTenantId ?? null;
  const metadataUserId = params.subscription.metadata?.user_id ?? params.fallbackUserId ?? null;

  const identity = await resolveTenantAndUser({
    supabase: params.supabase,
    subscriptionId: params.subscription.id,
    metadataTenantId,
    metadataUserId,
  });

  const firstItem = params.subscription.items.data[0];
  const stripePriceId = firstItem?.price?.id ?? null;
  const currentPeriodEnd = firstItem?.current_period_end ?? null;

  const payload = {
    tenant_id: identity.tenantId,
    user_id: identity.userId,
    stripe_customer_id: stripeCustomerId,
    stripe_subscription_id: params.subscription.id,
    stripe_price_id: stripePriceId,
    stripe_status: params.subscription.status,
    active: isActiveSubscriptionStatus(params.subscription.status),
    trial_ends_at: unixSecondsToIso(params.subscription.trial_end),
    current_period_end: unixSecondsToIso(currentPeriodEnd),
    checkout_session_id: params.checkoutSessionId ?? null,
  };

  const { error } = await params.supabase
    .from("subscriptions")
    .upsert(payload, { onConflict: "stripe_subscription_id" });

  if (error) {
    throw new Error(`subscriptions_upsert_failed: ${error.message}`);
  }
}

function getSubscriptionIdFromCheckoutSession(
  session: Stripe.Checkout.Session
): string | null {
  if (typeof session.subscription === "string") {
    return session.subscription;
  }

  if (session.subscription && typeof session.subscription === "object" && "id" in session.subscription) {
    return session.subscription.id;
  }

  return null;
}

export async function POST(request: Request) {
  const stripeSignature = request.headers.get("stripe-signature")?.trim();

  if (!stripeSignature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const webhookSecret = readRequiredEnv("STRIPE_WEBHOOK_SECRET");
  const stripe = getStripeClient();
  const rawBody = await request.text();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, stripeSignature, webhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "stripe_webhook_signature_invalid";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuracao de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.mode !== "subscription") {
          break;
        }

        const subscriptionId = getSubscriptionIdFromCheckoutSession(session);

        if (!subscriptionId) {
          break;
        }

        const subscription = await stripe.subscriptions.retrieve(subscriptionId);

        await upsertSubscriptionFromStripe({
          supabase,
          subscription: subscription as Stripe.Subscription,
          fallbackTenantId: session.metadata?.tenant_id ?? null,
          fallbackUserId: session.metadata?.user_id ?? null,
          checkoutSessionId: session.id,
        });
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;

        await upsertSubscriptionFromStripe({
          supabase,
          subscription,
        });
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "stripe_webhook_processing_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
