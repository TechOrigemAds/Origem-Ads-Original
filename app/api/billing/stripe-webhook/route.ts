import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripeServerClient } from "@/lib/billing/stripe-server";
import { handleStripeWebhookEvent } from "@/lib/billing/stripe-webhook-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Read raw body — MUST precede any JSON parsing to preserve HMAC integrity.
  const rawBody = await request.text();

  // 2. Stripe-Signature header.
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json(
      { error: "missing_stripe_signature" },
      { status: 400 },
    );
  }

  // 3. Webhook secret — sourced exclusively from server env, never from the request.
  const webhookSecret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim();
  if (!webhookSecret) {
    console.error(
      "[stripe-webhook] STRIPE_WEBHOOK_SECRET not configured",
    );
    return NextResponse.json(
      { error: "webhook_not_configured" },
      { status: 500 },
    );
  }

  // 4. Signature validation — constructEvent throws on invalid or expired signature.
  const stripe = getStripeServerClient();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "signature_invalid";
    console.error("[stripe-webhook] Signature validation failed:", msg);
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  // 5. Delegate to handler (idempotency, routing, DB writes).
  const result = await handleStripeWebhookEvent(event);

  return NextResponse.json(
    "error" in result ? { error: result.error } : { message: result.message },
    { status: result.status },
  );
}
