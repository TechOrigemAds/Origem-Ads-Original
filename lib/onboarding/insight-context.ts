import { buildDashboardOverview, type DashboardOverview } from "@/lib/dashboard/overview";
import { createClient } from "@/lib/supabase/server";
import type { IntegrationStatus } from "@/lib/onboarding/integration-types";
import type { SetupMode } from "@/lib/onboarding/setup-context";
import type { ConfidenceLevel } from "@/lib/onboarding/sync-context";
import type { PrimaryGoal } from "@/lib/onboarding/types";

type DashboardOverviewAdRow = {
  external_ad_id: string | null;
  campaign_id: string | null;
  spend: number | string | null;
  revenue: number | string | null;
  profit: number | string | null;
  roas: number | string | null;
};

type DashboardOverviewInsightRow = {
  external_ad_id: string | null;
  radar_zone: string | null;
  decision: string | null;
  reason: string | null;
};

type IntegrationReadinessRow = {
  has_ad_account: boolean;
  has_pixel: boolean;
  has_whatsapp_sales: boolean;
  has_order_tracking: boolean;
  has_admin_access: boolean;
  integration_status: IntegrationStatus;
};

type InsightDecisionCode = "PAUSE" | "ADJUST" | "OBSERVE" | "SCALE";
type InsightDecisionSource = "dashboard" | "ad_signals" | "heuristic";

export type InsightDecision = {
  id: string;
  decisionCode: InsightDecisionCode;
  decisionLabel: string;
  zoneLabel: string;
  title: string;
  reason: string;
  evidence: string;
  adId: string | null;
  campaignId: string | null;
};

export type InsightContext = {
  goal: PrimaryGoal | null;
  integrationStatus: IntegrationStatus;
  setupMode: SetupMode;
  confidenceLevel: ConfidenceLevel;
  syncStatus: "completed";
  headline: string;
  summary: string;
  trustNote: string;
  nextAction: string;
  decisions: InsightDecision[];
  source: InsightDecisionSource;
};

function inferSetupMode(integrationStatus: IntegrationStatus): SetupMode {
  if (integrationStatus === "ready") {
    return "accelerated";
  }

  if (integrationStatus === "partial") {
    return "guided";
  }

  return "assisted";
}

function inferConfidenceLevel(setupMode: SetupMode): ConfidenceLevel {
  if (setupMode === "accelerated") {
    return "high";
  }

  if (setupMode === "guided") {
    return "medium";
  }

  return "low";
}

function toDecisionLabel(value: InsightDecisionCode): string {
  if (value === "PAUSE") {
    return "Parar";
  }

  if (value === "ADJUST") {
    return "Ajustar";
  }

  if (value === "SCALE") {
    return "Aumentar";
  }

  return "Observar";
}

function toZoneLabel(value: string): string {
  if (value === "money_leak") {
    return "Gastando sem retorno";
  }

  if (value === "losing_money") {
    return "Abaixo do esperado";
  }

  if (value === "scale_opportunity") {
    return "Pronto para crescer";
  }

  if (value === "keep_watching") {
    return "Em observacao";
  }

  return "Leitura inicial";
}

function shortId(value: string | null): string {
  if (!value) {
    return "sem identificador";
  }

  return value.slice(0, 8);
}

