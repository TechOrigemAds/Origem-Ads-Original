import { landingCopy as enLandingCopy } from "@/lib/copy/locales/en";
import { landingCopy as esLandingCopy } from "@/lib/copy/locales/es";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";
import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#precos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: dominantPublicCta,
  },
  hero: {
    eyebrow: "Para quem anuncia e vende pelo WhatsApp",
    titleLines: [
      "Veja quais anuncios",
      "realmente trazem clientes",
      "no WhatsApp.",
    ],
    subtitle:
      "Em poucos minutos, entenda onde investir mais, onde parar e o que ajustar primeiro.",
    primaryCtaLabel: dominantPublicCta,
    supportingNote: "Primeiro sinal em poucos minutos. Sem depender de relatorio tecnico.",
  },
  product: {
    eyebrow: "O problema nao e falta de dado",
    titleLines: ["Clique nao e cliente.", "Conversa nao e lucro."],
    subtitle:
      "O que importa e saber quais anuncios realmente trazem cliente e quais so parecem bons no relatorio.",
    cards: [
      {
        id: "clientes",
        title: "Volume nao e resposta",
        description: "Uma campanha pode chamar atencao e ainda assim nao trazer cliente.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads nao mostra tudo sozinho",
        description: "Clique, conversa e venda nao contam a mesma historia.",
      },
      {
        id: "revisao",
        title: "Decidir bem comeca pelo sinal certo",
        description: "Voce precisa ver onde parar, ajustar, aumentar ou so observar.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Demonstracao do valor",
    title: "Um sinal util muda a decisao.",
    subtitle:
      "Nem sempre o anuncio que mais aparece e o que mais ajuda a vender.",
    leadingCard: {
      eyebrow: "Parece boa",
      title: "Chama atencao, mas quase nao vira conversa.",
      body: "Quando o anuncio puxa clique, mas nao aproxima o cliente, o dinheiro comeca a escapar sem parecer obvio.",
      metricLabel: "Sinal visivel",
      metricValue: "Muitos cliques",
      footnote: "Aparenta volume. Nao entrega resposta.",
    },
    supportingCard: {
      eyebrow: "Vale mais atencao",
      title: "Recebe menos clique, mas traz conversa qualificada.",
      body: "As vezes o anuncio menos chamativo e o que mais aproxima venda de verdade.",
      metricLabel: "Sinal util",
      metricValue: "Mais conversa certa",
      footnote: "Menos vaidade. Mais direcao.",
    },
    decisions: {
      eyebrow: "O que fazer agora",
      title: "O sistema mostra a proxima acao sem enrolar.",
      items: [
        { label: "Parar", description: "quando o anuncio so consome verba" },
        { label: "Ajustar", description: "quando existe sinal, mas ainda falta resposta" },
        { label: "Aumentar", description: "quando o anuncio realmente traz cliente" },
        { label: "Observar", description: "quando vale acompanhar antes de mexer" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "Como funciona",
    titleLines: ["Conecte. Veja.", "Decida."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte suas campanhas",
        desc: "Conecte o basico para abrir um primeiro diagnostico util.",
      },
      {
        id: "step2",
        num: "02",
        title: "Receba o primeiro sinal",
        desc: "Veja o que esta ajudando e o que pede revisao.",
      },
      {
        id: "step3",
        num: "03",
        title: "Veja onde agir primeiro",
        desc: "Entenda o que parar, ajustar, aumentar ou so acompanhar.",
      },
    ],
  },
  finalCta: {
    titleLines: ["Veja quais anuncios realmente", "trazem clientes no WhatsApp."],
    subtitle:
      "Comece pelo diagnostico guiado e entenda onde investir mais, onde parar e o que ajustar primeiro.",
    primaryCtaLabel: dominantPublicCta,
    note: "Primeiro sinal antes de colocar mais dinheiro em risco.",
  },
  mockup: {
    eyebrow: "Seu primeiro sinal esta pronto",
    title: "Encontramos um padrao nas suas campanhas.",
    insight:
      "O anuncio “Promo Maio - Criativo 1” chama muita atencao, mas quase nao gera conversa.",
    highLabel: "Cliques",
    lowLabel: "Conversas",
    interpretation: "Isso pode indicar curiosidade sem intencao de compra.",
    question: "Entao qual anuncio realmente traz clientes?",
    lockedItems: [
      "qual anuncio realmente gera conversa",
      "onde pode haver desperdicio",
      "o que merece mais investimento",
    ],
    ctaLabel: dominantPublicCta,
    footerNote: "Comece pelo diagnostico guiado para ver essa comparacao completa.",
  },
} as const;

export type LandingCopy = typeof landingCopy;

const landingCopyByLocale: Record<SiteLocale, LandingCopy> = {
  "pt-BR": landingCopy,
  en: enLandingCopy,
  es: esLandingCopy,
};

export function getLandingCopy(locale: SiteLocale | string | null | undefined): LandingCopy {
  return landingCopyByLocale[normalizeLocale(locale)];
}
