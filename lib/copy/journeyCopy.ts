export const journeyCopy = {
  setup: {
    eyebrow: "Passo 1 de 3",
    title: "Vamos preparar sua primeira leitura.",
    subtitle:
      "Conecte o básico para começarmos a entender o que merece seu dinheiro.",
    points: [
      "Você não precisa configurar tudo agora.",
      "Vamos começar pelo que ajuda a leitura aparecer mais rápido.",
      "O próximo passo é conectar suas campanhas.",
    ],
    primaryCtaLabel: "Continuar",
    secondaryCtaLabel: "Voltar para a landing",
  },
  connectAds: {
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "É assim que o Origem Ads encontra o que vale manter, o que vale rever e onde pode haver desperdício.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use quando suas campanhas principais rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Use quando parte da sua verba também passa por campanhas do Google.",
      },
    },
    progressEyebrow: "Depois da conexão",
    progressTitle: "Sua primeira leitura vem na sequência",
    progressBody:
      "Assim que terminar, seguimos para organizar os sinais da sua conta e abrir sua primeira leitura.",
    primaryCtaLabel: "Continuar",
    secondaryCtaLabel: "Abrir ajuda",
    errors: {
      tenant_not_found:
        "Não foi possível identificar sua conta. Faça login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexão ainda não está pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Não conseguimos guardar a conexão agora. Tente novamente em instantes.",
      fallback:
        "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Estamos organizando os sinais das suas campanhas.",
    subtitle: "Sua primeira leitura já está quase pronta.",
    steps: [
      "Campanhas recebidas",
      "Sinais organizados",
      "Leitura quase pronta",
    ],
    redirectLabel: "Abrindo sua primeira leitura...",
  },
} as const;
