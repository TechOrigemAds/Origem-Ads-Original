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
    title: "Veja de forma simples o que realmente traz clientes no WhatsApp.",
    subtitle: "Crie sua conta ou entre para abrir sua primeira leitura.",
  },
  common: {
    nameLabel: "Nome",
    namePlaceholder: "Seu nome",
    emailLabel: "E-mail",
    emailPlaceholder: "seu@email.com",
    passwordLabel: "Senha",
    passwordPlaceholder: "Mínimo 8 caracteres",
    dividerLabel: "ou continue com e-mail e senha",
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
      "Para criar sua conta com Google, aceite os Termos de Uso e a Política de Privacidade.",
    processingLabel: "Processando...",
    emptyCredentialsError: "Preencha e-mail e senha para continuar.",
    missingNameError: "Preencha seu nome para continuar.",
    legalNoticePrefix: "Ao criar sua conta, você aceita os",
    termsLabel: "Termos de Uso",
    legalNoticeConnector: "e a",
    privacyLabel: "Política de Privacidade",
    legalRequiredError: "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
    confirmationMessage:
      "Conta criada. Verifique seu e-mail e depois entre para abrir sua primeira leitura.",
    authErrors: {
      missing_oauth_code: "Não foi possível concluir a entrada com Google. Tente novamente.",
      oauth_exchange_failed: "Não foi possível concluir a entrada com Google. Tente novamente.",
    },
    authNotices: {
      continue_google_signup:
        "Sua conta ainda não foi criada. Revise o aceite e continue o cadastro.",
      legal_acceptance_required:
        "Revise o aceite dos Termos de Uso e da Política de Privacidade para continuar.",
    },
  },
  modes: {
    login: {
      tabLabel: "Entrar",
      pageHeading: "Entre para continuar",
      pageBody: "Volte para sua leitura e veja o que pede atenção agora.",
      modalHeading: "Entre para continuar",
      modalBody: "Volte para sua leitura e veja o que pede atenção agora.",
      helper: null,
      footerPrompt: "Ainda não tem conta?",
      footerAction: "Criar conta",
      submitLabel: "Continuar",
    },
    signup: {
      tabLabel: "Criar conta",
      pageHeading: "Crie sua conta",
      pageBody: "Abra sua primeira leitura e descubra o que merece seu dinheiro.",
      modalHeading: "Crie sua conta",
      modalBody: "Abra sua primeira leitura e descubra o que merece seu dinheiro.",
      helper: "Fluxo simples: crie sua conta, conecte o básico e abra sua primeira leitura.",
      footerPrompt: "Já tem conta?",
      footerAction: "Entrar",
      submitLabel: "Continuar",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,
  planHint(plan: SurfacePlan) {
    switch (plan) {
      case "diagnostico":
        return "Plano escolhido: Grátis. Continue para abrir sua primeira leitura.";
      case "protecao":
        return "Plano escolhido: Proteção. Continue para ver cedo onde pode haver desperdício.";
      case "lucro":
        return "Plano escolhido: Lucro. Continue para acompanhar suas campanhas com mais contexto.";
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
