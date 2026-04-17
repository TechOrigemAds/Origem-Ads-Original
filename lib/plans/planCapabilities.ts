export type PlanCode = "protecao" | "lucro";

export type CapabilityKey =
  | "trial_access"
  | "onboarding_minimal"
  | "tracking_links_enabled"
  | "tracking_table_enabled"
  | "campaign_link_registration_enabled"
  | "whatsapp_basic_tracking_enabled"
  | "basic_radar_enabled"
  | "best_worst_origin_enabled"
  | "basic_decision_signals_enabled"
  | "essential_monitoring_enabled"
  | "money_leak_enabled"
  | "expected_revenue_enabled"
  // Legacy compatibility key: confidence is baseline and should not be treated as commercial differentiation.
  | "confidence_score_enabled"
  | "advanced_origin_reading_enabled"
  | "creative_comparison_enabled"
  | "whatsapp_alerts_enabled"
  | "continuous_recommendations_enabled"
  | "advanced_signal_density_enabled";

export type TenantCapabilities = Record<CapabilityKey, boolean> & {
  max_tracked_links_active: number;
};

export type CapabilityOverrides = Partial<Record<CapabilityKey, boolean>> & {
  max_tracked_links_active?: number | null;
};

export type PlanDefinition = {
  code: PlanCode;
  label: string;
  publicDescription: string;
  bullets: string[];
  capabilities: TenantCapabilities;
};

export const ALL_CAPABILITY_KEYS: CapabilityKey[] = [
  "trial_access",
  "onboarding_minimal",
  "tracking_links_enabled",
  "tracking_table_enabled",
  "campaign_link_registration_enabled",
  "whatsapp_basic_tracking_enabled",
  "basic_radar_enabled",
  "best_worst_origin_enabled",
  "basic_decision_signals_enabled",
  "essential_monitoring_enabled",
  "money_leak_enabled",
  "expected_revenue_enabled",
  "advanced_origin_reading_enabled",
  "creative_comparison_enabled",
  "whatsapp_alerts_enabled",
  "continuous_recommendations_enabled",
  "advanced_signal_density_enabled",
];

const BASE_PROTECAO_CAPABILITIES: TenantCapabilities = {
  trial_access: true,
  onboarding_minimal: true,
  tracking_links_enabled: true,
  tracking_table_enabled: true,
  campaign_link_registration_enabled: true,
  whatsapp_basic_tracking_enabled: true,
  basic_radar_enabled: true,
  best_worst_origin_enabled: true,
  basic_decision_signals_enabled: true,
  essential_monitoring_enabled: true,

  money_leak_enabled: false,
  expected_revenue_enabled: false,
  confidence_score_enabled: true,
  advanced_origin_reading_enabled: false,
  creative_comparison_enabled: false,
  whatsapp_alerts_enabled: false,
  continuous_recommendations_enabled: false,
  advanced_signal_density_enabled: false,

  max_tracked_links_active: 10,
};

const BASE_LUCRO_CAPABILITIES: TenantCapabilities = {
  ...BASE_PROTECAO_CAPABILITIES,
  trial_access: false,
  money_leak_enabled: true,
  expected_revenue_enabled: true,
  advanced_origin_reading_enabled: true,
  creative_comparison_enabled: true,
  whatsapp_alerts_enabled: true,
  continuous_recommendations_enabled: true,
  advanced_signal_density_enabled: true,

  max_tracked_links_active: 30,
};

