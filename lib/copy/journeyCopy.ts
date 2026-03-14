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
    readyEyebrow: "Conexão confirmada",
    readyTitle: "Agora sua primeira leitura já pode seguir",
    readyBody:
      "Pelo menos uma fonte já está conectada de verdade. Agora sim faz sentido abrir a próxima etapa.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme pelo menos uma conexão",
    pendingBody:
      "Sem uma conta conectada de verdade, a próxima etapa parece chute. Conecte Meta ou Google primeiro e só depois siga.",
    pendingSteps: [
      "Use um dos botões acima para conectar uma fonte real.",
      "Se você voltar para a tela de anúncios, confirme se a conta apareceu conectada.",
      "Assim que a conexão existir de verdade, esta etapa libera a próxima leitura.",
    ],
    connectedProvidersLabel: "Fontes já confirmadas",
    successMessage: "Conexão confirmada. Agora sua jornada pode seguir sem sair do fluxo principal.",
    primaryCtaLabel: "Continuar para a leitura",
    secondaryCtaLabel: "Abrir ajuda",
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
      fallback:
        "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Vamos abrir sua primeira leitura com honestidade.",
    subtitle:
      "Aqui você só segue quando quiser. Sem loading encenado e sem te prender em espera falsa.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais avaliados",
      "Leitura pronta para abrir",
    ],
    readyTitle: "Sua primeira leitura já pode ser aberta",
    readyBody:
      "Já existe sinal suficiente para mostrar o que merece atenção agora.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, você já pode abrir a primeira leitura e ver o que merece atenção.",
    primaryCtaLabel: "Abrir primeira leitura",
    secondaryCtaLabel: "Voltar para conexões",
  },
} as const;