function formatCurrency(value: number): string {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

function zonePriority(goal: PrimaryGoal | null, zone: string): number {
  const priorities: Record<string, number> = {
    money_leak: goal === "reduce_waste" ? 0 : 1,
    losing_money: 2,
    scale_opportunity: goal === "scale_profit" || goal === "increase_sales" ? 0 : 3,
    keep_watching: 4,
  };

  return priorities[zone] ?? 10;
}

function buildDashboardDecisionTitle(code: InsightDecisionCode, adId: string | null): string {
  const label = toDecisionLabel(code);
  const suffix = adId ? ` anuncio ${shortId(adId)}` : " agora";
  return `${label}${suffix}`;
}

function buildEvidence(params: {
  spend: number;
  revenue: number;
  profit: number;
  roas: number;
}): string {
  return `${formatCurrency(params.spend)} investidos, ${formatCurrency(params.revenue)} em vendas, ${formatCurrency(params.profit)} de lucro estimado e ROAS ${params.roas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.`;
}

function buildNextActionFromDecision(decision: InsightDecision | null): string {
  if (!decision) {
    return "Abra o dashboard para expandir sua leitura inicial.";
  }

  if (decision.decisionCode === "PAUSE") {
    return "Abra o dashboard e comece pelos anuncios marcados para parar.";
  }

  if (decision.decisionCode === "ADJUST") {
    return "Abra o dashboard e revise primeiro os anuncios marcados para ajustar.";
  }

  if (decision.decisionCode === "SCALE") {
    return "Abra o dashboard e priorize os anuncios marcados para aumentar.";
  }

  return "Abra o dashboard e acompanhe primeiro os anuncios marcados para observar.";
}

function buildDecisionsFromOverview(
  overview: DashboardOverview,
  goal: PrimaryGoal | null
): { source: InsightDecisionSource; decisions: InsightDecision[] } {
  const adById = new Map(overview.ads.map((ad) => [ad.ad_id, ad]));

  if (overview.insights.length > 0) {
    const decisions = [...overview.insights]
      .sort((left, right) => {
        const leftPriority = zonePriority(goal, left.radar_zone);
        const rightPriority = zonePriority(goal, right.radar_zone);

        if (leftPriority !== rightPriority) {
          return leftPriority - rightPriority;
        }

        const leftAd = adById.get(left.ad_id);
        const rightAd = adById.get(right.ad_id);
        return (rightAd?.spend ?? 0) - (leftAd?.spend ?? 0);
      })
      .slice(0, 3)
      .map((insight) => {
        const ad = adById.get(insight.ad_id);
        const decisionCode = (["PAUSE", "ADJUST", "OBSERVE", "SCALE"].includes(insight.decision)
          ? insight.decision
          : "OBSERVE") as InsightDecisionCode;

        return {
          id: insight.ad_id,
          decisionCode,
          decisionLabel: toDecisionLabel(decisionCode),
          zoneLabel: toZoneLabel(insight.radar_zone),
          title: buildDashboardDecisionTitle(decisionCode, insight.ad_id),
          reason: insight.reason || "O sistema encontrou sinal suficiente para colocar este anuncio na fila inicial.",
          evidence: ad
            ? buildEvidence(ad)
            : "Este sinal entrou na fila inicial do dashboard com base na classificacao automatica.",
          adId: insight.ad_id,
          campaignId: ad?.campaign_id ?? null,
        } satisfies InsightDecision;
      });

    return {
      source: "dashboard",
      decisions,
    };
  }

  if (overview.ads.length === 0) {
    return {
      source: "heuristic",
      decisions: [],
    };
  }

  const decisions: InsightDecision[] = [];
  const seen = new Set<string>();
  const sortedByProfit = [...overview.ads].sort((left, right) => left.profit - right.profit);
  const sortedByRoas = [...overview.ads].sort((left, right) => right.roas - left.roas);

  const worstAd = sortedByProfit.find((ad) => ad.spend > 0 && ad.profit < 0) ?? null;
  if (worstAd) {
    decisions.push({
      id: `${worstAd.ad_id}-risk`,
      decisionCode: goal === "reduce_waste" ? "PAUSE" : "ADJUST",
      decisionLabel: toDecisionLabel(goal === "reduce_waste" ? "PAUSE" : "ADJUST"),
      zoneLabel: goal === "reduce_waste" ? "Gastando sem retorno" : "Abaixo do esperado",
      title: buildDashboardDecisionTitle(goal === "reduce_waste" ? "PAUSE" : "ADJUST", worstAd.ad_id),
      reason:
        goal === "reduce_waste"
          ? "Este anuncio ja consome verba com lucro estimado negativo e merece entrar primeiro na fila de corte."
          : "Este anuncio ja pede ajuste antes de receber qualquer aumento de verba.",
      evidence: buildEvidence(worstAd),
      adId: worstAd.ad_id,
      campaignId: worstAd.campaign_id,
    });
    seen.add(worstAd.ad_id);
  }

  const bestAd = sortedByRoas.find((ad) => ad.profit > 0 && ad.roas >= 1.3 && !seen.has(ad.ad_id)) ?? null;
  if (bestAd) {
    decisions.push({
      id: `${bestAd.ad_id}-opportunity`,
      decisionCode: "SCALE",
      decisionLabel: toDecisionLabel("SCALE"),
      zoneLabel: "Pronto para crescer",
      title: buildDashboardDecisionTitle("SCALE", bestAd.ad_id),
      reason: "Entre os anuncios com sinal inicial, este parece o melhor candidato para testar aumento com mais seguranca.",
      evidence: buildEvidence(bestAd),
      adId: bestAd.ad_id,
      campaignId: bestAd.campaign_id,
    });
    seen.add(bestAd.ad_id);
  }

  const watchAd = sortedByRoas.find((ad) => !seen.has(ad.ad_id)) ?? null;
  if (watchAd) {
    decisions.push({
      id: `${watchAd.ad_id}-watch`,
      decisionCode: "OBSERVE",
      decisionLabel: toDecisionLabel("OBSERVE"),
      zoneLabel: "Em observacao",
      title: buildDashboardDecisionTitle("OBSERVE", watchAd.ad_id),
      reason: "Este anuncio ainda precisa de mais contexto antes de entrar em corte ou aumento.",
      evidence: buildEvidence(watchAd),
      adId: watchAd.ad_id,
      campaignId: watchAd.campaign_id,
    });
  }

  return {
    source: "ad_signals",
    decisions: decisions.slice(0, 3),
  };
}

function buildHeuristicDecisions(params: {
  goal: PrimaryGoal | null;
  readiness: IntegrationReadinessRow;
}): InsightDecision[] {
  const { goal, readiness } = params;
  const decisions: InsightDecision[] = [];

  decisions.push({
    id: "initial-focus",
    decisionCode:
      goal === "reduce_waste"
        ? "PAUSE"
        : goal === "increase_sales"
          ? "ADJUST"
          : "OBSERVE",
    decisionLabel: toDecisionLabel(
      goal === "reduce_waste"
        ? "PAUSE"
        : goal === "increase_sales"
          ? "ADJUST"
          : "OBSERVE"
    ),
    zoneLabel: "Leitura inicial",
    title:
      goal === "reduce_waste"
        ? "Parar aumentos antes da validacao"
        : goal === "increase_sales"
          ? "Ajustar o foco para anuncios com venda"
          : "Observar antes de aumentar verba",
    reason:
      goal === "reduce_waste"
        ? "Seu foco inicial e desperdicio. O dashboard deve ser lido primeiro pela zona mais critica."
        : goal === "increase_sales"
          ? "Seu foco inicial e venda. O dashboard deve destacar primeiro o que merece ajuste para gerar resposta."
          : "Seu foco inicial e crescimento com lucro. O dashboard precisa separar melhor risco de oportunidade antes de escalar.",
    evidence: "Esta fila foi montada com base no objetivo que voce escolheu agora ha pouco.",
    adId: null,
    campaignId: null,
  });

  if (!readiness.has_pixel) {
    decisions.push({
      id: "signal-quality",
      decisionCode: "ADJUST",
      decisionLabel: toDecisionLabel("ADJUST"),
      zoneLabel: "Leitura inicial",
      title: "Ajustar a qualidade do sinal depois da leitura",
      reason: "Sem pixel ou CAPI, a leitura inicial fica mais conservadora e precisa ser validada no dashboard.",
      evidence: "Voce ainda nao marcou pixel ou CAPI como pronto.",
      adId: null,
      campaignId: null,
    });
  }

  if (readiness.has_whatsapp_sales) {
    decisions.push({
      id: "whatsapp-watch",
      decisionCode: "OBSERVE",
      decisionLabel: toDecisionLabel("OBSERVE"),
      zoneLabel: "Leitura inicial",
      title: "Observar anuncios que puxam conversa",
      reason: "Como parte das vendas vem por WhatsApp, o dashboard precisa ser lido com mais atencao nos sinais indiretos.",
      evidence: "Voce informou que vende por WhatsApp.",
      adId: null,
      campaignId: null,
    });
  } else if (!readiness.has_ad_account) {
    decisions.push({
      id: "account-ready",
      decisionCode: "OBSERVE",
      decisionLabel: toDecisionLabel("OBSERVE"),
      zoneLabel: "Leitura inicial",
      title: "Observar antes de confiar em aumento",
      reason: "Sem conta principal pronta, o dashboard ainda vai abrir em modo mais cuidadoso.",
      evidence: "Voce ainda nao marcou conta de anuncios ativa.",
      adId: null,
      campaignId: null,
    });
  }

  return decisions.slice(0, 3);
}

async function getDashboardOverviewSnapshot(): Promise<DashboardOverview | null> {
  const supabase = await createClient();

  const [adsResult, insightsResult] = await Promise.all([
    supabase
      .from("ad_profit_radar_v2")
      .select("external_ad_id, campaign_id, spend, revenue_attributed, profit_7d, roas")
      .order("spend", { ascending: false })
      .limit(20),
    supabase
      .from("money_leak_detector_v2")
      .select("external_ad_id, radar_zone, decision, reason")
      .limit(50),
  ]);

  if (adsResult.error || insightsResult.error) {
    return null;
  }

  const ads = ((adsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    external_ad_id: typeof row.external_ad_id === "string" ? row.external_ad_id : null,
    campaign_id: typeof row.campaign_id === "string" ? row.campaign_id : null,
    spend: row.spend ?? null,
    revenue: row.revenue_attributed ?? null,
    profit: row.profit_7d ?? null,
    roas: row.roas ?? null,
  })) as DashboardOverviewAdRow[];

  const insights = ((insightsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    external_ad_id: typeof row.external_ad_id === "string" ? row.external_ad_id : null,
    radar_zone: typeof row.radar_zone === "string" ? row.radar_zone : null,
    decision: typeof row.decision === "string" ? row.decision : null,
    reason: typeof row.reason === "string" ? row.reason : null,
  })) as DashboardOverviewInsightRow[];

  return buildDashboardOverview({ ads, insights });
}

