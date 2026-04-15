import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Abra a tela certa e siga sem complicar",
    subtitle:
      "Use a ajuda para voltar ao caminho principal, encontrar a página certa e entender o próximo passo com mais calma.",
  },
  sections: {
    quickLinksEyebrow: "Atalhos",
    quickLinksTitle: "Vá direto para o que precisa",
    productMapEyebrow: "O que cada tela faz",
    recommendedFlowEyebrow: "Caminho principal",
    returnLoopEyebrow: "Depois da primeira leitura",
    returnLoopTitle: "Como transformar a leitura em rotina",
    shopifyEyebrow: "Shopify / Webhooks",
    shopifyTitle: "Configure sua loja sem transformar isso em uma etapa confusa",
  },
  recommendedFlow: {
    steps: [
      "Crie um link para o anúncio, campanha ou canal que você quer acompanhar.",
      "Use esse link no ponto certo para o produto começar a ganhar contexto real.",
      "Abra a leitura para ver o que merece atenção sem cair em um fluxo técnico.",
      "Volte ao painel para revisar o que manter, ajustar, parar ou observar.",
    ],
    primaryCtaLabel: sharedCopy.actions.createLink,
    secondaryCtaLabel: sharedCopy.actions.openLinks,
  },
  returnLoop: {
    steps: [
      "Use a leitura como ponto de partida, não como tela final.",
      "Quando mexer nas campanhas, volte para ver se a leitura mudou.",
      "Revise no painel o que merece crescer, o que pede ajuste e o que perdeu força.",
    ],
  },
  shopifySetup: {
    subtitle:
      "Hoje a Shopify entra como configuração guiada de webhook. A ideia aqui não é abrir mais uma tela técnica, e sim mostrar o que você precisa para ligar os pedidos da loja ao sistema com segurança.",
    steps: [
      "Confirme qual loja da Shopify vai enviar os pedidos para o produto.",
      "Separe o domínio da loja e os dados de autenticação usados no webhook.",
      "Use o endpoint da sua conta para começar a enviar os eventos de venda.",
      "Depois volte para os links e para a leitura com os pedidos entrando de forma consistente.",
    ],
    requirementsTitle: "O que você vai usar",
    requirements: [
      "Domínio correto da loja",
      "Endpoint do webhook de vendas",
      "Secret ou validação exigida pela sua conta",
    ],
    note:
      "Essa conexão ainda entra como configuração guiada, não como botão automático de OAuth. O objetivo aqui é deixar o caminho claro sem inventar uma automação que ainda não está pronta.",
    primaryCtaLabel: "Voltar para conexões",
    primaryCtaHref: "/connect-ads",
    secondaryCtaLabel: "Seguir pelos links",
    secondaryCtaHref: "/dashboard/tracking-links",
  },
} as const;