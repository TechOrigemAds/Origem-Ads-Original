import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getStripeServerClient,
  getStripeServerEnv,
} from "@/lib/billing/stripe-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type WebhookResult =
  | { status: 200; message: string }
  | { status: 400; error: string }
  | { status: 500; error: string };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Extract string ID from an expandable Stripe object or raw string. */
function extractId(
  val: string | { id: string } | null | undefined,
): string | null {
  if (!val) return null;
  return typeof val === "string" ? val : val.id;
}

/** Extract the price ID from the first item of a subscription. */
function subPriceId(sub: Stripe.Subscription): string | null {
  return sub.items?.data?.[0]?.price?.id ?? null;
}

/**
 * Extract the current period end from a subscription.
 * In Stripe SDK v21, current_period_end was moved from Subscription to
 * SubscriptionItem — use items.data[0].current_period_end.
 */
function subCurrentPeriodEnd(sub: Stripe.Subscription): number | null {
  return sub.items?.data?.[0]?.current_period_end ?? null;
}

/** Convert a Stripe Unix timestamp (seconds) to ISO string, or null. */
function tsToIso(ts: number | null | undefined): string | null {
  if (ts == null) return null;
  return new Date(ts * 1000).toISOString();
}

/**
 * Resolve commercial plan from metadata chain → price ID fallback.
 * Precedence:
 *   1. subscription.metadata.selected_plan
 *   2. checkout session.metadata.selected_plan
 *   3. price ID inference via env vars
 */
function resolvePlan(
  subMeta: Stripe.Metadata | null | undefined,
  sessionMeta: Stripe.Metadata | null | undefined,
  priceId: string | null | undefined,
  env: { stripePriceProtecao: string; stripePriceLucro: string },
): "protecao" | "lucro" | null {
  const s = subMeta?.["selected_plan"];
  if (s === "protecao" || s === "lucro") return s;
  const c = sessionMeta?.["selected_plan"];
  if (c === "protecao" || c === "lucro") return c;
  if (priceId && priceId === env.stripePriceProtecao) return "protecao";
  if (priceId && priceId === env.stripePriceLucro) return "lucro";
  return null;
}

/**
 * Resolve billing bucket from metadata, defaulting to 'br' (Brazil-only launch).
 */
function resolveBucket(
  subMeta: Stripe.Metadata | null | undefined,
  sessionMeta?: Stripe.Metadata | null | undefined,
): string {
  for (const meta of [subMeta, sessionMeta]) {
    const b = meta?.["selected_bucket"];
    if (b === "br" || b === "emerging" || b === "us" || b === "eu") return b;
  }
  return "br";
}

/** active = true only for 'active' or 'trialing'. */
function isActiveSub(status: string): boolean {
  return status === "active" || status === "trialing";
}

/**
 * Insert an audit record into stripe_webhook_events.
 * A duplicate key error (23505) is treated as idempotent — handles the rare
 * race condition where two concurrent invocations both pass the initial
 * idempotency check.
 */
async function insertAudit(
  db: SupabaseClient,
  eventId: string,
  eventType: string,
): Promise<void> {
  const { error } = await db
    .from("stripe_webhook_events")
    .insert({ event_id: eventId, event_type: eventType });
  if (error) {
    if (error.code === "23505") return; // Race condition — already inserted
    throw new Error(`audit_insert_failed: ${error.message}`);
  }
}

// ---------------------------------------------------------------------------
// Supported events
// ---------------------------------------------------------------------------

const SUPPORTED_EVENTS = new Set([
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.trial_will_end",
]);

// ---------------------------------------------------------------------------
// Event handlers
// Each handler receives a validated SupabaseClient — no handler calls
// getSupabaseAdminClient() directly.
// The audit record (stripe_webhook_events) is only inserted AFTER a
// successful subscriptions write.
//
// Plan guard invariant (enforced in every handler that may set active=true):
//   A subscription row MUST NOT be created or updated with active=true
//   unless at least one of the following is true at the moment of the write:
//     (a) a resolved plan is included in the UPSERT payload, OR
//     (b) the existing row already has a non-null plan (preserved by UPSERT
//         update semantics — only provided columns are changed on conflict).
//   Any other situation throws a controlled error so Stripe retries the event
//   and stripe_webhook_events is NOT marked as processed.
// ---------------------------------------------------------------------------

