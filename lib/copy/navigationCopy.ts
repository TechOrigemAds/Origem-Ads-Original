import { sharedCopy } from "@/lib/copy/sharedCopy";

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: sharedCopy.brand.subtitle,
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    integrations: sharedCopy.navigation.integrations,
    whatsappLinks: sharedCopy.navigation.whatsappLinks,
    activation: sharedCopy.navigation.activation,
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
    account: sharedCopy.navigation.account,
  },
  helpQuickLinks: {
    dashboard: {
      label: "Abrir dashboard",
      description:
        "Abra o dashboard para revisar o que merece atenção agora.",
    },
    integrations: {
      label: "Abrir integrações",
      description:
        "Conecte Meta ou Google quando precisar atualizar sua leitura.",
    },
    metaFallback: {
      label: "Abrir WhatsApp Links",
      description:
        "Use esta tela para criar, copiar ou excluir os links rastreáveis dos seus anúncios.",
    },
    activation: {
      label: "Continuar ativação",
      description:
        "Volte para a ativação se ainda faltar alguma etapa antes da primeira leitura.",
    },
    onboarding: {
      label: "Abrir primeira leitura",
      description:
        "Abra sua primeira leitura para revisar o primeiro sinal da conta.",
    },
    plans: {
      label: "Ver planos",
      description:
        "Veja os planos quando quiser comparar o que muda na visão completa.",
    },
  },
  helpTopics: [
    {
      title: "Por onde começar",
      description:
        "Se sua conta ainda não abriu a primeira leitura, comece em Ativação e conecte suas campanhas.",
    },
    {
      title: "Se travar na conexão",
      description:
        "Integrações ajuda a conectar fontes e confirmar se a conta apareceu como conectada.",
    },
    {
      title: "Se travar na leitura",
      description:
        "Preview mostra o primeiro sinal. Dashboard aprofunda o que merece atenção.",
    },
  ],
} as const;
