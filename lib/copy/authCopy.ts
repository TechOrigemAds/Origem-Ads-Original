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
    title: "Veja o que merece seu dinheiro.",
    subtitle:
      "Entenda onde investir mais, onde parar e o que ajustar para ter mais lucro com suas campanhas.",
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
    googleSignupHint: "Para criar sua conta, aceite os Termos de Uso e a Política de Privacidade.",
    processingLabel: "Processando...",
    emptyCredentialsError: "Preencha os campos para continuar.",
    missingNameError: "Preencha seu nome para continuar.",
    legalNoticePrefix: "Ao criar sua conta, você aceita os",
    termsLabel: "Termos de Uso",
    legalNoticeConnector: "e a",
    privacyLabel: "Política de Privacidade",
    legalRequiredError: "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
    confirmationMessage:
      "Conta criada. Verifique seu email e depois entre para abrir sua primeira leitura.",
    authErrors: {
      missing_oauth_code: "Não foi possível concluir a entrada com Google. Tente novamente.",
      oauth_exchange_failed: "Não foi possível concluir a entrada com Google. Tente novamente.",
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
      pageBody: "Volte para sua leitura e veja o que merece atenção agora.",
      modalHeading: "Entre para continuar",
      modalBody: "Volte para sua leitura e veja o que merece atenção agora.",
      helper: null,
      footerPrompt: "Ainda não tem conta?",
      footerAction: "Criar conta",
      submitLabel: "Continuar",
    },
    signup: {
      tabLabel: "Criar conta",
      pageHeading: "Crie sua conta",
      pageBody: "Veja sua primeira leitura e descubra o que merece seu dinheiro.",
      modalHeading: "Crie sua conta",
      modalBody: "Veja sua primeira leitura e descubra o que merece seu dinheiro.",
      helper: "Fluxo simples: crie sua conta, conecte o básico e veja o primeiro sinal.",
      footerPrompt: "Já tem conta?",
      footerAction: "Entrar",
      submitLabel: "Continuar",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,
  planHint(plan: SurfacePlan) {
    switch (plan) {
      case "diagnostico":
        return "Plano selecionado: Diagnóstico. Continue para ver sua primeira leitura grátis.";
      case "protecao":
        return "Plano selecionado: Proteção. Continue para ver cedo onde sua verba pode estar sendo mal usada.";
      case "lucro":
        return "Plano selecionado: Lucro. Continue para acompanhar sua conta com mais contexto.";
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