async function handleCheckoutCompleted(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  const session = event.data.object as Stripe.Checkout.Session;

  const tenantId = session.metadata?.["tenant_id"];
  if (!tenantId) throw new Error("no_tenant_id: missing in session metadata");

  const subId = extractId(
    session.subscription as string | Stripe.Subscription | null,
  );
  if (!subId)
    throw new Error("no_subscription_id: checkout session has no subscription");

  // Fetch full subscription for accurate status, trial_end, price_id, metadata
  const stripe = getStripeServerClient();
  const sub = await stripe.subscriptions.retrieve(subId);

  const env = getStripeServerEnv();
  const priceId = subPriceId(sub);
  const plan = resolvePlan(sub.metadata, session.metadata, priceId, env);
  // Plan guard: checkout is the authoritative source — no plan = hard block.
  if (!plan)
    throw new Error(
      "plan_not_resolved: cannot determine plan from metadata or price ID",
    );

  const bucket = resolveBucket(sub.metadata, session.metadata);
  const stripeStatus = sub.status as string;
  const active = isActiveSub(stripeStatus);

  const { error } = await db.from("subscriptions").upsert(
    {
      tenant_id: tenantId,
      stripe_customer_id: extractId(
        session.customer as
          | string
          | Stripe.Customer
          | Stripe.DeletedCustomer
          | null,
      ),
      stripe_subscription_id: subId,
      stripe_price_id: priceId,
      stripe_status: stripeStatus,
      active,
      trial_ends_at: tsToIso(sub.trial_end),
      current_period_end: tsToIso(subCurrentPeriodEnd(sub)),
      checkout_session_id: session.id,
      plan,
      billing_bucket: bucket,
      cancel_at_period_end: sub.cancel_at_period_end,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw new Error(`db_upsert_failed: ${error.message}`);

  await insertAudit(db, event.id, event.type);
}

async function handleInvoicePaid(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  const invoice = event.data.object as Stripe.Invoice;

  // In Stripe SDK v21, invoice.subscription was moved to
  // invoice.parent.subscription_details.subscription
  const subId = extractId(
    invoice.parent?.subscription_details?.subscription,
  );
  if (!subId) throw new Error("no_subscription_id: invoice has no subscription");

  // Fetch subscription to get tenant_id from metadata and current status.
  // invoice.paid is the canonical place to promote plan after a paid upgrade.
  const stripe = getStripeServerClient();
  const sub = await stripe.subscriptions.retrieve(subId);

  const tenantId = sub.metadata?.["tenant_id"];
  if (!tenantId)
    throw new Error("no_tenant_id: missing in subscription metadata");

  const env = getStripeServerEnv();
  const priceId = subPriceId(sub);
  const plan = resolvePlan(sub.metadata, null, priceId, env);
  const bucket = resolveBucket(sub.metadata);
  const stripeStatus = sub.status as string;
  const active = isActiveSub(stripeStatus);

  // Plan guard: SELECT before UPSERT to distinguish INSERT from UPDATE.
  // On UPSERT conflict (UPDATE): columns not in payload are preserved — existing
  // plan is safe even when plan=null here.
  // On UPSERT insert (INSERT): only columns in payload are written — if active=true
  // and plan is absent from payload, the row would have active=true, plan=null.
  // That is never allowed.
  const { data: existingRow } = await db
    .from("subscriptions")
    .select("plan")
    .eq("stripe_subscription_id", subId)
    .maybeSingle();

  type PlanRow = { plan?: string | null };
  const existingPlan = (existingRow as PlanRow | null)?.plan ?? null;

  if (active && !plan && !existingPlan) {
    throw new Error(
      "plan_not_resolved: cannot activate subscription without a resolved plan",
    );
  }

  const upsertPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    stripe_subscription_id: subId,
    stripe_customer_id: extractId(
      invoice.customer as
        | string
        | Stripe.Customer
        | Stripe.DeletedCustomer
        | null,
    ),
    stripe_price_id: priceId,
    stripe_status: stripeStatus,
    active,
    trial_ends_at: tsToIso(sub.trial_end),
    current_period_end: tsToIso(subCurrentPeriodEnd(sub)),
    cancel_at_period_end: sub.cancel_at_period_end,
    billing_bucket: bucket,
    updated_at: new Date().toISOString(),
  };
  // Only set plan in payload when freshly resolved — on conflict update, omitting
  // plan preserves the existing value; on a new row (INSERT), the guard above
  // already ensured we either have a resolved plan or this path is unreachable.
  if (plan) upsertPayload.plan = plan;

  const { error } = await db
    .from("subscriptions")
    .upsert(upsertPayload, { onConflict: "stripe_subscription_id" });
  if (error) throw new Error(`db_upsert_failed: ${error.message}`);

  await insertAudit(db, event.id, event.type);
}

async function handleInvoicePaymentFailed(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  const invoice = event.data.object as Stripe.Invoice;

  // In Stripe SDK v21, invoice.subscription was moved to
  // invoice.parent.subscription_details.subscription
  const subId = extractId(
    invoice.parent?.subscription_details?.subscription,
  );
  if (!subId) throw new Error("no_subscription_id: invoice has no subscription");

  const stripe = getStripeServerClient();
  const sub = await stripe.subscriptions.retrieve(subId);

  const tenantId = sub.metadata?.["tenant_id"];
  if (!tenantId)
    throw new Error("no_tenant_id: missing in subscription metadata");

  const stripeStatus = sub.status as string;
  // Conservative policy: active=false on payment failure, UNLESS still trialing.
  const active = stripeStatus === "trialing";

  // Plan guard — only applies when active=true (trialing case).
  // For active=false: creating an inactive row without a plan is acceptable
  // and does not grant access.
  // For active=true: we must have either an existing plan in the DB or a
  // freshly resolved plan to include in the INSERT payload.
  let planForPayload: "protecao" | "lucro" | null = null;

  if (active) {
    const { data: existingRow } = await db
      .from("subscriptions")
      .select("plan")
      .eq("stripe_subscription_id", subId)
      .maybeSingle();

    type PlanRow = { plan?: string | null };
    const existingPlan = (existingRow as PlanRow | null)?.plan ?? null;

    if (!existingPlan) {
      // No existing row or no plan on it — resolve from subscription metadata.
      const env = getStripeServerEnv();
      const priceId = subPriceId(sub);
      planForPayload = resolvePlan(sub.metadata, null, priceId, env);
      if (!planForPayload) {
        throw new Error(
          "plan_not_resolved: cannot activate trialing subscription without a resolved plan",
        );
      }
    }
    // If existingPlan is set: UPSERT conflict-update will preserve it — no plan in payload needed.
  }

  const upsertPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    stripe_subscription_id: subId,
    stripe_customer_id: extractId(
      invoice.customer as
        | string
        | Stripe.Customer
        | Stripe.DeletedCustomer
        | null,
    ),
    stripe_status: stripeStatus,
    active,
    updated_at: new Date().toISOString(),
  };
  // Include resolved plan only when inserting a new active row (no existing plan).
  if (planForPayload) upsertPayload.plan = planForPayload;

  const { error } = await db.from("subscriptions").upsert(
    upsertPayload,
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw new Error(`db_upsert_failed: ${error.message}`);

  await insertAudit(db, event.id, event.type);
}

async function handleSubscriptionUpdated(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  const sub = event.data.object as Stripe.Subscription;

  const tenantId = sub.metadata?.["tenant_id"];
  if (!tenantId)
    throw new Error("no_tenant_id: missing in subscription metadata");

  const env = getStripeServerEnv();
  const newPriceId = subPriceId(sub);
  const stripeStatus = sub.status as string;
  const active = isActiveSub(stripeStatus);
  const bucket = resolveBucket(sub.metadata);

  // Check existing state before deciding whether to sync plan/price.
  // We only promote a plan/price change here if:
  //   (a) no plan is recorded yet (first-time sync), or
  //   (b) the price hasn't changed (not an upgrade in-flight).
  // Actual plan promotion after a paid upgrade happens in invoice.paid.
  const { data: existing } = await db
    .from("subscriptions")
    .select("plan, stripe_price_id")
    .eq("stripe_subscription_id", sub.id)
    .maybeSingle();

  type ExistingRow = { plan?: string | null; stripe_price_id?: string | null };
  const existingPlan = (existing as ExistingRow | null)?.plan ?? null;
  const existingPriceId =
    (existing as ExistingRow | null)?.stripe_price_id ?? null;
  const canSyncPlanAndPrice = !existingPlan || existingPriceId === newPriceId;

  const upsertPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    stripe_subscription_id: sub.id,
    stripe_customer_id: extractId(
      sub.customer as string | Stripe.Customer | Stripe.DeletedCustomer,
    ),
    stripe_status: stripeStatus,
    active,
    trial_ends_at: tsToIso(sub.trial_end),
    current_period_end: tsToIso(subCurrentPeriodEnd(sub)),
    cancel_at_period_end: sub.cancel_at_period_end,
    billing_bucket: bucket,
    updated_at: new Date().toISOString(),
  };

  if (canSyncPlanAndPrice) {
    const plan = resolvePlan(sub.metadata, null, newPriceId, env);
    if (plan) {
      upsertPayload.plan = plan;
      upsertPayload.stripe_price_id = newPriceId;
    } else if (active && !existingPlan) {
      // canSyncPlanAndPrice=true + !existingPlan means this UPSERT could INSERT
      // a new row. active=true without a plan in payload would create
      // active=true, plan=null. Not allowed.
      throw new Error(
        "plan_not_resolved: cannot activate subscription without a resolved plan",
      );
    }
    // plan=null + existingPlan set (same price): UPSERT conflict-update preserves
    // the existing plan — safe, no throw needed.
  }
  // !canSyncPlanAndPrice: existingPlan is non-null by definition (upgrade pending).
  // UPSERT conflict-update preserves existing plan — safe.

  const { error } = await db
    .from("subscriptions")
    .upsert(upsertPayload, { onConflict: "stripe_subscription_id" });
  if (error) throw new Error(`db_upsert_failed: ${error.message}`);

  await insertAudit(db, event.id, event.type);
}

