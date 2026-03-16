export const journeyCopy = {
  setup: {
    eyebrow: "Passo 1 de 3",
    title: "Vamos começar pelo básico.",
    subtitle:
      "Você não precisa configurar tudo agora. Basta abrir o caminho para a sua primeira leitura.",
    points: [
      "Sem configuração longa.",
      "No próximo passo, você conecta suas campanhas.",
      "Depois disso, já faz sentido abrir a primeira leitura.",
    ],
    primaryCtaLabel: "Conectar campanhas",
    secondaryCtaLabel: "Voltar para a landing",
  },
  connectAds: {
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "Uma conexão real já basta para abrir sua primeira leitura com contexto.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use se suas campanhas rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Em breve. Por enquanto, abra sua primeira leitura conectando Meta.",
        connectedDescription:
          "Google já aparece como fonte conectada nesta conta.",
        unavailableLabel: "Em breve",
        unavailableBody:
          "Ainda não existe conexão real de Google Ads neste fluxo. Quando estiver pronta, ela aparece aqui.",
      },
    },
    readyEyebrow: "Conexão confirmada",
    readyTitle: "Já dá para seguir",
    readyBody:
      "Pelo menos uma fonte já está conectada de verdade. Agora sua primeira leitura já pode abrir.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme uma conexão real",
    pendingBody:
      "Sem uma conexão de verdade, a próxima leitura vira chute. Conecte Meta primeiro.",
    pendingSteps: [
      "Conecte Meta.",
      "Confirme a conta conectada.",
      "Depois siga para a primeira leitura.",
    ],
    connectedProvidersLabel: "Fontes já confirmadas",
    successMessage: "Conexão confirmada. Agora já dá para abrir a leitura.",
    primaryCtaLabel: "Abrir primeira leitura",
    secondaryCtaLabel: "Preciso de ajuda",
    errors: {
      tenant_not_found:
        "Não foi possível identificar sua conta. Faça login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexão ainda não está pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Não conseguimos guardar a conexão agora. Tente novamente em instantes.",
      invalid_state:
        "A conexão voltou sem confirmação suficiente. Tente iniciar de novo.",
      oauth_denied:
        "A conexão foi cancelada antes de terminar.",
      token_exchange_failed:
        "Não foi possível concluir a conexão agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexão foi recebida, mas ainda não ficou pronta para seguir.",
      meta_env_missing:
        "A conexão Meta ainda não está pronta neste ambiente.",
      google_unavailable:
        "A conexão de Google Ads ainda não está disponível neste fluxo.",
      fallback: "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Sua leitura já está quase pronta.",
    subtitle:
      "Sem espera encenada. Se quiser, você já pode seguir para ver o primeiro sinal.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais organizados",
      "Leitura pronta",
    ],
    readyTitle: "Já dá para abrir",
    readyBody:
      "Já existe sinal suficiente para mostrar o que merece atenção primeiro.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, você já pode abrir e ver o primeiro sinal.",
    primaryCtaLabel: "Abrir primeira leitura",
    secondaryCtaLabel: "Voltar para conexões",
  },
} as const;
