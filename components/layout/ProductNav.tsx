import {
  getPlanDefinition,
  type PlanCode,
} from "@/lib/plans/planCapabilities";
import { resolveCommercialPlan } from "@/lib/plans/commercialPlanResolution";
import { createClient } from "@/lib/supabase/server";
import ProductNavClient from "@/components/layout/ProductNavClient";

type ProductNavProps = {
  mode?: "default" | "activation";
};

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

type GenericRecord = Record<string, unknown>;

type NavAccountContext = {
  email: string;
  displayName: string | null;
  planCode: PlanCode;
  planLabel: string;
};

type UserLike = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function readString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readDisplayName(user: UserLike): string | null {
  const metadata = user.user_metadata ?? {};

  const direct =
    readString(metadata.full_name) ??
    readString(metadata.name) ??
    readString(metadata.display_name);

  if (direct) {
    return direct;
  }

  const firstName = readString(metadata.first_name);
  const lastName = readString(metadata.last_name);

  if (firstName && lastName) {
    return `${firstName} ${lastName}`;
  }

  return firstName ?? lastName ?? null;
}

async function resolveTenantIdForUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<string | null> {
  const profileQuery = supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const ownerQuery = supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();

  const memberQuery = supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const legacyQuery = supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const [profileResult, ownerResult, memberResult, legacyResult] =
    await Promise.all([profileQuery, ownerQuery, memberQuery, legacyQuery]);

  const profileTenantId =
    (profileResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (profileTenantId) {
    return profileTenantId;
  }

  const ownerTenantId = (ownerResult.data as TenantCandidate | null)?.id ?? null;
  if (ownerTenantId) {
    return ownerTenantId;
  }

  const memberTenantId =
    (memberResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (memberTenantId) {
    return memberTenantId;
  }

  const legacyTenantId =
    (legacyResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (legacyTenantId) {
    return legacyTenantId;
  }

  return null;
}

async function resolvePlanForTenant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string
): Promise<{ planCode: PlanCode; planLabel: string }> {
  const subscriptionsQuery = supabase
    .from("subscriptions")
    .select(
      [
        "active",
        "status",
        "plan_code",
        "plan",
        "subscription_plan",
        "current_plan",
        "metadata",
        "price_id",
        "stripe_price_id",
        "stripe_subscription_id",
        "checkout_session_id",
        "created_at",
        "updated_at",
      ].join(",")
    )
    .eq("tenant_id", tenantId)
    .limit(10);

  const tenantQuery = supabase
    .from("tenants")
    .select("plan_code")
    .eq("id", tenantId)
    .limit(1)
    .maybeSingle();

  const tenantCapabilitiesQuery = supabase
    .from("tenant_capabilities")
    .select("plan_code")
    .eq("tenant_id", tenantId)
    .limit(1)
    .maybeSingle();

  const [subscriptionsResult, tenantResult, tenantCapabilitiesResult] =
    await Promise.all([
      subscriptionsQuery,
      tenantQuery,
      tenantCapabilitiesQuery,
    ]);

  const subscriptionRows = ((subscriptionsResult.data ?? []) as GenericRecord[]) ?? [];
  const tenantPlanCode =
    readString((tenantResult.data as GenericRecord | null)?.plan_code) ?? null;
  const tenantCapabilitiesPlanCode =
    readString(
      (tenantCapabilitiesResult.data as GenericRecord | null)?.plan_code
    ) ?? null;

  const resolved = resolveCommercialPlan({
    subscriptionRows,
    tenantPlanCode,
    tenantCapabilitiesPlanCode,
  });

  return {
    planCode: resolved.planCode,
    planLabel: getPlanDefinition(resolved.planCode).label,
  };
}

async function loadNavAccountContext(): Promise<NavAccountContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.id) {
    return null;
  }

  const typedUser = user as UserLike;
  const email = readString(typedUser.email);

  if (!email) {
    return null;
  }

  const tenantId = await resolveTenantIdForUser(supabase, typedUser.id);
  const displayName = readDisplayName(typedUser);

  if (!tenantId) {
    const fallbackPlanCode: PlanCode = "protecao";

    return {
      email,
      displayName,
      planCode: fallbackPlanCode,
      planLabel: getPlanDefinition(fallbackPlanCode).label,
    };
  }

  const { planCode, planLabel } = await resolvePlanForTenant(supabase, tenantId);

  return {
    email,
    displayName,
    planCode,
    planLabel,
  };
}

export default async function ProductNav({
  mode = "default",
}: ProductNavProps) {
  const account = await loadNavAccountContext();

  return <ProductNavClient mode={mode} account={account} />;
}