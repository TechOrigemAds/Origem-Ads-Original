import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Encontre o proximo passo sem sair do fluxo",
    subtitle:
      "Abra a tela certa, entenda o que cada area faz e retome a jornada principal com um clique.",
  },
  sections: {
    quickLinksEyebrow: "Atalhos",
    quickLinksTitle: "Vá direto para o que precisa",
    productMapEyebrow: "O que cada tela faz",
    recommendedFlowEyebrow: "Fluxo principal",
  },
  recommendedFlow: {
    steps: [
      "Comece pelo onboarding para entrar no fluxo guiado.",
      "Abra integracoes quando chegar a hora de conectar seus dados.",
      "Continue pela ativacao para preparar a primeira leitura.",
      "Abra o dashboard para decidir o que fazer agora.",
    ],
    primaryCtaLabel: sharedCopy.actions.openOnboarding,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
} as const;
