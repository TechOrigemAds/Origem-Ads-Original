export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#exemplo", label: "Exemplo" },
      { href: "#precos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Ver meu diagnóstico",
  },
  hero: {
    eyebrow: "Para quem anuncia e vende pelo WhatsApp",
    titleLines: ["Veja qual anúncio", "traz clientes", "no WhatsApp."],
    subtitle:
      "O Origem Ads mostra o que está puxando conversa, o que pode estar só gastando verba e o que vale ajustar agora.",
    primaryCtaLabel: "Ver meu diagnóstico",
    secondaryCtaLabel: "Como funciona",
  },
  product: {
    eyebrow: "Uma nova forma de ver",
    titleLines: ["Menos número solto.", "Mais decisão simples."],
    subtitle:
      "Você não precisa olhar relatório inteiro para entender o que fazer. O Origem Ads ajuda você a ver o que está funcionando, o que perdeu força e o que merece revisão.",
    cards: [
      {
        id: "clientes",
        title: "Veja o que está trazendo clientes",
        description:
          "Entenda qual anúncio está puxando conversa de verdade e qual está só chamando atenção sem avançar.",
      },
      {
        id: "desperdicio",
        title: "Descubra onde pode haver desperdício",
        description:
          "Veja onde a verba continua saindo, mas a resposta não aparece do jeito que deveria.",
      },
      {
        id: "revisao",
        title: "Saiba o que revisar primeiro",
        description:
          "Receba uma leitura simples do que ajustar antes de mudar criativo, público ou oferta no escuro.",
      },
    ],
  },
  howItWorks: {
    eyebrow: "Como funciona",
    titleLines: ["Poucos passos até a leitura.", "Sem complicar o caminho."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Entre e responda o essencial",
        desc: "Você diz o mínimo que o sistema precisa para montar sua primeira leitura.",
      },
      {
        id: "step2",
        num: "02",
        title: "Veja o que merece atenção",
        desc: "O Origem Ads mostra o que está trazendo conversa, o que perdeu força e o que pede revisão.",
      },
      {
        id: "step3",
        num: "03",
        title: "Decida o próximo passo",
        desc: "Ajuste campanha, criativo, oferta ou verba com uma leitura mais clara do que está acontecendo.",
      },
    ],
  },
  proof: {
    eyebrow: "Exemplo de leitura",
    titleLines: ["Dado sozinho não ajuda.", "Leitura com próximo passo ajuda."],
    subtitle:
      "O valor do Origem Ads está em transformar sinal solto em leitura simples e ação possível.",
    beforeTitle: "Antes",
    beforeItems: [
      "Clique, alcance e custo sem direção clara",
      "Dúvida sobre o que manter e o que mudar",
      "Decisão no feeling",
    ],
    afterTitle: "Depois",
    afterItems: [
      "Uma leitura simples do que está puxando cliente",
      "Sinal do que perdeu força",
      "Próximo passo mais claro",
    ],
    exampleTitle: "Como a leitura aparece",
    exampleCards: [
      {
        id: "observed",
        label: "Situação observada",
        body: "Este anúncio está recebendo cliques, mas poucas conversas.",
      },
      {
        id: "meaning",
        label: "O que isso pode significar",
        body: "Pode ser que a mensagem chame atenção, mas ainda não convença a chamar no WhatsApp.",
      },
      {
        id: "action",
        label: "O que fazer agora",
        body: "Vale revisar o criativo ou a oferta antes de investir mais.",
      },
    ],
  },
  testimonials: {
    eyebrow: "Resultados",
    titleLines: ["Quando fica claro,", "fica mais fácil decidir."],
    items: [
      {
        id: "marina",
        quote:
          "Eu parei de olhar um monte de número solto. Ficou claro qual campanha estava trazendo conversa de verdade.",
        name: "Marina Souza",
        role: "Loja de moda",
        avatar: "M",
      },
      {
        id: "carlos",
        quote:
          "O melhor foi ver o que precisava de revisão sem depender de leitura técnica. Dá para agir mais rápido.",
        name: "Carlos Mendes",
        role: "Clínica estética",
        avatar: "C",
      },
      {
        id: "renata",
        quote:
          "Antes eu mudava campanha no chute. Agora eu sei o que manter, o que ajustar e o que observar.",
        name: "Renata Lima",
        role: "Móveis sob medida",
        avatar: "R",
      },
    ],
  },
  finalCta: {
    titleLines: ["Veja o que revisar primeiro.", "Depois decida com calma."],
    subtitle:
      "Abra sua conta e receba uma leitura simples do que está trazendo clientes e do que merece atenção agora.",
    primaryCtaLabel: "Ver meu diagnóstico",
    note: "Sem cartão • Primeiro diagnóstico em poucos minutos • Continue só se fizer sentido",
  },
  mockup: {
    title: "Diagnóstico rápido dos seus anúncios",
    subtitle: "Últimos 7 dias • Atualizado agora",
    highlightValue: "12 conversas",
    highlightPill: "1 anúncio pede revisão",
    columns: {
      origin: "Anúncio",
      signal: "Leitura",
      conversations: "Conversas",
      action: "Próximo passo",
    },
    rows: [
      {
        id: "campanha-whatsapp",
        icon: "WP",
        iconClass: "bg-emerald-400/15 text-emerald-300",
        name: "Campanha WhatsApp 3",
        signal: "Traz cliente",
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
        signal: "Pede atenção",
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
        signal: "Pode revisar",
        signalClass: "text-rose-300",
        conversations: "4 conversas",
        action: "Parar",
        actionClass: "bg-rose-400/15 text-rose-300",
      },
    ],
  },
} as const;
