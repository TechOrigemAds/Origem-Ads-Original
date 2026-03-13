import type { SurfacePlan } from "@/lib/auth-redirect";

export type AuthModeKey = "login" | "signup";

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
    eyebrow: "Entrar ou criar conta",
    title: "Entre e veja o que fazer agora com seus anuncios.",
    subtitle: "Entre para abrir o dashboard ou crie sua conta para seguir pela ativacao guiada.",
  },
  common: {
    emailLabel: "Email",
    emailPlaceholder: "seu@email.com",
    passwordLabel: "Senha",
    passwordPlaceholder: "Minimo 8 caracteres",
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
    googleSignupHint: "Para criar sua conta, aceite os Termos de Uso e a Politica de Privacidade.",
    processingLabel: "Processando...",
    emptyCredentialsError: "Preencha email e senha para continuar.",
    legalNoticePrefix: "Ao criar sua conta, voce aceita os",
    termsLabel: "Termos de Uso",
    legalNoticeConnector: "e a",
    privacyLabel: "Politica de Privacidade",
    legalRequiredError: "Aceite os Termos de Uso e a Politica de Privacidade para continuar.",
    confirmationMessage: "Conta criada. Verifique seu email e depois entre para continuar sua ativacao.",
    authErrors: {
      missing_oauth_code: "Nao foi possivel concluir a entrada com Google. Tente novamente.",
      oauth_exchange_failed: "Nao foi possivel concluir a entrada com Google. Tente novamente.",
    },
    authNotices: {
      continue_google_signup:
        "Sua conta ainda nao estava criada. Revise o aceite e continue o cadastro.",
      legal_acceptance_required:
        "Revise o aceite dos Termos de Uso e da Politica de Privacidade para continuar o cadastro.",
    },
  },
  modes: {
    login: {
      tabLabel: "Entrar",
      pageHeading: "Bem-vindo de volta",
      pageBody: "Entre para abrir o dashboard e acompanhar o que fazer agora.",
      modalHeading: "Entrar na sua conta",
      modalBody: "Entre para abrir o dashboard e continuar de onde parou.",
      helper: null,
      footerPrompt: "Nao tem conta?",
      footerAction: "Criar conta",
      submitLabel: "Entrar",
    },
    signup: {
      tabLabel: "Criar conta",
      pageHeading: "Comece sem complicar",
      pageBody: "Crie sua conta e siga para a ativacao guiada.",
      modalHeading: "Criar conta",
      modalBody: "Crie sua conta e siga para a ativacao guiada.",
      helper: "Fluxo simples: crie sua conta e siga para a ativacao.",
      footerPrompt: "Ja tem conta?",
      footerAction: "Entrar",
      submitLabel: "Criar conta gratis",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,
  planHint(plan: SurfacePlan) {
    switch (plan) {
      case "diagnostico":
        return "Plano selecionado: Diagnóstico. Continue para abrir sua leitura inicial grátis.";
      case "protecao":
        return "Plano selecionado: Proteção. Continue para parar prejuízo cedo com alertas claros.";
      case "lucro":
        return "Plano selecionado: Lucro. Continue para investir melhor com mais contexto.";
      default:
        return null;
    }
  },
} as const;

export function getAuthErrorMessage(error: string | null | undefined): string | null {
  if (!error) {
    return null;
  }

  return authCopy.common.authErrors[error as keyof typeof authCopy.common.authErrors] ?? error;
}

export function getAuthNoticeMessage(notice: string | null | undefined): string | null {
  if (!notice) {
    return null;
  }

  return authCopy.common.authNotices[notice as keyof typeof authCopy.common.authNotices] ?? notice;
}
