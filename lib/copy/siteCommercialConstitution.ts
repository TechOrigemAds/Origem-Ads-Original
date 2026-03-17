export const publicCopyRegistry = [
  "lib/copy/landingCopy.ts",
  "lib/copy/pricingCopy.ts",
  "lib/copy/journeyCopy.ts",
  "lib/copy/previewCopy.ts",
  "lib/copy/paywallCopy.ts",
] as const;

export const siteCommercialConstitution = {
  publishedTruth: {
    offers: [
      {
        id: "diagnostico",
        label: "Diagnostico guiado",
        publicPrice: "R$297",
        role: "entrada orientada a valor",
      },
      {
        id: "protecao",
        label: "Protecao",
        publicPrice: "R$197/mes",
        role: "continuidade para proteger verba",
      },
      {
        id: "lucro",
        label: "Lucro",
        publicPrice: "R$397/mes",
        role: "plano principal para decidir melhor",
      },
      {
        id: "scale",
        label: "Scale",
        publicPrice: "Sob consulta",
        role: "ancora comercial e captura de cliente maior",
      },
    ],
  },
  framing: {
    siteDoesNotSell: [
      "software",
      "plataforma",
      "dashboard",
      "analytics",
      "clareza como fim em si",
    ],
    siteSells: [
      "proteger verba",
      "cortar desperdicio",
      "encontrar lucro",
      "investir melhor",
      "decidir onde aumentar, ajustar ou parar",
      "ganhar mais dinheiro com menos chute",
    ],
  },
  ctaRules: {
    dominantPublicCta: "Comecar diagnostico guiado",
    allowedSecondaryCtas: ["Falar com a equipe"],
    forbiddenPrimaryCtas: [
      "Quero mais clareza",
      "Acompanhar melhor",
      "Ver contexto",
      "Abrir dashboard",
    ],
  },
  prohibitedLexicon: [
    "leitura",
    "contexto",
    "clareza",
    "acompanhar melhor",
    "continuar sua leitura",
    "nivel de leitura",
    "visao completa",
    "plano gratis comparavel",
  ],
  copyStyle: {
    standard: "Apple-style",
    rules: [
      "frases curtas",
      "tom calmo",
      "tom preciso",
      "tom elegante",
      "sem jargao",
      "sem exagero",
      "uma ideia por frase",
      "consequencia concreta antes de explicacao abstrata",
    ],
  },
  viewportRules: {
    smartphone: [
      "menos comparacao aberta",
      "mais acao",
      "CTA mais cedo",
      "plano principal mais cedo",
      "menos texto por dobra",
    ],
    desktop: [
      "mais prova",
      "mais comparacao racional",
      "ancora mais visivel",
      "leitura mais estrategica",
      "mesma mensagem com maior sustentacao visual",
    ],
  },
  usagePolicy: {
    pagesMustReferenceThisContract: true,
    chooseConservativeOptionOnAmbiguity: true,
    doNotPromiseBeyondCurrentProduct: true,
  },
} as const;