function deriveHeadline(params: {
  source: InsightDecisionSource;
  overview: DashboardOverview | null;
  decisions: InsightDecision[];
}): string {
  const { source, overview, decisions } = params;

  if (source === "dashboard" && overview) {
    return overview.headline.primary;
  }

  if (source === "ad_signals") {
    return decisions.length > 0
      ? `${decisions.length} decisao(oes) iniciais ja apareceram nos seus anuncios`
      : "A primeira leitura ja esta pronta para abrir o dashboard";
  }

  return "Sua primeira fila de decisao ja esta pronta";
}

function deriveSummary(params: {
  source: InsightDecisionSource;
  overview: DashboardOverview | null;
  decisions: InsightDecision[];
  goal: PrimaryGoal | null;
  integrationStatus: IntegrationStatus;
}): string {
  const { source, overview, decisions, goal, integrationStatus } = params;

  if (source === "dashboard" && overview) {
    return overview.headline.secondary || `${decisions.length} decisao(oes) iniciais ja entraram na fila do dashboard.`;
  }

  if (source === "ad_signals" && overview) {
    return `Mesmo antes do classificador completo, o sistema ja separou ${decisions.length} sinal(is) com base em gasto, vendas, lucro estimado e ROAS.`;
  }

  const goalText =
    goal === "reduce_waste"
      ? "proteger caixa"
      : goal === "increase_sales"
        ? "encontrar anuncios com chance de venda"
        : "separar risco de oportunidade";

  return `Esta leitura inicial combina seu objetivo de ${goalText} com o contexto minimo informado e abre o dashboard em modo ${integrationStatus}.`;
}

