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
    googleButtonLabel: "Continuar com Google",
    googleButtonPendingLabel: "Conectando com Google...",
    processingLabel: "Processando...",
    emptyCredentialsError: "Preencha email e senha para continuar.",
    confirmationMessage: "Conta criada. Verifique seu email e depois entre para continuar sua ativacao.",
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
  planHint(planLabel: string) {
    return `Plano selecionado: ${planLabel}. Voce pode continuar a ativacao agora e revisar o plano depois.`;
  },
} as const;
