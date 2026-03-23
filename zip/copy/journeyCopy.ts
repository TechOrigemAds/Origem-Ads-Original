export const journeyCopy = {
  setup: {
    eyebrow: "Setup oficial",
    title: "Agora vamos alimentar o radar.",
    subtitle:
      "O proximo passo nao e abrir o dashboard vazio. E criar os links que vao rastrear campanhas, alimentar a tabela e dar base real para o radar.",
    points: [
      "Crie o primeiro Tracking Link para comecar a rastrear a origem das conversas.",
      "Veja na tabela o que ja esta sendo monitorado e quais campanhas estao ligadas a cada link.",
      "Com o tracking rodando, o radar passa a mostrar o que escalar, ajustar ou pausar.",
    ],
    primaryCtaLabel: "Criar meu primeiro link",
    secondaryCtaLabel: "Ver Tracking Links",
  },
  connectAds: {
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "E assim que o Origem Ads encontra o que vale manter, o que vale rever e onde pode haver desperdicio.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use quando suas campanhas principais rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Use quando parte da sua verba tambem passa por campanhas do Google.",
      },
    },
    readyEyebrow: "Conexao confirmada",
    readyTitle: "Agora sua primeira leitura ja pode seguir",
    readyBody:
      "Pelo menos uma fonte ja esta conectada de verdade. Agora sim faz sentido abrir a proxima etapa.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme pelo menos uma conexao",
    pendingBody:
      "Sem uma conta conectada de verdade, a proxima etapa parece chute. Conecte Meta ou Google primeiro e so depois siga.",
    pendingSteps: [
      "Use um dos botoes acima para conectar uma fonte real.",
      "Se voce voltar para a tela de anuncios, confirme se a conta apareceu conectada.",
      "Assim que a conexao existir de verdade, esta etapa libera a proxima leitura.",
    ],
    connectedProvidersLabel: "Fontes ja confirmadas",
    successMessage: "Conexao confirmada. Agora sua jornada pode seguir sem sair do fluxo principal.",
    primaryCtaLabel: "Continuar para a leitura",
    secondaryCtaLabel: "Abrir ajuda",
    errors: {
      tenant_not_found:
        "Nao foi possivel identificar sua conta. Faca login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexao ainda nao esta pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Nao conseguimos guardar a conexao agora. Tente novamente em instantes.",
      invalid_state:
        "A conexao voltou sem confirmacao suficiente. Tente iniciar de novo.",
      oauth_denied: "A conexao foi cancelada antes de terminar.",
      token_exchange_failed:
        "Nao foi possivel concluir a conexao agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexao foi recebida, mas ainda nao ficou pronta para seguir.",
      meta_env_missing: "A conexao Meta ainda nao esta pronta neste ambiente.",
      fallback: "Nao foi possivel concluir a conexao agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Vamos abrir sua primeira leitura com honestidade.",
    subtitle:
      "Aqui voce so segue quando quiser. Sem loading encenado e sem te prender em espera falsa.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais avaliados",
      "Leitura pronta para abrir",
    ],
    readyTitle: "Sua primeira leitura ja pode ser aberta",
    readyBody:
      "Ja existe sinal suficiente para mostrar o que merece atencao agora.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, voce ja pode abrir a primeira leitura e ver o que merece atencao.",
    primaryCtaLabel: "Abrir primeira leitura",
    secondaryCtaLabel: "Voltar para conexoes",
  },
} as const;