function deriveTrustNote(params: {
  source: InsightDecisionSource;
  overview: DashboardOverview | null;
  integration: IntegrationReadinessRow;
}): string {
  const { source, overview, integration } = params;

  if (source === "dashboard" && overview) {
    return `Baseado em ${overview.summary.total_ads} anuncio(s) monitorados e ${overview.insights.length} sinal(is) classificados nesta leitura inicial.`;
  }

  if (source === "ad_signals" && overview) {
    return `Baseado em ${overview.summary.total_ads} anuncio(s) com gasto, vendas, lucro estimado e ROAS ja disponiveis.`;
  }

  const signals = [
    integration.has_ad_account ? "conta de anuncios pronta" : null,
    integration.has_pixel ? "pixel ou CAPI" : null,
    integration.has_whatsapp_sales ? "vendas por WhatsApp" : null,
  ].filter(Boolean);

  return signals.length > 0
    ? `Baseado no objetivo escolhido e nos sinais informados: ${signals.join(", ")}. A leitura fica mais precisa conforme seus dados entram.`
    : "Baseado no objetivo escolhido e no contexto minimo informado agora. A leitura fica mais precisa assim que seus dados entram.";
}

function deriveConfidence(params: {
  source: InsightDecisionSource;
  overview: DashboardOverview | null;
  fallback: ConfidenceLevel;
}): ConfidenceLevel {
  const { source, overview, fallback } = params;

  if (source === "dashboard" && overview) {
    if (overview.insights.length >= 3) {
      return "high";
    }

    return "medium";
  }

  if (source === "ad_signals" && overview) {
    return overview.summary.total_ads >= 5 ? "high" : "medium";
  }

  return fallback;
}

