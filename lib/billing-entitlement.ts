import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import type { CommercialBucket } from "@/lib/billingConfig";
import type { PaidSurfacePlan } from "@/lib/auth-redirect";
import { resolveTenantIdForUserAccount } from "@/lib/account-bootstrap";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { resolvePlanAndBucketFromStripePriceId } from "@/lib/stripe";

type SubscriptionSnapshotRow = {
  id: string;
  tenant_id: string;
  user_id: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  stripe_status: string;
  active: boolean;
  trial_ends_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  checkout_session_id: string | null;
  plan: string | null;
  billing_bucket: string | null;
  updated_at: string;
};

export type SubscriptionSnapshot = {
  id: string;
  tenantId: string;
  userId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
  priceId: string | null;
  plan: PaidSurfacePlan | null;
  status: string;
  active: boolean;
  trialEnd: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  checkoutSessionId: string | null;
  bucket: CommercialBucket | null;
  updatedAt: string;
};

export type BillingEntitlement = {
  hasActiveSubscription: boolean;
  activePlan: PaidSurfacePlan | null;
  canAccessProtecao: boolean;
  canAccessLucro: boolean;
};

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["trialing", "active"]);

function normalizePaidPlan(value: string | null | undefined): PaidSurfacePlan | null {
  return value === "protecao" || value === "lucro" ? value : null;
}

function normalizeBucket(value: string | null | undefined): CommercialBucket | null {
  return value === "br" || value === "emerging" || value === "us" || value === "eu"
    ? value
    : null;
}

function toIsoDate(value: number | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return new Date(value * 1000).toISOString();
}

function isActiveStripeStatus(status: string | null | undefined): boolean {
  return ACTIVE_SUBSCRIPTION_STATUSES.has((status ?? "").toLowerCase());
}

function mapRowToSnapshot(row: SubscriptionSnapshotRow): SubscriptionSnapshot {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    customerId: row.stripe_customer_id,
    subscriptionId: row.stripe_subscription_id,
    priceId: row.stripe_price_id,
    plan: normalizePaidPlan(row.plan),
    status: row.stripe_status,
    active: row.active,
    trialEnd: row.trial_ends_at,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    checkoutSessionId: row.checkout_session_id,
    bucket: normalizeBucket(row.billing_bucket),
    updatedAt: row.updated_at,
  };
}

async function resolveTenantIdForSnapshot(params: {
  admin: SupabaseClient;
  userId: string | null;
  fallbackSubscriptionId?: string | null;
  fallbackCheckoutSessionId?: string | null;
}): Promise<string | null> {
  if (params.userId) {
    const tenantId = await resolveTenantIdForUserAccount(params.admin, params.userId);

    if (tenantId) {
      return tenantId;
    }
  }

  if (params.fallbackSubscriptionId) {
    const { data } = await params.admin
      .from("subscriptions")
      .select("tenant_id")
      .eq("stripe_subscription_id", params.fallbackSubscriptionId)
      .maybeSingle<{ tenant_id: string | null }>();

    if (data?.tenant_id) {
      return data.tenant_id;
    }
  }

  if (params.fallbackCheckoutSessionId) {
    const { data } = await params.admin
      .from("subscriptions")
      .select("tenant_id")
      .eq("checkout_session_id", params.fallbackCheckoutSessionId)
      .maybeSingle<{ tenant_id: string | null }>();

    if (data?.tenant_id) {
      return data.tenant_id;
    }
  }

  return null;
}

