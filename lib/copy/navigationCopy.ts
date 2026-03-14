import { sharedCopy } from "@/lib/copy/sharedCopy";

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: sharedCopy.brand.subtitle,
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    integrations: sharedCopy.navigation.integrations,
    activation: sharedCopy.navigation.activation,
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
  },
  helpQuickLinks: {
    dashboard: {
      label: "Abrir dashboard",
      description: "Volte para ver o que está funcionando, o que perdeu força e o que pede revisão.",
    },
    integrations: {
      label: "Abrir conexões",
      description: "Conecte Meta ou Google Ads quando precisar alimentar a leitura principal.",
    },
    metaFallback: {
      label: "Revisar contas Meta",
      description: "Use esta tela de apoio quando precisar conferir contas conectadas ou reconectar a Meta.",
    },
    activation: {
      label: "Continuar primeira leitura",
      description: "Retome o caminho principal para abrir o diagnóstico sem cair em um setup longo.",
    },
    onboarding: {
      label: "Voltar ao início",
      description: "Reabra a jornada principal quando quiser revisar o que o sistema precisa agora.",
    },
    plans: {
      label: "Ver planos",
      description: "Escolha com calma até onde quer acompanhar depois da leitura inicial.",
    },
  },
  helpTopics: [
    {
      title: "Por onde começar",
      description: "Conta nova começa na primeira leitura. Depois disso, use conexões e telas de apoio só quando precisar destravar mais contexto.",
    },
    {
      title: "Como voltar ao fluxo",
      description: "A navegação principal leva para dashboard, primeira leitura, conexões, ajuda e planos sem te jogar em um labirinto.",
    },
    {
      title: "Quando usar cada tela",
      description: "Dashboard mostra o que merece atenção. Conexões alimentam a leitura. Ajuda encurta o caminho quando surgir dúvida.",
    },
  ],
} as const;
