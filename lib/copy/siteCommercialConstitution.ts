import type { CommercialBucket } from "@/lib/billingConfig";

export const publicCopyRegistry = [
  "lib/copy/landingCopy.ts",
  "lib/copy/pricingCopy.ts",
  "lib/copy/journeyCopy.ts",
  "lib/copy/previewCopy.ts",
  "lib/copy/paywallCopy.ts",
] as const;

export type CommercialOfferKey =
  | "diagnostico"
  | "protecao"
  | "lucro"
  | "scale";

type PublishedOfferTruth = {
  label: string;
  publicPrice: string;
  role: string;
};

export const siteCommercialConstitution = {
  publishedTruthByRegion: {
    br: {
      diagnostico: {
        label: "Diagnóstico guiado",
        publicPrice: "R$297",
        role: "entrada orientada a valor",
      },
      protecao: {
        label: "Proteção",
        publicPrice: "R$197/mês",
        role: "continuidade para proteger verba",
      },
      lucro: {
        label: "Lucro",
        publicPrice: "R$397/mês",
        role: "plano principal para decidir melhor",
      },
      scale: {
        label: "Scale",
        publicPrice: "Sob consulta",
        role: "âncora comercial e captura de cliente maior",
      },
    },
    emerging: {
      diagnostico: {
        label: "Diagnóstico guiado",
        publicPrice: "$59",
        role: "entrada orientada a valor",
      },
      protecao: {
        label: "Proteção",
        publicPrice: "$39/mo",
        role: "continuidade para proteger verba",
      },
      lucro: {
        label: "Lucro",
        publicPrice: "$69/mo",
        role: "plano principal para decidir melhor",
      },
      scale: {
        label: "Scale",
        publicPrice: "Contact sales",
        role: "âncora comercial e captura de cliente maior",
      },
    },
    us: {
      diagnostico: {
        label: "Diagnóstico guiado",
        publicPrice: "$79",
        role: "entrada orientada a valor",
      },
      protecao: {
        label: "Proteção",
        publicPrice: "$59/mo",
        role: "continuidade para proteger verba",
      },
      lucro: {
        label: "Lucro",
        publicPrice: "$119/mo",
        role: "plano principal para decidir melhor",
      },
      scale: {
        label: "Scale",
        publicPrice: "Contact sales",
        role: "âncora comercial e captura de cliente maior",
      },
    },
    eu: {
      diagnostico: {
        label: "Diagnóstico guiado",
        publicPrice: "EUR79",
        role: "entrada orientada a valor",
      },
      protecao: {
        label: "Proteção",
        publicPrice: "EUR55/mo",
        role: "continuidade para proteger verba",
      },
      lucro: {
        label: "Lucro",
        publicPrice: "EUR109/mo",
        role: "plano principal para decidir melhor",
      },
      scale: {
        label: "Scale",
        publicPrice: "Falar com a equipe",
        role: "âncora comercial e captura de cliente maior",
      },
    },
  } satisfies Record<
    CommercialBucket,
    Record<CommercialOfferKey, PublishedOfferTruth>
  >,
  pricingGuardrails: {
    internationalFloorVsBRL: ">=20%",
    notes: [
      "guardrail interno, não publicar como copy",
      "mesma arquitetura comercial em todos os mercados",
      "o que muda por região e moeda, número final e nuance linguística",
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
    dominantPublicCta: "Começar diagnóstico guiado",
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

export function getPublishedCommercialTruth(bucket: CommercialBucket) {
  return siteCommercialConstitution.publishedTruthByRegion[bucket];
}
