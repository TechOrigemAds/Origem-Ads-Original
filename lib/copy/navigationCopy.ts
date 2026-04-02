import { sharedCopy } from "@/lib/copy/sharedCopy";

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: "Clareza para decidir",
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    links: "Links",
    reading: "Leitura",
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
  },
  helpQuickLinks: {
    createLink: {
      label: "Criar link",
      description:
        "Crie um link para seu anúncio, campanha ou canal e comece pelo que é concreto.",
    },
    links: {
      label: "Ver meus links",
      description:
        "Acompanhe seus links, veja status, copie, teste e organize o que já está em circulação.",
    },
    reading: {
      label: "Abrir leitura",
      description:
        "Veja o que merece atenção, o que revisar e o que pode virar decisão.",
    },
    dashboard: {
      label: "Abrir painel",
      description:
        "Volte para acompanhar o que mudou depois que seus links começaram a alimentar o produto.",
    },
    plans: {
      label: "Ver planos",
      description:
        "Compare os planos quando quiser continuar com mais contexto e profundidade.",
    },
    help: {
      label: "Abrir ajuda",
      description:
        "Encontre o próximo passo sem cair em linguagem técnica ou em telas confusas.",
    },
  },
  helpTopics: [
    {
      title: "Por onde começar",
      description:
        "Comece criando um link. Depois fica claro o que acompanhar e o que merece atenção.",
    },
    {
      title: "Links e campanhas",
      description:
        "Use um link diferente para cada anúncio, campanha, canal ou ponto de entrada que você quiser comparar.",
    },
    {
      title: "Leitura",
      description:
        "A leitura mostra o que revisar, ajustar, aumentar ou parar com base no que o produto já encontrou.",
    },
    {
      title: "Painel",
      description:
        "O painel não é o começo. Ele vira sua rotina depois que os links e a leitura já começaram a alimentar o produto.",
    },
    {
      title: "Planos e continuidade",
      description:
        "Os planos vendem resultado e continuidade, não mecanismo técnico.",
    },
  ],
} as const;