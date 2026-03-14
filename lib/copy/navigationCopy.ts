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
      description:
        "Volte para ver o que merece atenção, o que perdeu força e o que vale ajustar.",
    },
    integrations: {
      label: "Abrir integrações",
      description:
        "Conecte Meta ou Google quando precisar alimentar sua leitura.",
    },
    metaFallback: {
      label: "Revisar conexões Meta",
      description:
        "Use esta tela de apoio quando precisar conferir contas conectadas ou refazer a conexão.",
    },
    activation: {
      label: "Continuar ativação",
      description:
        "Retome o caminho principal para abrir sua primeira leitura sem cair em um labirinto.",
    },
    onboarding: {
      label: "Abrir primeira leitura",
      description:
        "Se quiser recomeçar a jornada principal, este é o atalho mais curto.",
    },
    plans: {
      label: "Ver planos",
      description:
        "Veja os planos quando quiser continuar depois da primeira leitura.",
    },
  },
  helpTopics: [
    {
      title: "Por onde começar",
      description:
        "Conta nova começa em Ativação. Depois disso, use integrações e telas de apoio só quando precisar.",
    },
    {
      title: "Como voltar ao fluxo",
      description:
        "A navegação principal leva para dashboard, ativação, integrações, ajuda e planos sem te prender em um fluxo longo.",
    },
    {
      title: "Quando usar cada tela",
      description:
        "Dashboard mostra o que merece atenção. Integrações alimentam a leitura. Ajuda encurta o caminho quando surgir dúvida.",
    },
  ],
} as const;