export const PLAN_DEFINITIONS: Record<PlanCode, PlanDefinition> = {
  protecao: {
    code: "protecao",
    label: "Proteção",
    publicDescription:
      "Para parar desperdício cedo e ver o essencial com clareza.",
    bullets: [
      "Até 10 links rastreáveis ativos",
      "Rastreamento WhatsApp básico",
      "Radar essencial",
      "Melhor e pior origem",
      "O que pausar, ajustar ou aumentar",
      "Acompanhamento do essencial",
    ],
    capabilities: BASE_PROTECAO_CAPABILITIES,
  },

  lucro: {
    code: "lucro",
    label: "Lucro",
    publicDescription:
      "Para decidir com mais profundidade, mais segurança e mais conveniência.",
    bullets: [
      "Até 30 links rastreáveis ativos",
      "Detector de Vazamento",
      "Receita Esperada",
      "Nível de Confiança",
      "Leitura Avançada por Origem",
      "Comparativo de Criativos",
      "Alertas no WhatsApp",
      "Recomendações Contínuas",
    ],
    capabilities: BASE_LUCRO_CAPABILITIES,
  },
};

function normalizePlanCodeCandidate(value: string | null | undefined): PlanCode | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (
    [
      "lucro",
      "growth",
      "pro",
      "premium",
      "plus",
      "profit",
    ].includes(normalized)
  ) {
    return "lucro";
  }

  if (
    [
      "protecao",
      "proteção",
      "starter",
      "basic",
      "entry",
      "start",
    ].includes(normalized)
  ) {
    return "protecao";
  }

  return null;
}

export function isPlanCode(value: string): value is PlanCode {
  return normalizePlanCodeCandidate(value) !== null;
}

export function resolvePlanCode(value: string | null | undefined): PlanCode {
  return normalizePlanCodeCandidate(value) ?? "protecao";
}

export function getPlanDefinition(planCode: PlanCode): PlanDefinition {
  return PLAN_DEFINITIONS[planCode];
}

export function getPlanCapabilities(planCode: PlanCode): TenantCapabilities {
  return PLAN_DEFINITIONS[planCode].capabilities;
}

export function getMaxTrackedLinksActive(planCode: PlanCode): number {
  return getPlanCapabilities(planCode).max_tracked_links_active;
}

export function hasCapability(
  capabilities: Pick<TenantCapabilities, CapabilityKey> | null | undefined,
  capability: CapabilityKey
): boolean {
  if (!capabilities) {
    return false;
  }

  return capabilities[capability] === true;
}

export function listEnabledCapabilities(
  capabilities: Pick<TenantCapabilities, CapabilityKey> | null | undefined
): CapabilityKey[] {
  if (!capabilities) {
    return [];
  }

  return ALL_CAPABILITY_KEYS.filter((key) => capabilities[key] === true);
}

export function normalizeTenantCapabilities(
  planCode: PlanCode,
  overrides?: CapabilityOverrides | null
): TenantCapabilities {
  const base = getPlanCapabilities(planCode);

  if (!overrides) {
    return { ...base };
  }

  const mergedBooleans = ALL_CAPABILITY_KEYS.reduce<Record<CapabilityKey, boolean>>(
    (acc, key) => {
      acc[key] = typeof overrides[key] === "boolean" ? overrides[key]! : base[key];
      return acc;
    },
    {} as Record<CapabilityKey, boolean>
  );

  // Baseline contract: confidence score is never downgraded by plan/override.
  mergedBooleans.confidence_score_enabled = true;

  return {
    ...mergedBooleans,
    max_tracked_links_active:
      typeof overrides.max_tracked_links_active === "number" &&
      overrides.max_tracked_links_active > 0
        ? overrides.max_tracked_links_active
        : base.max_tracked_links_active,
  };
}

export function getUpgradeCapabilities(
  currentPlan: PlanCode,
  targetPlan: PlanCode
): CapabilityKey[] {
  if (currentPlan === targetPlan) {
    return [];
  }

  const current = getPlanCapabilities(currentPlan);
  const target = getPlanCapabilities(targetPlan);

  return ALL_CAPABILITY_KEYS.filter(
    (key) => current[key] === false && target[key] === true
  );
}

export function canAccessPlanFeature(
  planCode: PlanCode,
  capability: CapabilityKey
): boolean {
  return getPlanCapabilities(planCode)[capability] === true;
}