async function findExistingSnapshot(params: {
  admin: SupabaseClient;
  userId?: string | null;
  subscriptionId?: string | null;
  checkoutSessionId?: string | null;
  customerId?: string | null;
}) {
  const { admin, subscriptionId, checkoutSessionId, userId, customerId } = params;

  if (subscriptionId) {
    const { data } = await admin
      .from("subscriptions")
      .select("*")
      .eq("stripe_subscription_id", subscriptionId)
      .maybeSingle<SubscriptionSnapshotRow>();

    if (data) {
      return data;
    }
  }

  if (checkoutSessionId) {
    const { data } = await admin
      .from("subscriptions")
      .select("*")
      .eq("checkout_session_id", checkoutSessionId)
      .maybeSingle<SubscriptionSnapshotRow>();

    if (data) {
      return data;
    }
  }

  if (userId) {
    const { data } = await admin
      .from("subscriptions")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle<SubscriptionSnapshotRow>();

    if (data) {
      return data;
    }
  }

  if (customerId) {
    const { data } = await admin
      .from("subscriptions")
      .select("*")
      .eq("stripe_customer_id", customerId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle<SubscriptionSnapshotRow>();

    if (data) {
      return data;
    }
  }

  return null;
}

export async function getLatestSubscriptionSnapshotForUser(
  userId: string,
  adminOverride?: SupabaseClient
): Promise<SubscriptionSnapshot | null> {
  const admin = adminOverride ?? getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data } = await admin
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .order("active", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<SubscriptionSnapshotRow>();

  return data ? mapRowToSnapshot(data) : null;
}

export function getBillingEntitlement(snapshot: SubscriptionSnapshot | null): BillingEntitlement {
  const activePlan =
    snapshot && snapshot.active && isActiveStripeStatus(snapshot.status) ? snapshot.plan : null;

  return {
    hasActiveSubscription: Boolean(activePlan),
    activePlan,
    canAccessProtecao: activePlan === "protecao" || activePlan === "lucro",
    canAccessLucro: activePlan === "lucro",
  };
}

export async function upsertCheckoutSnapshot(params: {
  userId: string;
  customerId?: string | null;
  checkoutSessionId: string;
  subscriptionId?: string | null;
  priceId: string;
  plan: PaidSurfacePlan;
  bucket: CommercialBucket;
  status: string;
  trialEnd?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  adminOverride?: SupabaseClient;
}): Promise<SubscriptionSnapshot> {
  const admin = params.adminOverride ?? getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const tenantId = await resolveTenantIdForSnapshot({
    admin,
    userId: params.userId,
    fallbackSubscriptionId: params.subscriptionId,
    fallbackCheckoutSessionId: params.checkoutSessionId,
  });

  if (!tenantId) {
    throw new Error("Unable to resolve tenant for billing snapshot.");
  }

  const existing = await findExistingSnapshot({
    admin,
    userId: params.userId,
    subscriptionId: params.subscriptionId,
    checkoutSessionId: params.checkoutSessionId,
    customerId: params.customerId,
  });

  const payload = {
    tenant_id: tenantId,
    user_id: params.userId,
    stripe_customer_id: params.customerId ?? existing?.stripe_customer_id ?? null,
    stripe_subscription_id: params.subscriptionId ?? existing?.stripe_subscription_id ?? null,
    stripe_price_id: params.priceId,
    stripe_status: params.status,
    active: isActiveStripeStatus(params.status),
    trial_ends_at: params.trialEnd ?? existing?.trial_ends_at ?? null,
    current_period_end: params.currentPeriodEnd ?? existing?.current_period_end ?? null,
    cancel_at_period_end: params.cancelAtPeriodEnd ?? existing?.cancel_at_period_end ?? false,
    checkout_session_id: params.checkoutSessionId,
    plan: params.plan,
    billing_bucket: params.bucket,
  };

  const query = existing
    ? admin.from("subscriptions").update(payload).eq("id", existing.id).select("*").single<SubscriptionSnapshotRow>()
    : admin.from("subscriptions").insert(payload).select("*").single<SubscriptionSnapshotRow>();

  const { data, error } = await query;

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to persist billing snapshot.");
  }

  return mapRowToSnapshot(data);
}

export async function syncSnapshotFromStripeSubscription(params: {
  subscription: Stripe.Subscription;
  checkoutSessionId?: string | null;
  fallbackUserId?: string | null;
  fallbackBucket?: CommercialBucket | null;
  fallbackPlan?: PaidSurfacePlan | null;
  adminOverride?: SupabaseClient;
}): Promise<SubscriptionSnapshot> {
  const admin = params.adminOverride ?? getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const priceId = params.subscription.items.data[0]?.price.id ?? null;
  const resolvedFromPriceId = priceId ? resolvePlanAndBucketFromStripePriceId(priceId) : null;
  const metadataPlan = normalizePaidPlan(params.subscription.metadata.plan);
  const metadataBucket = normalizeBucket(params.subscription.metadata.bucket);
  const userId =
    params.subscription.metadata.user_id?.trim() ||
    params.fallbackUserId ||
    null;
  const plan = metadataPlan ?? resolvedFromPriceId?.plan ?? params.fallbackPlan ?? null;
  const bucket = metadataBucket ?? resolvedFromPriceId?.bucket ?? params.fallbackBucket ?? null;

  if (!userId || !plan || !bucket || !priceId) {
    throw new Error("Missing Stripe subscription metadata for local snapshot.");
  }

  return upsertCheckoutSnapshot({
    adminOverride: admin,
    userId,
    customerId:
      typeof params.subscription.customer === "string" ? params.subscription.customer : null,
    checkoutSessionId:
      params.checkoutSessionId ??
      params.subscription.metadata.checkout_session_id ??
      params.subscription.latest_invoice?.toString() ??
      params.subscription.id,
    subscriptionId: params.subscription.id,
    priceId,
    plan,
    bucket,
    status: params.subscription.status,
    trialEnd: toIsoDate(params.subscription.trial_end),
    currentPeriodEnd: toIsoDate(params.subscription.items.data[0]?.current_period_end ?? null),
    cancelAtPeriodEnd: params.subscription.cancel_at_period_end,
  });
}
