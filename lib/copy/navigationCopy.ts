import { sharedCopy } from "@/lib/copy/sharedCopy";

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: sharedCopy.brand.subtitle,
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    integrations: sharedCopy.navigation.integrations,
    activation: sharedCopy.navigation.activation,
    radar: sharedCopy.navigation.radar,
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
  },
  helpQuickLinks: {
    dashboard: {
      label: "Abrir dashboard",
      description: "Volte para a leitura principal e veja o que fazer agora com mais clareza.",
    },
    integrations: {
      label: "Abrir integracoes",
      description: "Conecte Meta ou Google Ads quando precisar alimentar o dashboard.",
    },
    metaFallback: {
      label: "Revisar integracoes Meta",
      description: "Use esta tela de apoio quando precisar conferir contas conectadas ou reconectar a Meta.",
    },
    activation: {
      label: "Continuar ativacao",
      description: "Passe por pixel, webhook e leitura inicial sem perder o contexto do fluxo.",
    },
    onboarding: {
      label: "Voltar ao onboarding",
      description: "Retome a jornada guiada para chegar ao dashboard com o proximo passo claro.",
    },
    plans: {
      label: "Ver planos",
      description: "Veja qual plano faz mais sentido para seu momento sem sair do fluxo principal.",
    },
  },
  helpTopics: [
    {
      title: "Onde comecar",
      description: "Conta nova comeca no onboarding. Depois disso, use integracoes e ativacao para preparar o dashboard.",
    },
    {
      title: "Como voltar ao fluxo",
      description: "A barra superior leva para dashboard, integracoes, ativacao, ajuda e planos sem trocar os nomes pelo caminho.",
    },
    {
      title: "Quando usar cada tela",
      description: "Dashboard mostra o que fazer agora. Integracoes conectam dados. Ativacao prepara a primeira leitura. Radar aprofunda sinais.",
    },
  ],
} as const;
