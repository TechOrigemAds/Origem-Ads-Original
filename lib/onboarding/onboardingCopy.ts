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
  steps: Record<OnboardingStepId, StepCopy>;
};

export const onboardingCopyByLocale: Record<"pt" | "en" | "es", OnboardingCopy> = {
  pt: {
    common: {
      eyebrow: "Onboarding guiado",
      legacyCtaLabel: "Usar fluxo legado (/connect-ads)",
      scaffoldHint: "Base scaffold apenas. Integracoes, sync e legal completo entram nos proximos prompts.",
      continueButtonLabel: "Salvar e continuar",
      entryEyebrow: "Fase 2 scaffold",
      entryTitle: "Base do onboarding guiado pronta",
      entrySubtitle: "A familia de rotas /onboarding/* agora convive com o fluxo legado de ativacao.",
      entryPrimaryCtaLabel: "Iniciar fluxo guiado",
      entrySecondaryCtaLabel: "Manter fluxo legado",
      stepLabels: {
        legal: "Legal",
        goal: "Meta",
        integration: "Integracao",
        setup: "Setup",
        sync: "Sync",
        insight: "Insight",
      },
    },
    goalForm: {
      primaryGoalLabel: "Objetivo principal",
      primaryGoalOptions: {
        scale_profit: "Escalar lucro",
        increase_sales: "Aumentar vendas",
        reduce_waste: "Reduzir desperdicio",
      },
      baselineRoasLabel: "ROAS atual (estimado)",
      targetRoasLabel: "ROAS desejado",
      avgOrderValueLabel: "Ticket medio",
      monthlyAdSpendLabel: "Investimento mensal em anuncios",
      submitLabel: "Salvar objetivo e continuar",
      submittingLabel: "Salvando...",
    },
    steps: {
      legal: {
        title: "Antes de comecar",
        subtitle: "Etapa legal obrigatoria reservada para o fluxo guiado.",
        description:
          "A tela legal completa sera implementada no proximo passo. A aceitacao obrigatoria ja esta preparada no estado frontend.",
        primaryCtaLabel: "Etapa legal",
        secondaryCtaLabel: "Voltar para entrada",
      },
      goal: {
        title: "Defina seu objetivo",
        subtitle: "A etapa de meta esta pronta para a implementacao dedicada (P10).",
        description:
          "Aqui vamos capturar objetivo, baseline e alvo. Neste passo, mantemos o placeholder com progresso e navegacao ativos.",
        primaryCtaLabel: "Continuar para integracao",
        secondaryCtaLabel: "Voltar para legal",
      },
      integration: {
        title: "Conecte as fontes de dados",
        subtitle: "A etapa de integracao existe sem chamadas reais nesta fase.",
        description:
          "Nenhuma integracao real e executada aqui. Esta pagina define apenas o contrato estrutural para os proximos prompts.",
        primaryCtaLabel: "Continuar para setup",
        secondaryCtaLabel: "Voltar para meta",
      },
      setup: {
        title: "Configuracao de ativacao",
        subtitle: "Etapa de setup disponivel no fluxo guiado, sem tocar no /setup legado.",
        description:
          "Os detalhes de setup entram no prompt dedicado. Aqui preservamos coexistencia estrutural com o fluxo legado.",
        primaryCtaLabel: "Continuar para sync",
        secondaryCtaLabel: "Voltar para integracao",
      },
      sync: {
        title: "Checkpoint de sincronizacao",
        subtitle: "A fase de sync foi scaffoldada sem disparar jobs reais neste passo.",
        description:
          "O comportamento de sincronizacao permanece intencionalmente stubbed para reduzir risco e preparar os contratos de rota.",
        primaryCtaLabel: "Continuar para insight",
        secondaryCtaLabel: "Voltar para setup",
      },
      insight: {
        title: "Primeiro insight guiado",
        subtitle: "Handoff final preparado para P14 sem impacto no dashboard legado.",
        description:
          "Este e o placeholder final. O prompt futuro substitui por rendering real de insight com contexto de decisao.",
        primaryCtaLabel: "Abrir dashboard",
        secondaryCtaLabel: "Voltar para sync",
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
        title: "Connect data sources",
        subtitle: "Integration step exists without real provider calls in this phase.",
        description: "No real integration is executed now. This page only defines structural contracts.",
        primaryCtaLabel: "Continue to setup",
        secondaryCtaLabel: "Back to goal",
      },
      setup: {
        title: "Activation setup",
        subtitle: "Setup stage is available in guided mode without touching legacy /setup.",
        description: "Detailed setup will be implemented later. Current focus is coexistence with legacy flow.",
        primaryCtaLabel: "Continue to sync",
        secondaryCtaLabel: "Back to integration",
      },
      sync: {
        title: "Sync checkpoint",
        subtitle: "Sync stage is scaffolded and does not trigger real jobs yet.",
        description: "Sync behavior remains stubbed to keep risk low while route contracts are prepared.",
        primaryCtaLabel: "Continue to insight",
        secondaryCtaLabel: "Back to setup",
      },
      insight: {
        title: "First guided insight",
        subtitle: "Final handoff stage ready for P14 without impacting legacy dashboard.",
        description: "This is a final placeholder. Future prompt will replace with real insight rendering.",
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
        title: "Conecta fuentes de datos",
        subtitle: "El paso de integracion existe sin llamadas reales en esta fase.",
        description: "No se ejecuta integracion real ahora. Esta pagina define solo el contrato estructural.",
        primaryCtaLabel: "Continuar a setup",
        secondaryCtaLabel: "Volver a meta",
      },
      setup: {
        title: "Configuracion de activacion",
        subtitle: "El setup guiado esta disponible sin tocar el /setup legado.",
        description: "Los detalles de setup llegan despues. El foco actual es coexistencia con el flujo legado.",
        primaryCtaLabel: "Continuar a sync",
        secondaryCtaLabel: "Volver a integracion",
      },
      sync: {
        title: "Checkpoint de sincronizacion",
        subtitle: "La fase sync esta scaffold y no dispara jobs reales por ahora.",
        description: "El comportamiento sync queda stubbed para reducir riesgo mientras se preparan contratos de ruta.",
        primaryCtaLabel: "Continuar a insight",
        secondaryCtaLabel: "Volver a setup",
      },
      insight: {
        title: "Primer insight guiado",
        subtitle: "Etapa final preparada para P14 sin impacto en el dashboard legado.",
        description: "Placeholder final. Un prompt futuro lo reemplazara por rendering real de insight.",
        primaryCtaLabel: "Abrir dashboard",
        secondaryCtaLabel: "Volver a sync",
      },
    },
  },
};

export const DEFAULT_ONBOARDING_LOCALE: keyof typeof onboardingCopyByLocale = "pt";

export const onboardingCopy = onboardingCopyByLocale[DEFAULT_ONBOARDING_LOCALE];
