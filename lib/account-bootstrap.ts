import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "./supabase-admin";

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

type ProductUserRow = {
  api_key?: string | null;
  plan_tier?: string | null;
};

export type AccountBootstrapResult = {
  userId: string;
  tenantId: string;
  repaired: string[];
};

export type AccountBootstrapInspection = {
  userId: string;
  email: string | null;
  tenantId: string | null;
  hasTenant: boolean;
  hasUsersProfile: boolean;
  hasTenantMember: boolean;
  hasLegacyUserTenant: boolean;
  hasPublicUser: boolean;
  issues: string[];
  isOrphaned: boolean;
};

function buildApiKey() {
  return `${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
}

function readUserMetadata(user: User) {
  const metadata =
    user.user_metadata && typeof user.user_metadata === "object"
      ? (user.user_metadata as Record<string, unknown>)
      : {};

  const fullName = [metadata.full_name, metadata.name].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0
  ) ?? null;

  const avatarUrl = [metadata.avatar_url, metadata.picture].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0
  ) ?? null;

  return {
    fullName,
    avatarUrl,
  };
}

export async function resolveTenantIdForUserAccount(admin: SupabaseClient, userId: string) {
  const { data: profileRow } = await admin
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", userId)
    .maybeSingle<TenantCandidate>();

  if (profileRow?.tenant_id) {
    return profileRow.tenant_id;
  }

  const { data: memberRow } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<TenantCandidate>();

  if (memberRow?.tenant_id) {
    return memberRow.tenant_id;
  }

  const { data: ownerRow } = await admin
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle<TenantCandidate>();

  if (ownerRow?.id) {
    return ownerRow.id;
  }

  const { data: legacyRow } = await admin
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<TenantCandidate>();

  return legacyRow?.tenant_id ?? null;
}

async function inspectAccountState(admin: SupabaseClient, userId: string, email: string | null) {
  const [{ data: profileRow }, { data: memberRow }, { data: ownerRow }, { data: legacyRow }, { data: productUserRow }] =
    await Promise.all([
      admin.from("users_profile").select("tenant_id").eq("user_id", userId).maybeSingle<TenantCandidate>(),
      admin
        .from("tenant_members")
        .select("tenant_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle<TenantCandidate>(),
      admin.from("tenants").select("id").eq("owner_id", userId).limit(1).maybeSingle<TenantCandidate>(),
      admin
        .from("user_tenants")
        .select("tenant_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle<TenantCandidate>(),
      admin.from("users").select("tenant_id").eq("id", userId).maybeSingle<TenantCandidate>(),
    ]);

  const tenantId =
    profileRow?.tenant_id ??
    memberRow?.tenant_id ??
    ownerRow?.id ??
    legacyRow?.tenant_id ??
    productUserRow?.tenant_id ??
    null;

  const issues: string[] = [];

  if (!tenantId) {
    issues.push("missing_tenant");
  }

  if (!profileRow?.tenant_id) {
    issues.push("missing_users_profile");
  }

  if (!memberRow?.tenant_id) {
    issues.push("missing_tenant_members");
  }

  if (!legacyRow?.tenant_id) {
    issues.push("missing_user_tenants");
  }

  if (!productUserRow?.tenant_id) {
    issues.push("missing_public_users");
  }

  return {
    userId,
    email,
    tenantId,
    hasTenant: Boolean(tenantId),
    hasUsersProfile: Boolean(profileRow?.tenant_id),
    hasTenantMember: Boolean(memberRow?.tenant_id),
    hasLegacyUserTenant: Boolean(legacyRow?.tenant_id),
    hasPublicUser: Boolean(productUserRow?.tenant_id),
    issues,
    isOrphaned: issues.length > 0,
  } satisfies AccountBootstrapInspection;
}

export async function inspectUserAccountBootstrap(
  user: Pick<User, "id" | "email">,
  adminOverride?: SupabaseClient,
): Promise<AccountBootstrapInspection> {
  const admin = adminOverride ?? getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  return inspectAccountState(admin, user.id, user.email ?? null);
}

export async function ensureUserAccountBootstrap(
  user: User,
  adminOverride?: SupabaseClient,
): Promise<AccountBootstrapResult> {
  const admin = adminOverride ?? getSupabaseAdminClient();

  if (!admin) {
    throw new Error("Supabase admin client is not configured.");
  }

  const repaired = new Set<string>();
  const { fullName, avatarUrl } = readUserMetadata(user);
  const { data: createdTenantId, error: createTenantError } = await admin.rpc(
    "create_tenant_for_user",
    {
      p_user_id: user.id,
      p_email: user.email ?? null,
    }
  );

  if (createTenantError) {
    throw new Error(createTenantError.message);
  }

  let tenantId = typeof createdTenantId === "string" ? createdTenantId : null;

  if (!tenantId) {
    tenantId = await resolveTenantIdForUserAccount(admin, user.id);
  }

  if (!tenantId) {
    throw new Error("Unable to resolve tenant for authenticated user.");
  }

  repaired.add("tenant");

  const now = new Date().toISOString();

  const { error: profileError } = await admin.from("users_profile").upsert(
    {
      user_id: user.id,
      tenant_id: tenantId,
      email: user.email ?? null,
      full_name: fullName,
      avatar_url: avatarUrl,
      updated_at: now,
    },
    { onConflict: "user_id" }
  );

  if (profileError) {
    throw new Error(profileError.message);
  }

  repaired.add("users_profile");

  const { data: existingProductUser, error: productUserReadError } = await admin
    .from("users")
    .select("api_key, plan_tier")
    .eq("id", user.id)
    .maybeSingle<ProductUserRow>();

  if (productUserReadError) {
    throw new Error(productUserReadError.message);
  }

  const { error: productUserError } = await admin.from("users").upsert(
    {
      id: user.id,
      tenant_id: tenantId,
      api_key: existingProductUser?.api_key ?? buildApiKey(),
      plan_tier:
        existingProductUser?.plan_tier && existingProductUser.plan_tier.trim().length > 0
          ? existingProductUser.plan_tier
          : "free",
      updated_at: now,
    },
    { onConflict: "id" }
  );

  if (productUserError) {
    throw new Error(productUserError.message);
  }

  repaired.add("public.users");

  return {
    userId: user.id,
    tenantId,
    repaired: [...repaired],
  };
}

const accountBootstrap = {
  inspectUserAccountBootstrap,
  ensureUserAccountBootstrap,
};

export default accountBootstrap;