export async function getInsightContext(): Promise<InsightContext> {
  const supabase = await createClient();

  const [{ data: goalData }, { data: readinessData }, { data: setupData }, { data: syncData }, overview] =
    await Promise.all([
      supabase.from("business_goals").select("primary_goal").maybeSingle(),
      supabase
        .from("integration_readiness")
        .select(
          "has_ad_account, has_pixel, has_whatsapp_sales, has_order_tracking, has_admin_access, integration_status"
        )
        .maybeSingle(),
      supabase.from("onboarding_setups").select("setup_mode").maybeSingle(),
      supabase
        .from("onboarding_sync_runs")
        .select("sync_status, confidence_level")
        .maybeSingle(),
      getDashboardOverviewSnapshot(),
    ]);

  const goal = (goalData?.primary_goal ?? null) as PrimaryGoal | null;
  const readiness: IntegrationReadinessRow = {
    has_ad_account: Boolean(readinessData?.has_ad_account),
    has_pixel: Boolean(readinessData?.has_pixel),
    has_whatsapp_sales: Boolean(readinessData?.has_whatsapp_sales),
    has_order_tracking: Boolean(readinessData?.has_order_tracking),
    has_admin_access: Boolean(readinessData?.has_admin_access),
    integration_status: (readinessData?.integration_status ?? "not_ready") as IntegrationStatus,
  };
  const setupMode = (setupData?.setup_mode ?? inferSetupMode(readiness.integration_status)) as SetupMode;
  const fallbackConfidence = (syncData?.confidence_level ?? inferConfidenceLevel(setupMode)) as ConfidenceLevel;

  const overviewDecisions = overview
    ? buildDecisionsFromOverview(overview, goal)
    : { source: "heuristic" as InsightDecisionSource, decisions: [] };
  const decisions = overviewDecisions.decisions.length > 0
    ? overviewDecisions.decisions
    : buildHeuristicDecisions({ goal, readiness });
  const source = overviewDecisions.decisions.length > 0 ? overviewDecisions.source : "heuristic";
  const confidenceLevel = deriveConfidence({
    source,
    overview,
    fallback: fallbackConfidence,
  });
  const headline = deriveHeadline({ source, overview, decisions });
  const summary = deriveSummary({
    source,
    overview,
    decisions,
    goal,
    integrationStatus: readiness.integration_status,
  });
  const trustNote = deriveTrustNote({
    source,
    overview,
    integration: readiness,
  });
  const nextAction = buildNextActionFromDecision(decisions[0] ?? null);

  return {
    goal,
    integrationStatus: readiness.integration_status,
    setupMode,
    confidenceLevel,
    syncStatus: "completed",
    headline,
    summary,
    trustNote,
    nextAction,
    decisions,
    source,
  };
}
