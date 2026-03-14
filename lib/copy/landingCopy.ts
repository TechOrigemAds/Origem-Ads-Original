export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#precos", label: "Planos" },
      { href: "#depoimentos", label: "Resultados" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Ver minha análise",
  },
  hero: {
    eyebrow: "Feito para quem vende pelo WhatsApp",
    titleLines: ["Veja o que realmente", "está trazendo clientes", "no WhatsApp."],
    subtitle:
      "O Origem Ads mostra, de forma simples, o que está funcionando, onde você pode estar perdendo dinheiro e o que fazer agora.",
    primaryCtaLabel: "Ver minha análise",
    secondaryCtaLabel: "Como funciona",
  },
  socialProof: {
    label: "Conecte as ferramentas que já fazem parte da sua operação",
    brands: ["Meta", "Google Ads", "TikTok", "Shopify", "Hotmart"],
  },
  pain: {
    eyebrow: "O que hoje fica escondido",
    titleLines: ["Pare de anunciar no escuro.", "Veja o que merece atenção."],
    subtitle:
      "Em vez de olhar um monte de número solto, você passa a ver de onde vêm as conversas, onde pode haver desperdício e qual é o próximo passo.",
    cards: [
      {
        id: "conversas",
        kicker: "Conversas",
        title: "Você enxerga o que realmente traz cliente",
        bullets: [
          "Qual origem está puxando conversa de verdade",
          "Qual campanha chama atenção, mas não avança",
          "O que já merece acompanhamento",
        ],
      },
      {
        id: "desperdicio",
        kicker: "Desperdício",
        title: "Você para de insistir no que só gasta",
        bullets: [
          "Sinal de anúncio ruim antes do prejuízo crescer",
          "Leitura simples do que parar ou ajustar",
          "Menos decisão no achismo",
        ],
      },
      {
        id: "proximo-passo",
        kicker: "Próximo passo",
        title: "Você entende o que fazer agora",
        bullets: [
          "O que proteger primeiro",
          "O que pode crescer com mais segurança",
          "O que revisar no dashboard depois",
        ],
      },
    ],
  },
  howItWorks: {
    eyebrow: "Como funciona",
    titleLines: ["Poucos passos até a primeira leitura.", "Sem complicar o caminho."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte o básico",
        desc: "Entre, responda o essencial e diga de forma simples o que você quer entender primeiro.",
      },
      {
        id: "step2",
        num: "02",
        title: "Veja o primeiro sinal",
        desc: "O Origem Ads monta uma leitura inicial para mostrar o que parece estar funcionando e o que pede atenção.",
      },
      {
        id: "step3",
        num: "03",
        title: "Decida o próximo passo",
        desc: "Siga para o dashboard para acompanhar novas leituras, revisar mudanças e agir com mais clareza.",
      },
    ],
  },
  testimonials: {
    eyebrow: "Resultados",
    titleLines: ["Quando a leitura fica clara,", "a decisão anda."],
    items: [
      {
        id: "marina",
        quote:
          "Em poucos minutos eu entendi qual campanha estava trazendo conversa de verdade no WhatsApp.",
        name: "Marina Souza",
        role: "Loja de moda",
        avatar: "M",
      },
      {
        id: "carlos",
        quote:
          "Antes eu via clique. Agora eu vejo o que merece atenção e o que já pode parar de gastar.",
        name: "Carlos Mendes",
        role: "Clínica estética",
        avatar: "C",
      },
      {
        id: "renata",
        quote:
          "O melhor foi sair do achismo. Fica claro o que está ajudando a trazer cliente e o que não está.",
        name: "Renata Lima",
        role: "Móveis sob medida",
        avatar: "R",
      },
    ],
  },
  finalCta: {
    titleLines: ["Veja sua primeira leitura", "antes de complicar o resto."],
    subtitle:
      "Abra sua conta, conecte o básico e entenda em poucos minutos o que está trazendo clientes no WhatsApp.",
    primaryCtaLabel: "Ver minha análise",
    note: "Sem cartão • Comece pela leitura inicial • Continue só se fizer sentido",
  },
  mockup: {
    title: "Visão rápida do que está trazendo clientes",
    subtitle: "Últimos 7 dias • Atualizado agora",
    highlightValue: "15 conversas",
    highlightPill: "1 origem pede atenção",
    columns: {
      origin: "Origem",
      signal: "Sinal",
      conversations: "Conversas",
      action: "O que fazer",
    },
    rows: [
      {
        id: "campanha-whatsapp",
        icon: "WP",
        iconClass: "bg-emerald-400/15 text-emerald-300",
        name: "Campanha WhatsApp 3",
        signal: "Forte",
        signalClass: "text-emerald-300",
        conversations: "12 conversas",
        action: "Aumentar",
        actionClass: "bg-emerald-400/15 text-emerald-300",
      },
      {
        id: "stories",
        icon: "ST",
        iconClass: "bg-amber-400/15 text-amber-300",
        name: "Criativo Stories",
        signal: "Atenção",
        signalClass: "text-amber-300",
        conversations: "7 conversas",
        action: "Ajustar",
        actionClass: "bg-amber-400/15 text-amber-300",
      },
      {
        id: "catalogo",
        icon: "CT",
        iconClass: "bg-rose-400/15 text-rose-300",
        name: "Campanha catálogo",
        signal: "Fraco",
        signalClass: "text-rose-300",
        conversations: "4 conversas",
        action: "Parar",
        actionClass: "bg-rose-400/15 text-rose-300",
      },
    ],
  },
} as const;
