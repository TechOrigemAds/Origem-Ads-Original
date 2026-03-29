import type { SurfacePlan } from "@/lib/auth-redirect";

export type AuthModeKey = "login" | "signup";
type AuthSurfacePlan = SurfacePlan | "diagnostico" | "protecao" | "lucro";

type AuthModeCopy = {
  tabLabel: string;
  pageHeading: string;
  pageBody: string;
  modalHeading: string;
  modalBody: string;
  helper: string | null;
  footerPrompt: string;
  footerAction: string;
  submitLabel: string;
};

export const authCopy = {
  page: {
    eyebrow: null,
    title: "Crie sua conta",
    subtitle: "Continue em poucos segundos.",
  },

  common: {
    nameLabel: "Nome",
    namePlaceholder: "Seu nome",
    emailLabel: "Email",
    emailPlaceholder: "seu@email.com",
    passwordLabel: "Senha",
    passwordPlaceholder: "Mínimo 8 caracteres",

    showPasswordLabel: "Mostrar",
    hidePasswordLabel: "Ocultar",
    forgotPasswordLabel: "Esqueci minha senha",

    dividerLabel: "ou",

    googleButtons: {
      login: {
        label: "Continuar com Google",
        pendingLabel: "Entrando...",
      },
      signup: {
        label: "Continuar com Google",
        pendingLabel: "Criando conta...",
      },
    },

    processingLabel: "Processando...",

    emptyCredentialsError: "Preencha os campos para continuar.",
    missingNameError: "Preencha seu nome para continuar.",

    legalNoticePrefix: "Aceito os",
    termsLabel: "Termos de Uso",
    legalNoticeConnector: "e a",
    privacyLabel: "Política de Privacidade",

    legalRequiredError:
      "Aceite os Termos de Uso e a Política de Privacidade para continuar.",

    confirmationMessage:
      "Conta criada. Verifique seu email e depois entre.",

    authErrors: {
      missing_oauth_code:
        "Não foi possível concluir a entrada com Google. Tente novamente.",
      oauth_exchange_failed:
        "Não foi possível concluir a entrada com Google. Tente novamente.",
    },

    authNotices: {
      continue_google_signup: "Revise o aceite e continue o cadastro.",
      legal_acceptance_required:
        "Revise o aceite dos Termos de Uso e da Política de Privacidade.",
    },
  },

  modes: {
    login: {
      tabLabel: "Entrar",
      pageHeading: "Entre",
      pageBody: "Volte para sua conta.",
      modalHeading: "Entre",
      modalBody: "Volte para sua conta.",
      helper: null,
      footerPrompt: "Ainda não tem conta?",
      footerAction: "Criar conta",
      submitLabel: "Continuar",
    },

    signup: {
      tabLabel: "Criar conta",
      pageHeading: "Crie sua conta",
      pageBody: "Comece em poucos segundos.",
      modalHeading: "Crie sua conta",
      modalBody: "Comece em poucos segundos.",
      helper: null,
      footerPrompt: "Já tem conta?",
      footerAction: "Entrar",
      submitLabel: "Continuar",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,

  planHint(plan: AuthSurfacePlan | null) {
    switch (plan) {
      case "diagnostico":
        return "Plano Diagnóstico";

      case "protecao":
        return "Plano Proteção";

      case "lucro":
        return "Plano Lucro";

      default:
        return null;
    }
  },
} as const;

export function getAuthErrorMessage(
  error: string | null | undefined
): string | null {
  if (!error) return null;

  return (
    authCopy.common.authErrors[
      error as keyof typeof authCopy.common.authErrors
    ] ?? error
  );
}

export function getAuthNoticeMessage(
  notice: string | null | undefined
): string | null {
  if (!notice) return null;

  return (
    authCopy.common.authNotices[
      notice as keyof typeof authCopy.common.authNotices
    ] ?? notice
  );
}