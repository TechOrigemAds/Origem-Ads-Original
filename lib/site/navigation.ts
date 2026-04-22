export type SiteNavItem = {
  href: string;
  label: string;
  aliases?: string[];
};

export type SiteQuickLink = {
  href: string;
  label: string;
  description: string;
};

export type HelpTopic = {
  title: string;
  description: string;
};

export const productPrimaryNav: SiteNavItem[] = [
  {
    href: "/dashboard/radar",
    label: "Radar",
    aliases: ["/dashboard", "/dashboard/radar"],
  },
  {
    href: "/dashboard/tracking-links",
    label: "Links",
    aliases: ["/dashboard/tracking-links"],
  },
  {
    href: "/preview",
    label: "Leitura",
    aliases: ["/preview", "/paywall", "/analyzing"],
  },
  {
    href: "/connect-ads",
    label: "Conexões",
    aliases: ["/connect-ads"],
  },
  {
    href: "/help",
    label: "Ajuda",
    aliases: ["/help"],
  },
];

export const productSecondaryNav: SiteNavItem[] = [];

export const helpQuickLinks: SiteQuickLink[] = [
  {
    href: "/dashboard/tracking-links/new",
    label: "Criar link",
    description:
      "Crie um link para o seu anúncio, campanha ou canal e comece pelo concreto.",
  },
  {
    href: "/dashboard/tracking-links",
    label: "Ver meus links",
    description:
      "Acompanhe seus links, veja status, copie, teste e organize o que já está em circulação.",
  },
  {
    href: "/preview",
    label: "Abrir leitura",
    description:
      "Veja o que merece atenção, o que revisar e o que pode virar decisão.",
  },
  {
    href: "/pricing",
    label: "Ver planos",
    description:
      "Compare o que cada plano libera e escolha como continuar com mais contexto.",
  },
  {
    href: "/help",
    label: "Abrir ajuda",
    description:
      "Encontre o próximo passo sem cair em linguagem técnica ou em telas confusas.",
  },
];

export const helpTopics: HelpTopic[] = [
  {
    title: "Começo rápido",
    description:
      "Primeiro crie um link. Depois fica claro o que acompanhar e o que merece atenção.",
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
    title: "Radar",
    description:
      "O radar não é o começo. Ele vira sua rotina depois que os links e a leitura já começaram a alimentar o produto.",
  },
  {
    title: "Planos e continuidade",
    description:
      "Os planos vendem resultado e continuidade, não mecanismo técnico.",
  },
];