async function handleSubscriptionDeleted(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  const sub = event.data.object as Stripe.Subscription;
  const tenantId = sub.metadata?.["tenant_id"];

  if (tenantId) {
    // UPSERT: safe even if the row doesn't exist yet — creates it as canceled/inactive.
    const { error } = await db.from("subscriptions").upsert(
      {
        tenant_id: tenantId,
        stripe_subscription_id: sub.id,
        stripe_status: "canceled",
        active: false,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "stripe_subscription_id" },
    );
    if (error) throw new Error(`db_upsert_failed: ${error.message}`);
  } else {
    // No tenant_id in metadata: best-effort UPDATE of existing row only.
    // 0 rows affected is acceptable — subscription was never recorded on our side.
    const { error } = await db
      .from("subscriptions")
      .update({
        stripe_status: "canceled",
        active: false,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      })
      .eq("stripe_subscription_id", sub.id);
    if (error) throw new Error(`db_update_failed: ${error.message}`);
  }

  await insertAudit(db, event.id, event.type);
}

async function handleTrialWillEnd(
  event: Stripe.Event,
  db: SupabaseClient,
): Promise<void> {
  // No access change at this point.
  // Audit record serves as a hook for future WhatsApp/email notification.
  await insertAudit(db, event.id, event.type);
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export async function handleStripeWebhookEvent(
  event: Stripe.Event,
): Promise<WebhookResult> {
  // Validate admin client once and pass it to handlers.
  // Both tables (subscriptions, stripe_webhook_events) require service_role.
  const db = getSupabaseAdminClient();
  if (!db) {
    console.error(
      "[stripe-webhook] Supabase admin client unavailable — check SUPABASE_SERVICE_ROLE_KEY",
    );
    return { status: 500, error: "database_client_unavailable" };
  }

  // Idempotency: reject already-processed events before doing any work.
  const { data: existing, error: checkError } = await db
    .from("stripe_webhook_events")
    .select("event_id")
    .eq("event_id", event.id)
    .maybeSingle();

  if (checkError) {
    console.error(
      "[stripe-webhook] Idempotency check failed:",
      checkError.message,
    );
    return { status: 500, error: "idempotency_check_failed" };
  }
  if (existing) {
    return { status: 200, message: `already_processed:${event.id}` };
  }

  // Unsupported events: register and explicitly accept (not silently drop).
  if (!SUPPORTED_EVENTS.has(event.type)) {
    const { error } = await db
      .from("stripe_webhook_events")
      .insert({ event_id: event.id, event_type: event.type });
    if (!error) return { status: 200, message: `ignored:${event.type}` };
    if (error.code === "23505")
      return { status: 200, message: `already_processed:${event.id}` };
    console.error(
      "[stripe-webhook] Failed to audit unsupported event:",
      error.message,
    );
    return { status: 500, error: `audit_failed:${error.message}` };
  }

  // Dispatch to handler.
  // On any thrown error: no audit record is inserted → Stripe retries.
  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event, db);
        break;
      case "invoice.paid":
        await handleInvoicePaid(event, db);
        break;
      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event, db);
        break;
      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event, db);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event, db);
        break;
      case "customer.subscription.trial_will_end":
        await handleTrialWillEnd(event, db);
        break;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown_error";
    console.error(
      `[stripe-webhook] Processing failed for ${event.type} (${event.id}):`,
      msg,
    );
    return { status: 500, error: msg };
  }

  return { status: 200, message: `processed:${event.type}` };
}
