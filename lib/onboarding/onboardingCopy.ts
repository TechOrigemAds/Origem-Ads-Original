import type { OnboardingStepId } from "@/lib/onboarding/flow";

type StepCopy = {
  title: string;
  subtitle: string;
  description: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
};

type OnboardingGoalFormCopy = {
  primaryGoalLabel: string;
  primaryGoalOptions: {
    scale_profit: string;
    increase_sales: string;
    reduce_waste: string;
  };
  baselineRoasLabel: string;
  targetRoasLabel: string;
  avgOrderValueLabel: string;
  monthlyAdSpendLabel: string;
  submitLabel: string;
  submittingLabel: string;
};

type OnboardingIntegrationFormCopy = {
  title: string;
  description: string;
  checklistLabel: string;
  hasAdAccountLabel: string;
  hasPixelLabel: string;
  hasWhatsappSalesLabel: string;
  hasOrderTrackingLabel: string;
  hasAdminAccessLabel: string;
  submitLabel: string;
  submittingLabel: string;
  statusLabels: {
    not_ready: string;
    partial: string;
    ready: string;
  };
};

type OnboardingSetupFormCopy = {
  diagnosisLabel: string;
  recommendedModeLabel: string;
  modes: {
    assisted: string;
    guided: string;
    accelerated: string;
  };
  goalLabel: string;
  integrationStatusLabel: string;
  recommendedActionsLabel: string;
  submitLabel: string;
  submittingLabel: string;
  statusLabels: {
    not_ready: string;
    partial: string;
    ready: string;
  };
};

type OnboardingSyncFormCopy = {
  diagnosisLabel: string;
  syncModeLabel: string;
  confidenceLabel: string;
  blocksLabel: string;
  submitLabel: string;
  submittingLabel: string;
  modeLabels: {
    assisted: string;
    guided: string;
    accelerated: string;
  };
  confidenceLabels: {
    low: string;
    medium: string;
    high: string;
  };
};

type OnboardingInsightFormCopy = {
  diagnosisLabel: string;
  headlineLabel: string;
  summaryLabel: string;
  decisionsLabel: string;
  nextActionLabel: string;
  confidenceLabel: string;
  trustLabel: string;
  followUpLabel?: string;
  followUpItems?: string[];
  submitLabel: string;
  submittingLabel: string;
  confidenceLabels: {
    low: string;
    medium: string;
    high: string;
  };
};

type OnboardingCopy = {
  common: {
    eyebrow: string;
    legacyCtaLabel: string;
    scaffoldHint: string;
    continueButtonLabel: string;
    entryEyebrow: string;
    entryTitle: string;
    entrySubtitle: string;
    entryPrimaryCtaLabel: string;
    entrySecondaryCtaLabel: string;
    stepLabels: Record<OnboardingStepId, string>;
  };
  goalForm: OnboardingGoalFormCopy;
  integrationForm: OnboardingIntegrationFormCopy;
  setupForm: OnboardingSetupFormCopy;
  syncForm: OnboardingSyncFormCopy;
  insightForm: OnboardingInsightFormCopy;
  steps: Record<OnboardingStepId, StepCopy>;
};

