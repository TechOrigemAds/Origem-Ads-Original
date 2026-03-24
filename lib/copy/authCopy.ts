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
    eyebrow: "Crie sua conta",
    title: "Veja sua primeira análise.",
    subtitle: "Entenda o que pausar, ajustar ou escalar.",
  },

  common: {
    nameLabel: "Nome",
    namePlaceholder: "Seu nome",
    emailLabel: "Email",
    emailPlaceholder: "seu@email.com",
    passwordLabel: "Senha",
    passwordPlaceholder: "Mínimo 8 caracteres",

    dividerLabel: "ou use email e senha",

    googleButtons: {
      login: {
        label: "Entrar com Google",
        pendingLabel: "Entrando com Google...",
      },
      signup: {
        label: "Criar conta com Google",
        pendingLabel: "Criando conta com Google...",
      },
    },

    googleSignupHint:
      "Para criar sua conta, aceite os Termos de Uso e a Política de Privacidade.",

    processingLabel: "Processando...",

    emptyCredentialsError: "Preencha os campos para continuar.",
    missingNameError: "Preencha seu nome para continuar.",

    legalNoticePrefix: "Ao criar sua conta, você aceita os",
    termsLabel: "Termos de Uso",
    legalNoticeConnector: "e a",
    privacyLabel: "Política de Privacidade",

    legalRequiredError:
      "Aceite os Termos de Uso e a Política de Privacidade para continuar.",

    confirmationMessage:
      "Conta criada. Verifique seu email e depois entre para ver sua análise.",

    authErrors: {
      missing_oauth_code:
        "Não foi possível concluir a entrada com Google. Tente novamente.",
      oauth_exchange_failed:
        "Não foi possível concluir a entrada com Google. Tente novamente.",
    },

    authNotices: {
      continue_google_signup:
        "Sua conta ainda não estava criada. Revise o aceite e continue o cadastro.",
      legal_acceptance_required:
        "Revise o aceite dos Termos de Uso e da Política de Privacidade para continuar o cadastro.",
    },
  },

  modes: {
    login: {
      tabLabel: "Entrar",
      pageHeading: "Entre para continuar",
      pageBody: "Volte para sua análise.",
      modalHeading: "Entre para continuar",
      modalBody: "Volte para sua análise.",
      helper: null,
      footerPrompt: "Ainda não tem conta?",
      footerAction: "Criar conta",
      submitLabel: "Continuar",
    },

    signup: {
      tabLabel: "Criar conta",
      pageHeading: "Crie sua conta",
      pageBody: "Veja sua primeira análise.",
      modalHeading: "Crie sua conta",
      modalBody: "Veja sua primeira análise.",
      helper: null,
      footerPrompt: "Já tem conta?",
      footerAction: "Entrar",
      submitLabel: "Continuar",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,

  planHint(plan: AuthSurfacePlan | null) {
    switch (plan) {
      case "diagnostico":
        return "Continue para ver sua primeira análise.";

      case "protecao":
        return "7 dias para testar com seus dados. Cartão necessário. Cancele antes do 7º dia e não há cobrança.";

      case "lucro":
        return "Mais sinais para decidir onde aumentar investimento com segurança.";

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