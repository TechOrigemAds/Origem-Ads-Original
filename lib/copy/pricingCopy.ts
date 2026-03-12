import { sharedCopy } from "@/lib/copy/sharedCopy";

export const pricingCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.plans,
    title: "Escolha o plano certo sem sair do fluxo principal",
    subtitle:
      "Comece pelo que precisa para conectar, ativar e abrir o dashboard com clareza.",
  },
  plans: [
    {
      name: "Starter",
      price: "R$ 200",
      period: "/ mes",
      description: "Para quem quer descobrir o que fazer agora sem complicar a operacao.",
      bullets: [
        "Ate 50 anuncios monitorados",
        "Dashboard com o que fazer agora",
        "Leituras para aumentar, ajustar ou parar",
      ],
      href: "/signup?plan=starter",
      ctaLabel: "Comecar com Starter",
      className: "border-white/10 bg-white/[0.03]",
    },
    {
      name: "Pro",
      price: "R$ 400",
      period: "/ mes",
      description: "Para quem precisa de mais contexto para acompanhar a operacao com seguranca.",
      bullets: [
        "Ate 300 anuncios monitorados",
        "Mais contexto para decidir com seguranca",
        "Historico e alertas para acompanhar a operacao",
      ],
      href: "/signup?plan=pro",
      ctaLabel: "Escolher Pro",
      className: "border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10",
    },
  ],
  shortcuts: {
    eyebrow: sharedCopy.actions.nextStep,
    title: "Mantenha a jornada principal clara",
    subtitle:
      "Se ainda estiver preparando a conta, continue a ativacao. Se os dados ja estao chegando, abra o dashboard.",
    activationCtaLabel: sharedCopy.actions.continueActivation,
    dashboardCtaLabel: sharedCopy.actions.openDashboard,
    helpCtaLabel: "Tirar duvidas",
  },
} as const;
