import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getPlanDefinition,
  type PlanCode,
} from "@/lib/plans/planCapabilities";
import { resolveCommercialPlan } from "@/lib/plans/commercialPlanResolution";

export const runtime = "nodejs";

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

type GenericRecord = Record<string, unknown>;

type UserLike = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

type NavAccountResponse = {
  email: string;
  displayName: string | null;
  planCode: PlanCode;
  planLabel: string;
  hasActiveAccess: boolean;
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

function asRecord(value: unknown): GenericRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as GenericRecord;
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
): Promise<{ planCode: PlanCode; planLabel: string; hasActiveAccess: boolean }> {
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

  const rawSubscriptions = subscriptionsResult.data as unknown;
  const subscriptionRows = Array.isArray(rawSubscriptions)
    ? rawSubscriptions
        .map((row) => asRecord(row))
        .filter((row): row is GenericRecord => row !== null)
    : [];
  const tenantPlanCode =
    readString(asRecord(tenantResult.data)?.plan_code) ?? null;
  const tenantCapabilitiesPlanCode =
    readString(asRecord(tenantCapabilitiesResult.data)?.plan_code) ?? null;

  const resolved = resolveCommercialPlan({
    subscriptionRows,
    tenantPlanCode,
    tenantCapabilitiesPlanCode,
  });

  return {
    planCode: resolved.planCode,
    planLabel: getPlanDefinition(resolved.planCode).label,
    hasActiveAccess: resolved.source === "subscriptions",
  };
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const typedUser = user as UserLike;
  const email = readString(typedUser.email);

  if (!email) {
    return NextResponse.json({ error: "Email not available" }, { status: 400 });
  }

  const displayName = readDisplayName(typedUser);
  const tenantId = await resolveTenantIdForUser(supabase, typedUser.id);

  if (!tenantId) {
    const fallbackPlanCode: PlanCode = "protecao";
    const payload: NavAccountResponse = {
      email,
      displayName,
      planCode: fallbackPlanCode,
      planLabel: getPlanDefinition(fallbackPlanCode).label,
      hasActiveAccess: false,
    };

    return NextResponse.json(payload);
  }

  const { planCode, planLabel, hasActiveAccess } = await resolvePlanForTenant(
    supabase,
    tenantId
  );
  const payload: NavAccountResponse = {
    email,
    displayName,
    planCode,
    planLabel,
    hasActiveAccess,
  };

  return NextResponse.json(payload);
}
