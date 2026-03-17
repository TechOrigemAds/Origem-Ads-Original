import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const ACCOUNT_DELETION_CONFIRMATION = "EXCLUIR MINHA CONTA";

export type AccountDeletionMode =
  | "full_workspace_delete"
  | "user_only_delete"
  | "blocked_shared_workspace_owner"
  | "unavailable";

export type AccountDeletionPlan = {
  supported: boolean;
  mode: AccountDeletionMode;
  userId: string;
  tenantId: string | null;
  memberCount: number;
  ownerUserId: string | null;
  willDelete: string[];
  willKeep: string[];
  irreversibleNotice: string;
  supportMessage: string;
  confirmationPhrase: string;
};

type TenantProfileRow = {
  tenant_id?: string | null;
};

type TenantRow = {
  id?: string | null;
  owner_id?: string | null;
};

async function resolveTenantId(admin: ReturnType<typeof getSupabaseAdminClient>, userId: string) {
  if (!admin) {
    return null;
  }

  const { data: profileRow } = await admin
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", userId)
    .maybeSingle<TenantProfileRow>();

  if (profileRow?.tenant_id) {
    return profileRow.tenant_id;
  }

  const { data: memberRow } = await admin
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<TenantProfileRow>();

  if (memberRow?.tenant_id) {
    return memberRow.tenant_id;
  }

  const { data: legacyRow } = await admin
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<TenantProfileRow>();

  return legacyRow?.tenant_id ?? null;
}

export async function buildAccountDeletionPlan(userId: string): Promise<AccountDeletionPlan> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return {
      supported: false,
      mode: "unavailable",
      userId,
      tenantId: null,
      memberCount: 0,
      ownerUserId: null,
      willDelete: ["Sua sessao atual nao pode ser encerrada com exclusao segura agora."],
      willKeep: ["Nenhuma alteracao sera executada enquanto o backend nao estiver pronto."],
      irreversibleNotice: "A exclusao permanece indisponivel neste ambiente.",
      supportMessage: "A exclusao automatica da conta nao esta disponivel no servidor agora.",
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
    };
  }

  const tenantId = await resolveTenantId(admin, userId);

  if (!tenantId) {
    return {
      supported: true,
      mode: "user_only_delete",
      userId,
      tenantId: null,
      memberCount: 0,
      ownerUserId: null,
      willDelete: [
        "Sua conta de acesso.",
        "Seu perfil vinculado ao login.",
        "Sua sessao atual.",
      ],
      willKeep: ["Nao existe workspace vinculado para apagar junto com a conta."],
      irreversibleNotice: "A exclusao da conta e irreversivel.",
      supportMessage: "A exclusao vai remover apenas a sua conta de acesso.",
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
    };
  }

  const [{ data: tenantRow }, { count: memberCount }] = await Promise.all([
    admin
      .from("tenants")
      .select("id, owner_id")
      .eq("id", tenantId)
      .maybeSingle<TenantRow>(),
    admin
      .from("tenant_members")
      .select("user_id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
  ]);

  const ownerUserId = tenantRow?.owner_id ?? null;
  const resolvedMemberCount = memberCount ?? 0;
  const isOwner = ownerUserId === userId;

  if (isOwner && resolvedMemberCount > 1) {
    return {
      supported: false,
      mode: "blocked_shared_workspace_owner",
      userId,
      tenantId,
      memberCount: resolvedMemberCount,
      ownerUserId,
      willDelete: ["Nenhuma exclusao automatica sera executada enquanto este workspace ainda depender da sua titularidade."],
      willKeep: [
        "O workspace e os dados do time permanecem intactos por enquanto.",
        "Sua conta ainda nao sera excluida automaticamente.",
      ],
      irreversibleNotice: "A exclusao fica bloqueada enquanto voce ainda for owner de um workspace com outras pessoas.",
      supportMessage:
        "Transfira a titularidade desse workspace antes de excluir a conta. Sem isso, a exclusao automatica seria insegura.",
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
    };
  }

  if (isOwner) {
    return {
      supported: true,
      mode: "full_workspace_delete",
      userId,
      tenantId,
      memberCount: resolvedMemberCount,
      ownerUserId,
      willDelete: [
        "Sua conta de acesso.",
        "Seu workspace atual.",
        "Links, eventos, conexoes, vendas e demais dados ligados a esse workspace.",
        "Sua sessao atual.",
      ],
      willKeep: ["Nenhum dado desse workspace sera mantido."],
      irreversibleNotice: "A exclusao da conta e do workspace e irreversivel.",
      supportMessage:
        "Como este workspace esta vinculado apenas a voce, a exclusao segura inclui a conta e todo o workspace.",
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
    };
  }

  return {
    supported: true,
    mode: "user_only_delete",
    userId,
    tenantId,
    memberCount: resolvedMemberCount,
    ownerUserId,
    willDelete: [
      "Sua conta de acesso.",
      "Seu perfil vinculado ao login.",
      "Seu acesso ao workspace atual.",
      "Sua sessao atual.",
    ],
    willKeep: [
      "O workspace e os dados compartilhados do time permanecem.",
      "Conexoes e historico do workspace nao serao apagados por esta acao.",
    ],
    irreversibleNotice: "A exclusao da conta e irreversivel.",
    supportMessage:
      "Como voce nao e o owner unico do workspace, a exclusao vai remover apenas a sua conta e o seu acesso.",
    confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
  };
}

export async function executeAccountDeletionPlan(plan: AccountDeletionPlan) {
  if (!plan.supported) {
    throw new Error(plan.supportMessage);
  }

  const admin = getSupabaseAdminClient();

  if (!admin) {
    throw new Error("A exclusao automatica da conta nao esta disponivel no servidor agora.");
  }

  if (plan.mode === "full_workspace_delete" && plan.tenantId) {
    const { error: tenantError } = await admin.from("tenants").delete().eq("id", plan.tenantId);

    if (tenantError) {
      throw new Error("Nao foi possivel excluir o workspace vinculado a esta conta.");
    }
  }

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(plan.userId);

  if (deleteUserError) {
    throw new Error("Nao foi possivel excluir a conta agora.");
  }
}
