export const journeyCopy = {
  setup: {
    eyebrow: "Caminho atualizado",
    title: "O começo agora é criar um link.",
    subtitle:
      "O próximo passo útil não é abrir um painel vazio nem cair em um setup longo. É criar o link que vai colocar seu anúncio, campanha ou canal em circulação e dar base real para a leitura.",
    points: [
      "Crie o primeiro link para começar pelo que é concreto.",
      "Use a library para ver o que já está em circulação e o que ainda pede organização.",
      "Com os links rodando, a leitura passa a mostrar o que ajustar, observar, parar ou escalar.",
    ],
    primaryCtaLabel: "Criar meu primeiro link",
    secondaryCtaLabel: "Ver meus links",
  },
  connectAds: {
    eyebrow: "Conexões como apoio",
    title: "Conecte suas campanhas quando quiser mais contexto.",
    subtitle:
      "As conexões ajudam a enriquecer a leitura, mas não são mais o começo obrigatório da jornada. Primeiro o produto começa pelo link. Depois, se fizer sentido, você conecta fontes para aprofundar.",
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
    readyTitle: "Agora sua leitura pode ganhar mais contexto",
    readyBody:
      "Pelo menos uma fonte já está conectada de verdade. Isso ajuda a enriquecer as próximas leituras sem tirar você do fluxo principal.",
    pendingEyebrow: "Quando fizer sentido",
    pendingTitle: "Conecte uma fonte para enriquecer a leitura",
    pendingBody:
      "Você já pode seguir com a jornada principal pelos links. Quando quiser mais contexto por campanha e conta, conecte Meta ou Google e depois volte para a leitura.",
    pendingSteps: [
      "Use um dos botões acima para conectar uma fonte real.",
      "Depois confirme se a conta apareceu conectada.",
      "Com a conexão pronta, volte para a leitura com mais contexto disponível.",
    ],
    connectedProvidersLabel: "Fontes conectadas",
    successMessage:
      "Conexão confirmada. Agora sua leitura pode seguir com mais contexto.",
    primaryCtaLabel: "Abrir leitura",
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
      oauth_denied: "A conexão foi cancelada antes de terminar.",
      token_exchange_failed:
        "Não foi possível concluir a conexão agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexão foi recebida, mas ainda não ficou pronta para seguir.",
      meta_env_missing: "A conexão Meta ainda não está pronta neste ambiente.",
      fallback: "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Leitura inicial",
    title: "Vamos abrir sua primeira leitura com honestidade.",
    subtitle:
      "Aqui você segue quando quiser. Sem loading encenado, sem espera falsa e sem empurrar você para uma etapa técnica que não é mais o começo do produto.",
    steps: [
      "Links em circulação",
      "Primeiros sinais avaliados",
      "Leitura pronta para abrir",
    ],
    readyTitle: "Sua primeira leitura já pode ser aberta",
    readyBody:
      "Já existe sinal suficiente para mostrar o que merece atenção agora.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Sua leitura inicial pode levar um pouco mais para ficar clara. Mesmo assim, você já pode abrir a leitura e ver o que merece atenção.",
    primaryCtaLabel: "Abrir leitura",
    secondaryCtaLabel: "Ver meus links",
  },
} as const;