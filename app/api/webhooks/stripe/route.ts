import { NextResponse } from "next/server";
import Stripe from "stripe";
import {
  syncSnapshotFromStripeSubscription,
  upsertCheckoutSnapshot,
} from "@/lib/billing-entitlement";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { getStripeServerClient, getStripeWebhookSecret } from "@/lib/stripe";

export const runtime = "nodejs";

function isPaidPlan(value: string | null | undefined): value is "protecao" | "lucro" {
  return value === "protecao" || value === "lucro";
}

function isBucket(value: string | null | undefined): value is "br" | "emerging" | "us" | "eu" {
  return value === "br" || value === "emerging" || value === "us" || value === "eu";
}

async function markWebhookProcessed(eventId: string, eventType: string) {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { error } = await admin.from("stripe_webhook_events").insert({
    event_id: eventId,
    event_type: eventType,
  });

  if (error && error.code !== "23505") {
    throw new Error(error.message);
  }
}

async function wasWebhookProcessed(eventId: string) {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data, error } = await admin
    .from("stripe_webhook_events")
    .select("event_id")
    .eq("event_id", eventId)
    .maybeSingle<{ event_id: string }>();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data?.event_id);
}

async function syncFromSubscriptionId(subscriptionId: string) {
  const stripe = getStripeServerClient();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await syncSnapshotFromStripeSubscription({ subscription });
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;

  if (subscriptionId) {
    const stripe = getStripeServerClient();
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await syncSnapshotFromStripeSubscription({
      subscription,
      checkoutSessionId: session.id,
      fallbackUserId: session.metadata?.user_id ?? null,
      fallbackBucket: isBucket(session.metadata?.bucket) ? session.metadata.bucket : null,
      fallbackPlan: isPaidPlan(session.metadata?.plan) ? session.metadata.plan : null,
    });
    return;
  }

  const userId = session.metadata?.user_id ?? null;
  const plan = isPaidPlan(session.metadata?.plan) ? session.metadata.plan : null;
  const bucket = isBucket(session.metadata?.bucket) ? session.metadata.bucket : null;
  const priceId =
    typeof session.line_items?.data?.[0]?.price?.id === "string"
      ? session.line_items.data[0].price.id
      : null;

  if (!userId || !plan || !bucket || !priceId) {
    throw new Error("Missing checkout.session.completed metadata for local snapshot.");
  }

  await upsertCheckoutSnapshot({
    userId,
    customerId: typeof session.customer === "string" ? session.customer : null,
    checkoutSessionId: session.id,
    priceId,
    plan,
    bucket,
    status: "checkout_completed",
  });
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  const rawBody = await request.text();
  const stripe = getStripeServerClient();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, getStripeWebhookSecret());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid Stripe webhook signature." },
      { status: 400 }
    );
  }

  if (await wasWebhookProcessed(event.id)) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSnapshotFromStripeSubscription({
          subscription: event.data.object as Stripe.Subscription,
        });
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId =
          typeof invoice.subscription === "string" ? invoice.subscription : null;

        if (subscriptionId) {
          await syncFromSubscriptionId(subscriptionId);
        }
        break;
      }
      default:
        break;
    }

    await markWebhookProcessed(event.id, event.type);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process Stripe webhook." },
      { status: 500 }
    );
  }
}
