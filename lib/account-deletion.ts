import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const ACCOUNT_DELETION_CONFIRMATION = "EXCLUIR MINHA CONTA";

export type AccountDeletionMode =
  | "account_delete"
  | "unavailable";

export type AccountDeletionPlan = {
  supported: boolean;
  mode: AccountDeletionMode;
  userId: string;
  tenantId: string | null;
  willDelete: string[];
  willKeep: string[];
  irreversibleNotice: string;
  supportMessage: string;
  confirmationPhrase: string;
};

type TenantProfileRow = {
  tenant_id?: string | null;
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
      mode: "account_delete",
      userId,
      tenantId: null,
      willDelete: [
        "Sua conta de acesso.",
        "Seu perfil vinculado ao login.",
        "Sua sessao atual.",
      ],
      willKeep: [
        "Recursos externos fora do banco local, se existirem, podem exigir encerramento operacional separado.",
      ],
      irreversibleNotice: "A exclusao da conta e irreversivel.",
      supportMessage: "A exclusao vai remover a sua conta e limpar o que estiver vinculado localmente a ela.",
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION,
    };
  }

  return {
    supported: true,
    mode: "account_delete",
    userId,
    tenantId,
    willDelete: [
      "Sua conta de acesso.",
      "Seu perfil, vinculos e sessao atuais.",
      "Os dados locais da sua conta, incluindo assinatura local, links, eventos, conexoes, sinais e historico vinculados a ela.",
      "O tenant tecnico vinculado a essa conta.",
    ],
    willKeep: [
      "Recursos externos fora do banco local, se existirem, podem exigir encerramento operacional separado.",
    ],
    irreversibleNotice: "A exclusao da conta e irreversivel.",
    supportMessage:
      "A exclusao vai remover a conta inteira no banco local e encerrar sua sessao.",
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

  if (plan.tenantId) {
    const { error: tenantError } = await admin.from("tenants").delete().eq("id", plan.tenantId);

    if (tenantError) {
      throw new Error("Nao foi possivel excluir os dados locais vinculados a esta conta.");
    }
  }

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(plan.userId);

  if (deleteUserError) {
    throw new Error("Nao foi possivel excluir a conta agora.");
  }
}