export const onboardingCopyByLocale: Record<"pt" | "en" | "es", OnboardingCopy> = {
  pt: {
    common: {
      eyebrow: "Onboarding guiado",
      legacyCtaLabel: "Abrir integracoes diretas",
      scaffoldHint: "Se precisar de mais contexto tecnico, voce pode abrir as rotas de apoio depois da primeira leitura.",
      continueButtonLabel: "Continuar",
      entryEyebrow: "Onboarding",
      entryTitle: "Veja o que mexer primeiro nos seus anuncios",
      entrySubtitle:
        "Responda o essencial agora e receba sua primeira leitura antes de entrar nos ajustes de apoio.",
      entryPrimaryCtaLabel: "Comecar",
      entrySecondaryCtaLabel: "Abrir integracoes diretas",
      stepLabels: {
        legal: "Termos",
        goal: "Intencao",
        integration: "Contexto",
        setup: "Ativacao",
        sync: "Preparacao",
        insight: "Primeira leitura",
      },
    },
    goalForm: {
      primaryGoalLabel: "O que voce quer resolver primeiro?",
      primaryGoalOptions: {
        scale_profit: "Encontrar onde aumentar",
        increase_sales: "Entender se seus anuncios trazem venda",
        reduce_waste: "Parar desperdicio",
      },
      baselineRoasLabel: "ROAS atual (estimado)",
      targetRoasLabel: "ROAS desejado",
      avgOrderValueLabel: "Ticket medio",
      monthlyAdSpendLabel: "Investimento mensal em anuncios",
      submitLabel: "Continuar",
      submittingLabel: "Salvando...",
    },
    integrationForm: {
      title: "Fonte principal e contexto minimo",
      description:
        "Marque so o que ajuda o Origem Ads a liberar uma primeira leitura plausivel sem te prender em setup pesado.",
      checklistLabel: "Conte o minimo necessario agora",
      hasAdAccountLabel: "Ja tenho conta de anuncios pronta",
      hasPixelLabel: "Ja uso pixel ou CAPI",
      hasWhatsappSalesLabel: "Vendo por WhatsApp",
      hasOrderTrackingLabel: "Tenho algum tracking de pedidos ou vendas",
      hasAdminAccessLabel: "Tenho acesso administrativo para conectar integracoes",
      submitLabel: "Continuar para a leitura",
      submittingLabel: "Salvando...",
      statusLabels: {
        not_ready: "Nao pronto",
        partial: "Parcial",
        ready: "Pronto",
      },
    },
    setupForm: {
      diagnosisLabel: "Apoio para preparar melhor a leitura",
      recommendedModeLabel: "Modo recomendado",
      modes: {
        assisted: "Assistido",
        guided: "Guiado",
        accelerated: "Acelerado",
      },
      goalLabel: "Seu objetivo",
      integrationStatusLabel: "Status das suas integracoes",
      recommendedActionsLabel: "Ajustes extras sugeridos",
      submitLabel: "Abrir primeira leitura",
      submittingLabel: "Salvando...",
      statusLabels: {
        not_ready: "Nao pronto",
        partial: "Parcial",
        ready: "Pronto",
      },
    },
    syncForm: {
      diagnosisLabel: "Preparacao extra da leitura",
      syncModeLabel: "Ritmo da preparacao",
      confidenceLabel: "Nivel inicial de clareza",
      blocksLabel: "O que ganha contexto extra aqui",
      submitLabel: "Abrir primeira leitura",
      submittingLabel: "Iniciando...",
      modeLabels: {
        assisted: "Assistido",
        guided: "Guiado",
        accelerated: "Acelerado",
      },
      confidenceLabels: {
        low: "Baixo",
        medium: "Medio",
        high: "Alto",
      },
    },
    insightForm: {
      diagnosisLabel: "Sua primeira leitura guiada",
      headlineLabel: "O que o sistema encontrou",
      summaryLabel: "O que isso significa",
      decisionsLabel: "Suas primeiras decisoes",
      nextActionLabel: "O que fazer agora",
      confidenceLabel: "Nivel de clareza",
      trustLabel: "Por que confiar minimamente nisso",
      followUpLabel: "Depois desta leitura",
      followUpItems: [
        "Use esta leitura como ponto de partida para o que voce viu hoje.",
        "Abra o dashboard para revisar o que merece aumentar, ajustar, parar ou observar.",
        "Volte depois de novas vendas ou mudancas nas campanhas para comparar o que mudou.",
      ],
      submitLabel: "Abrir dashboard",
      submittingLabel: "Abrindo...",
      confidenceLabels: {
        low: "Baixo",
        medium: "Medio",
        high: "Alto",
      },
    },
    steps: {
      legal: {
        title: "Revisar termos",
        subtitle: "Use esta etapa apenas se quiser confirmar os termos antes de seguir.",
        description:
          "A jornada principal agora comeca pela sua intencao. Esta tela fica como apoio quando voce quiser revisar os termos.",
        primaryCtaLabel: "Continuar",
        secondaryCtaLabel: "Voltar",
      },
      goal: {
        title: "O que voce quer resolver primeiro?",
        subtitle: "Escolha uma direcao para o Origem Ads montar sua primeira leitura.",
        description:
          "Essa resposta ajuda o sistema a decidir onde olhar primeiro sem te prender em configuracao pesada.",
        primaryCtaLabel: "Continuar para integracoes",
        secondaryCtaLabel: "Voltar",
      },
      integration: {
        title: "Fonte principal e contexto minimo",
        subtitle: "Responda so o que ajuda a liberar uma leitura util mais cedo.",
        description:
          "Em vez de abrir setup completo agora, diga o que ja existe na sua operacao e siga para a primeira leitura.",
        primaryCtaLabel: "Continuar para a leitura",
        secondaryCtaLabel: "Voltar",
      },
      setup: {
        title: "Apoio de ativacao",
        subtitle: "Esta etapa virou apoio para quem quer preparar mais contexto antes da leitura.",
        description:
          "Se voce quiser, revise estes ajustes extras. Se nao, siga para a primeira leitura sem ficar preso aqui.",
        primaryCtaLabel: "Abrir primeira leitura",
        secondaryCtaLabel: "Voltar",
      },
      sync: {
        title: "Preparacao extra",
        subtitle: "Use esta rota apenas quando quiser ganhar mais contexto antes de abrir o dashboard.",
        description:
          "O fluxo principal ja nao depende desta etapa. Ela fica como apoio para quem precisa revisar sinais antes da leitura.",
        primaryCtaLabel: "Abrir primeira leitura",
        secondaryCtaLabel: "Voltar",
      },
      insight: {
        title: "Primeira leitura",
        subtitle: "Sua primeira leitura ja esta pronta. Agora use o dashboard para acompanhar o que muda.",
        description:
          "Aqui voce recebe um primeiro ponto de partida plausivel. O dashboard continua separando o que merece aumentar, ajustar, parar ou observar conforme seus sinais mudam.",
        primaryCtaLabel: "Abrir dashboard",
        secondaryCtaLabel: "Voltar",
      },
    },
  },
  en: {
    common: {
      eyebrow: "Guided onboarding",
      legacyCtaLabel: "Use legacy flow (/connect-ads)",
      scaffoldHint: "Scaffold only. Real integrations, sync and legal form are coming in next prompts.",
      continueButtonLabel: "Save and continue",
      entryEyebrow: "Phase 2 scaffold",
      entryTitle: "Guided onboarding foundation is ready",
      entrySubtitle: "New route family /onboarding/* now coexists with legacy activation flow.",
      entryPrimaryCtaLabel: "Start guided flow",
      entrySecondaryCtaLabel: "Keep legacy flow",
      stepLabels: {
        legal: "Legal",
        goal: "Goal",
        integration: "Integration",
        setup: "Setup",
        sync: "Sync",
        insight: "Insight",
      },
    },
    goalForm: {
      primaryGoalLabel: "Primary goal",
      primaryGoalOptions: {
        scale_profit: "Scale profit",
        increase_sales: "Increase sales",
        reduce_waste: "Reduce waste",
      },
      baselineRoasLabel: "Current ROAS (estimated)",
      targetRoasLabel: "Target ROAS",
      avgOrderValueLabel: "Average order value",
      monthlyAdSpendLabel: "Monthly ad spend",
      submitLabel: "Save goal and continue",
      submittingLabel: "Saving...",
    },
    integrationForm: {
      title: "Quick integration diagnosis",
      description:
        "Mark what your operation already has today. This helps Origem Ads adapt setup and initial insight quality.",
      checklistLabel: "What is already ready in your operation",
      hasAdAccountLabel: "I have an active ad account",
      hasPixelLabel: "I have pixel or CAPI configured",
      hasWhatsappSalesLabel: "I sell through WhatsApp",
      hasOrderTrackingLabel: "I have some order or sales tracking",
      hasAdminAccessLabel: "I have admin access to connect integrations",
      submitLabel: "Save integration and continue",
      submittingLabel: "Saving...",
      statusLabels: {
        not_ready: "Not ready",
        partial: "Partial",
        ready: "Ready",
      },
    },
    setupForm: {
      diagnosisLabel: "Recommended activation plan",
      recommendedModeLabel: "Recommended setup mode",
      modes: {
        assisted: "Assisted",
        guided: "Guided",
        accelerated: "Accelerated",
      },
      goalLabel: "Your goal",
      integrationStatusLabel: "Your current readiness",
      recommendedActionsLabel: "Recommended next actions",
      submitLabel: "Confirm setup and continue",
      submittingLabel: "Saving...",
      statusLabels: {
        not_ready: "Not ready",
        partial: "Partial",
        ready: "Ready",
      },
    },
    syncForm: {
      diagnosisLabel: "Initial sync preparation",
      syncModeLabel: "Sync mode",
      confidenceLabel: "Initial confidence level",
      blocksLabel: "Blocks that will be prepared now",
      submitLabel: "Start sync and continue",
      submittingLabel: "Starting...",
      modeLabels: {
        assisted: "Assisted",
        guided: "Guided",
        accelerated: "Accelerated",
      },
      confidenceLabels: {
        low: "Low",
        medium: "Medium",
        high: "High",
      },
    },
    insightForm: {
      diagnosisLabel: "Your first guided insight",
      headlineLabel: "Initial read",
      summaryLabel: "What this means",
      decisionsLabel: "Your first decisions",
      nextActionLabel: "What to do now",
      confidenceLabel: "Initial confidence level",
      trustLabel: "Why trust this",
      submitLabel: "Open dashboard",
      submittingLabel: "Opening...",
      confidenceLabels: {
        low: "Low",
        medium: "Medium",
        high: "High",
      },
    },
    steps: {
      legal: {
        title: "Before you start",
        subtitle: "Mandatory legal checkpoint reserved for guided flow.",
        description: "Full legal screen will be implemented next. Acceptance is already wired in frontend state.",
        primaryCtaLabel: "Legal step",
        secondaryCtaLabel: "Back to entry",
      },
      goal: {
        title: "Define your objective",
        subtitle: "Goal step is ready for dedicated implementation (P10).",
        description: "Objective, baseline and target will be added next. Placeholder keeps navigation and progress active.",
        primaryCtaLabel: "Continue to integration",
        secondaryCtaLabel: "Back to legal",
      },
      integration: {
        title: "Integration diagnosis",
        subtitle: "Let us measure operational readiness before real source connections.",
        description:
          "Complete the checklist so Origem Ads can adapt setup, confidence level and next activation steps.",
        primaryCtaLabel: "Continue to setup",
        secondaryCtaLabel: "Back to goal",
      },
      setup: {
        title: "Activation plan",
        subtitle: "We will adapt setup based on your goal and readiness.",
        description:
          "Origem Ads prepared an initial recommendation so you can start with lower risk and clearer next steps.",
        primaryCtaLabel: "Continue to sync",
        secondaryCtaLabel: "Back to integration",
      },
      sync: {
        title: "Initial synchronization",
        subtitle: "We will prepare your first read based on your activation plan.",
        description:
          "In this step Origem Ads organizes initial context to reduce noise and prepare your first insights.",
        primaryCtaLabel: "Continue to insight",
        secondaryCtaLabel: "Back to setup",
      },
      insight: {
        title: "First insight",
        subtitle: "Your onboarding is complete. Now we deliver the first useful read.",
        description:
          "Origem Ads consolidated goal, readiness, setup and sync to build your first guided insight.",
        primaryCtaLabel: "Open dashboard",
        secondaryCtaLabel: "Back to sync",
      },
    },
  },
  es: {
    common: {
      eyebrow: "Onboarding guiado",
      legacyCtaLabel: "Usar flujo legado (/connect-ads)",
      scaffoldHint: "Solo scaffold. Integraciones, sync y legal completo llegan en los siguientes prompts.",
      continueButtonLabel: "Guardar y continuar",
      entryEyebrow: "Fase 2 scaffold",
      entryTitle: "Base del onboarding guiado lista",
      entrySubtitle: "La familia de rutas /onboarding/* ahora convive con el flujo legado de activacion.",
      entryPrimaryCtaLabel: "Iniciar flujo guiado",
      entrySecondaryCtaLabel: "Mantener flujo legado",
      stepLabels: {
        legal: "Legal",
        goal: "Meta",
        integration: "Integracion",
        setup: "Setup",
        sync: "Sync",
        insight: "Insight",
      },
    },
    goalForm: {
      primaryGoalLabel: "Objetivo principal",
      primaryGoalOptions: {
        scale_profit: "Escalar lucro",
        increase_sales: "Aumentar ventas",
        reduce_waste: "Reducir desperdicio",
      },
      baselineRoasLabel: "ROAS actual (estimado)",
      targetRoasLabel: "ROAS objetivo",
      avgOrderValueLabel: "Ticket medio",
      monthlyAdSpendLabel: "Inversion mensual en anuncios",
      submitLabel: "Guardar objetivo y continuar",
      submittingLabel: "Guardando...",
    },
    integrationForm: {
      title: "Diagnostico rapido de integracion",
      description:
        "Marca lo que tu operacion ya tiene hoy. Esto ayuda a Origem Ads a adaptar setup y la calidad inicial de insights.",
      checklistLabel: "Lo que ya esta listo en tu operacion",
      hasAdAccountLabel: "Tengo cuenta de anuncios activa",
      hasPixelLabel: "Tengo pixel o CAPI configurado",
      hasWhatsappSalesLabel: "Vendo por WhatsApp",
      hasOrderTrackingLabel: "Tengo tracking de pedidos o ventas",
      hasAdminAccessLabel: "Tengo acceso administrativo para conectar integraciones",
      submitLabel: "Guardar integracion y continuar",
      submittingLabel: "Guardando...",
      statusLabels: {
        not_ready: "No listo",
        partial: "Parcial",
        ready: "Listo",
      },
    },
    setupForm: {
      diagnosisLabel: "Plan recomendado para activacion",
      recommendedModeLabel: "Modo de setup recomendado",
      modes: {
        assisted: "Asistido",
        guided: "Guiado",
        accelerated: "Acelerado",
      },
      goalLabel: "Tu objetivo",
      integrationStatusLabel: "Tu readiness actual",
      recommendedActionsLabel: "Proximas acciones recomendadas",
      submitLabel: "Confirmar setup y continuar",
      submittingLabel: "Guardando...",
      statusLabels: {
        not_ready: "No listo",
        partial: "Parcial",
        ready: "Listo",
      },
    },
    syncForm: {
      diagnosisLabel: "Preparacion de la sincronizacion inicial",
      syncModeLabel: "Modo de sync",
      confidenceLabel: "Nivel inicial de confianza",
      blocksLabel: "Bloques que se prepararan ahora",
      submitLabel: "Iniciar sync y continuar",
      submittingLabel: "Iniciando...",
      modeLabels: {
        assisted: "Asistido",
        guided: "Guiado",
        accelerated: "Acelerado",
      },
      confidenceLabels: {
        low: "Bajo",
        medium: "Medio",
        high: "Alto",
      },
    },
    insightForm: {
      diagnosisLabel: "Tu primer insight guiado",
      headlineLabel: "Lectura inicial",
      summaryLabel: "Que significa esto",
      decisionsLabel: "Tus primeras decisiones",
      nextActionLabel: "Que hacer ahora",
      confidenceLabel: "Nivel inicial de confianza",
      trustLabel: "Por que confiar en esto",
      submitLabel: "Abrir dashboard",
      submittingLabel: "Abriendo...",
      confidenceLabels: {
        low: "Bajo",
        medium: "Medio",
        high: "Alto",
      },
    },
    steps: {
      legal: {
        title: "Antes de empezar",
        subtitle: "Checkpoint legal obligatorio reservado para el flujo guiado.",
        description: "La pantalla legal completa sera implementada despues. La aceptacion ya esta preparada en frontend.",
        primaryCtaLabel: "Paso legal",
        secondaryCtaLabel: "Volver al inicio",
      },
      goal: {
        title: "Define tu objetivo",
        subtitle: "El paso de meta ya esta listo para implementacion dedicada (P10).",
        description: "Objetivo, baseline y target seran agregados despues. Este placeholder mantiene progreso y navegacion.",
        primaryCtaLabel: "Continuar a integracion",
        secondaryCtaLabel: "Volver a legal",
      },
      integration: {
        title: "Diagnostico de integracion",
        subtitle: "Midiendo tu preparacion operativa antes de conexiones reales.",
        description:
          "Completa el checklist para que Origem Ads adapte setup, nivel de confianza y siguientes pasos.",
        primaryCtaLabel: "Continuar a setup",
        secondaryCtaLabel: "Volver a meta",
      },
      setup: {
        title: "Plan de activacion",
        subtitle: "Adaptaremos el setup segun tu objetivo y readiness.",
        description:
          "Origem Ads preparo una recomendacion inicial para empezar con menor riesgo y mayor claridad.",
        primaryCtaLabel: "Continuar a sync",
        secondaryCtaLabel: "Volver a integracion",
      },
      sync: {
        title: "Sincronizacion inicial",
        subtitle: "Vamos a preparar tu primera lectura basada en el plan de activacion.",
        description:
          "En esta etapa Origem Ads organiza el contexto inicial para reducir ruido y preparar tus primeros insights.",
        primaryCtaLabel: "Continuar a insight",
        secondaryCtaLabel: "Volver a setup",
      },
      insight: {
        title: "Primer insight",
        subtitle: "Tu onboarding termino. Ahora entregamos la primera lectura util.",
        description:
          "Origem Ads consolido objetivo, readiness, setup y sync para crear tu primer insight guiado.",
        primaryCtaLabel: "Abrir dashboard",
        secondaryCtaLabel: "Volver a sync",
      },
    },
  },
};

export const DEFAULT_ONBOARDING_LOCALE: keyof typeof onboardingCopyByLocale = "pt";

export const onboardingCopy = onboardingCopyByLocale[DEFAULT_ONBOARDING_LOCALE];
