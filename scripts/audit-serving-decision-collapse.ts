import path from "node:path";
import dotenv from "dotenv";
import { getSupabaseAdminClient } from "../lib/supabase-admin";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });
dotenv.config({ path: path.resolve(__dirname, "..", ".env.vercel.production.local") });

type NormalizedDecisionCode = "PAUSE" | "ADJUST" | "OBSERVE" | "SCALE";

type TenantDecisionAudit = {
  tenantId: string;
  source: "dashboard" | "ad_signals" | "heuristic";
  insightsCount: number;
  distinctAdIdsCount: number;
  radarZoneDistribution: Record<string, number>;
  potentialGrowthFromRadarZoneCount: number;
  insightTypeDistribution: Record<string, number>;
  rawDecisionValues: string[];
  normalizedDecisionCodes: string[];
  rawDecisionNullCount: number;
  potentialScaleBySemanticRule: number;
  effectiveScaleCount: number;
  hasReviewSignal: boolean;
  hasBestSignal: boolean;
  counts: {
    observe: number;
    scale: number;
    adjust: number;
    pause: number;
  };
  projectedCounts: {
    observe: number;
    scale: number;
    adjust: number;
    pause: number;
  };
  growthRuleAudit: {
    confidenceOrSampleRuleApplied: boolean;
    radarRowsAudited: number;
    scaleRulePassCount: number;
    nearScaleRuleCount: number;
    failBySpendNonPositive: number;
    failBySpendTooHigh: number;
    failByRoiMissingOrLow: number;
    failByRoasMissingOrLow: number;
    failByConfidenceOrSampleInsufficient: number;
    roiNullCount: number;
    roasNullCount: number;
    sourceRowsFromAdProfitRadarLegacy: number;
  };
  projectionRuleAudit: {
    projectionRowsAudited: number;
    projectionPassCount: number;
    projectionFailByMissingOrNonPositive: number;
  };
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function parseLimit(): number {
  const raw = readEnv("AUDIT_LIMIT");
  const parsed = Number(raw || "60");
  if (!Number.isFinite(parsed) || parsed <= 0) return 60;
  return Math.min(Math.floor(parsed), 300);
}

function parseTenantIdsCsv(): string[] {
  const csv = readEnv("AUDIT_TENANT_IDS");
  if (!csv) return [];
  return Array.from(
    new Set(
      csv
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
  );
}

function normalizeDecisionCode(raw: string | null): NormalizedDecisionCode {
  if (raw === "PAUSE" || raw === "ADJUST" || raw === "OBSERVE" || raw === "SCALE") {
    return raw;
  }
  return "OBSERVE";
}

function projectDecisionCodeFromInsight(row: Record<string, unknown>): NormalizedDecisionCode {
  const insightType =
    typeof row.insight_type === "string" ? row.insight_type.trim().toLowerCase() : "";
  const severity = typeof row.severity === "string" ? row.severity.trim().toLowerCase() : "";

  if (insightType === "spendwithoutconversion") return "PAUSE";
  if (insightType === "moneyleak" && severity === "high") return "PAUSE";
  if (insightType === "moneyleak") return "ADJUST";
  if (insightType === "performancedrop") return "ADJUST";
  if (insightType === "scaleopportunity" || insightType === "scale_opportunity") return "SCALE";
  return "OBSERVE";
}

function couldBeScaleBySemanticInsightType(insightType: string): boolean {
  const normalized = insightType.trim().toLowerCase();
  return (
    normalized === "scaleopportunity" ||
    normalized === "scale_opportunity" ||
    normalized === "projectionopportunity" ||
    normalized === "projection_opportunity" ||
    normalized === "growth" ||
    normalized === "winner" ||
    normalized === "outperformer"
  );
}

async function resolveTenantIds(limit: number): Promise<string[]> {
  const explicit = parseTenantIdsCsv();
  if (explicit.length > 0) {
    return explicit.slice(0, limit);
  }

  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("supabase_admin_unavailable");

  const [insightsTenants, adsTenants] = await Promise.all([
    admin.from("ad_insight_feed").select("tenant_id").limit(limit * 8),
    admin.from("ad_profit_radar").select("tenant_id").limit(limit * 8),
  ]);

  if (insightsTenants.error) throw insightsTenants.error;
  if (adsTenants.error) throw adsTenants.error;

  const ids = new Set<string>();
  for (const row of insightsTenants.data ?? []) {
    const tenantId = (row as { tenant_id?: string | null }).tenant_id ?? null;
    if (tenantId) ids.add(tenantId);
  }
  for (const row of adsTenants.data ?? []) {
    const tenantId = (row as { tenant_id?: string | null }).tenant_id ?? null;
    if (tenantId) ids.add(tenantId);
  }

  return Array.from(ids).slice(0, limit);
}

async function auditTenant(tenantId: string): Promise<TenantDecisionAudit> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("supabase_admin_unavailable");

  const [insightsResult, adsResult, growthSourceResult, projectionResult] = await Promise.all([
    admin
      .from("ad_insight_feed")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("generated_at", { ascending: false })
      .limit(60),
    admin
      .from("ad_profit_radar")
      .select("*")
      .eq("tenant_id", tenantId)
      .limit(300),
    admin
      .from("adprofitradar")
      .select("*")
      .eq("tenantid", tenantId)
      .limit(300),
    admin
      .from("ad_profit_projection")
      .select("projected_profit_30d")
      .eq("tenant_id", tenantId)
      .limit(300),
  ]);

  if (insightsResult.error) throw insightsResult.error;
  if (adsResult.error) throw adsResult.error;
  if (growthSourceResult.error) throw growthSourceResult.error;
  if (projectionResult.error) throw projectionResult.error;

  const insightRows = (insightsResult.data ?? []) as Array<Record<string, unknown>>;

  const adRows = (adsResult.data ?? []) as Array<{
    external_ad_id?: string | null;
    radar_zone?: string | null;
    spend_7d?: number | string | null;
    spend?: number | string | null;
    roi?: number | string | null;
    roas?: number | string | null;
    conversions_7d?: number | string | null;
    conversions?: number | string | null;
  }>;
  const projectionRows = (projectionResult.data ?? []) as Array<{
    projected_profit_30d?: number | string | null;
  }>;
  const growthRows = (growthSourceResult.data ?? []) as Array<{
    spend_7d?: number | string | null;
    roi?: number | string | null;
    roas?: number | string | null;
    conversions_7d?: number | string | null;
  }>;

  const distinctAdIds = new Set(
    adRows.map((row) => row.external_ad_id?.trim() ?? "").filter((value) => value.length > 0)
  );
  const radarZoneDistribution: Record<string, number> = {};
  let potentialGrowthFromRadarZoneCount = 0;
  let scaleRulePassCount = 0;
  let nearScaleRuleCount = 0;
  let failBySpendNonPositive = 0;
  let failBySpendTooHigh = 0;
  let failByRoiMissingOrLow = 0;
  let failByRoasMissingOrLow = 0;
  const failByConfidenceOrSampleInsufficient = 0;
  let roiNullCount = 0;
  let roasNullCount = 0;

  const toNumber = (value: unknown): number | null => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const normalized = Number(value.replace(",", "."));
      return Number.isFinite(normalized) ? normalized : null;
    }
    return null;
  };

  for (const row of adRows) {
    const radarZone =
      typeof row.radar_zone === "string" && row.radar_zone.trim().length > 0
        ? row.radar_zone.trim().toLowerCase()
        : "<unknown>";
    radarZoneDistribution[radarZone] = (radarZoneDistribution[radarZone] ?? 0) + 1;
    if (radarZone === "scale_opportunity") {
      potentialGrowthFromRadarZoneCount += 1;
    }

  }

  for (const row of growthRows) {
    const spend7d = toNumber(row.spend_7d);
    const roi = toNumber(row.roi);
    const roas = toNumber(row.roas);
    const conversions7d = toNumber(row.conversions_7d);

    if (roi == null) roiNullCount += 1;
    if (roas == null) roasNullCount += 1;

    const spendPositive = spend7d != null && spend7d > 0;
    const spendBelowThreshold = spend7d != null && spend7d < 200;
    const roiThresholdPass = roi != null && roi > 3;
    const roasThresholdPass = roas != null && roas > 3;

    if (!spendPositive) failBySpendNonPositive += 1;
    if (spendPositive && !spendBelowThreshold) failBySpendTooHigh += 1;
    if (!roiThresholdPass) failByRoiMissingOrLow += 1;
    if (!roasThresholdPass) failByRoasMissingOrLow += 1;

    void conversions7d;

    if (spendPositive && spendBelowThreshold && roiThresholdPass) {
      scaleRulePassCount += 1;
    }

    if (
      spendPositive &&
      spend7d != null &&
      spend7d < 300 &&
      ((roi != null && roi > 2.2) || (roas != null && roas > 2.2))
    ) {
      nearScaleRuleCount += 1;
    }
  }

  let projectionPassCount = 0;
  let projectionFailByMissingOrNonPositive = 0;
  for (const row of projectionRows) {
    const projectedProfit = toNumber(row.projected_profit_30d);
    if (projectedProfit != null && projectedProfit > 0) {
      projectionPassCount += 1;
    } else {
      projectionFailByMissingOrNonPositive += 1;
    }
  }

  const rawDecisionValuesExpanded = insightRows.map((row) => {
      const decision = typeof row.decision === "string" ? row.decision.trim() : "";
      const action = typeof row.action === "string" ? row.action.trim() : "";
      if (decision) return decision;
      if (action) return action;
      return "<null>";
    });

  const insightTypeDistribution: Record<string, number> = {};
  let potentialScaleBySemanticRule = 0;
  for (const row of insightRows) {
    const insightType =
      typeof row.insight_type === "string" && row.insight_type.trim().length > 0
        ? row.insight_type.trim().toLowerCase()
        : "<unknown>";
    insightTypeDistribution[insightType] = (insightTypeDistribution[insightType] ?? 0) + 1;

    if (couldBeScaleBySemanticInsightType(insightType)) {
      potentialScaleBySemanticRule += 1;
    }
  }

  const normalized = rawDecisionValuesExpanded.map((value) =>
    value === "<null>" ? "OBSERVE" : normalizeDecisionCode(value)
  );
  const uniqueNormalized = Array.from(new Set(normalized));
  const uniqueRaw = Array.from(new Set(rawDecisionValuesExpanded));
  const rawDecisionNullCount = rawDecisionValuesExpanded.filter((value) => value === "<null>").length;

  const counts = {
    observe: normalized.filter((value) => value === "OBSERVE").length,
    scale: normalized.filter((value) => value === "SCALE").length,
    adjust: normalized.filter((value) => value === "ADJUST").length,
    pause: normalized.filter((value) => value === "PAUSE").length,
  };
  const hasReviewSignal = counts.pause + counts.adjust > 0;
  const hasBestSignal = counts.scale > 0;
  const projectedNormalized = insightRows.map((row) => projectDecisionCodeFromInsight(row));
  const projectedCounts = {
    observe: projectedNormalized.filter((value) => value === "OBSERVE").length,
    scale: projectedNormalized.filter((value) => value === "SCALE").length,
    adjust: projectedNormalized.filter((value) => value === "ADJUST").length,
    pause: projectedNormalized.filter((value) => value === "PAUSE").length,
  };

  const source: TenantDecisionAudit["source"] =
    insightRows.length > 0 ? "dashboard" : distinctAdIds.size > 0 ? "ad_signals" : "heuristic";

  return {
    tenantId,
    source,
    insightsCount: insightRows.length,
    distinctAdIdsCount: distinctAdIds.size,
    radarZoneDistribution,
    potentialGrowthFromRadarZoneCount,
    insightTypeDistribution,
    rawDecisionValues: uniqueRaw,
    normalizedDecisionCodes: uniqueNormalized,
    rawDecisionNullCount,
    potentialScaleBySemanticRule,
    effectiveScaleCount: counts.scale,
    hasReviewSignal,
    hasBestSignal,
    counts,
    projectedCounts,
    growthRuleAudit: {
      confidenceOrSampleRuleApplied: false,
      radarRowsAudited: adRows.length,
      scaleRulePassCount,
      nearScaleRuleCount,
      failBySpendNonPositive,
      failBySpendTooHigh,
      failByRoiMissingOrLow,
      failByRoasMissingOrLow,
      failByConfidenceOrSampleInsufficient,
      roiNullCount,
      roasNullCount,
      sourceRowsFromAdProfitRadarLegacy: growthRows.length,
    },
    projectionRuleAudit: {
      projectionRowsAudited: projectionRows.length,
      projectionPassCount,
      projectionFailByMissingOrNonPositive,
    },
  };
}

async function main() {
  const limit = parseLimit();
  const tenantIds = await resolveTenantIds(limit);

  const rows: TenantDecisionAudit[] = [];
  const errors: Array<{ tenantId: string; error: string }> = [];

  for (const tenantId of tenantIds) {
    try {
      rows.push(await auditTenant(tenantId));
    } catch (error) {
      const serialized =
        error instanceof Error
          ? error.message
          : (() => {
              try {
                return JSON.stringify(error);
              } catch {
                return String(error);
              }
            })();
      errors.push({
        tenantId,
        error: serialized,
      });
    }
  }

  const rawDecisionDistribution: Record<string, number> = {};
  const normalizedDecisionDistribution: Record<NormalizedDecisionCode, number> = {
    PAUSE: 0,
    ADJUST: 0,
    OBSERVE: 0,
    SCALE: 0,
  };
  const insightTypeDistribution: Record<string, number> = {};
  const radarZoneDistribution: Record<string, number> = {};
  let potentialScaleRowsBySemanticRule = 0;
  let potentialGrowthFromRadarZoneRows = 0;
  let effectiveScaleRows = 0;
  const growthRuleAuditTotals = {
    confidenceOrSampleRuleApplied: false,
    radarRowsAudited: 0,
    scaleRulePassCount: 0,
    nearScaleRuleCount: 0,
    failBySpendNonPositive: 0,
    failBySpendTooHigh: 0,
    failByRoiMissingOrLow: 0,
    failByRoasMissingOrLow: 0,
    failByConfidenceOrSampleInsufficient: 0,
    roiNullCount: 0,
    roasNullCount: 0,
    sourceRowsFromAdProfitRadarLegacy: 0,
  };
  const projectionRuleAuditTotals = {
    projectionRowsAudited: 0,
    projectionPassCount: 0,
    projectionFailByMissingOrNonPositive: 0,
  };
  const projectedNormalizedDecisionDistribution: Record<NormalizedDecisionCode, number> = {
    PAUSE: 0,
    ADJUST: 0,
    OBSERVE: 0,
    SCALE: 0,
  };

  for (const row of rows) {
    rawDecisionDistribution["<null>"] =
      (rawDecisionDistribution["<null>"] || 0) + row.rawDecisionNullCount;
    const nonNullRawValues = row.rawDecisionValues.filter((value) => value !== "<null>");
    for (const value of nonNullRawValues) {
      rawDecisionDistribution[value] = (rawDecisionDistribution[value] || 0) + 1;
    }
    normalizedDecisionDistribution.PAUSE += row.counts.pause;
    normalizedDecisionDistribution.ADJUST += row.counts.adjust;
    normalizedDecisionDistribution.OBSERVE += row.counts.observe;
    normalizedDecisionDistribution.SCALE += row.counts.scale;
    projectedNormalizedDecisionDistribution.PAUSE += row.projectedCounts.pause;
    projectedNormalizedDecisionDistribution.ADJUST += row.projectedCounts.adjust;
    projectedNormalizedDecisionDistribution.OBSERVE += row.projectedCounts.observe;
    projectedNormalizedDecisionDistribution.SCALE += row.projectedCounts.scale;
    potentialScaleRowsBySemanticRule += row.potentialScaleBySemanticRule;
    potentialGrowthFromRadarZoneRows += row.potentialGrowthFromRadarZoneCount;
    effectiveScaleRows += row.effectiveScaleCount;
    growthRuleAuditTotals.radarRowsAudited += row.growthRuleAudit.radarRowsAudited;
    growthRuleAuditTotals.scaleRulePassCount += row.growthRuleAudit.scaleRulePassCount;
    growthRuleAuditTotals.nearScaleRuleCount += row.growthRuleAudit.nearScaleRuleCount;
    growthRuleAuditTotals.failBySpendNonPositive += row.growthRuleAudit.failBySpendNonPositive;
    growthRuleAuditTotals.failBySpendTooHigh += row.growthRuleAudit.failBySpendTooHigh;
    growthRuleAuditTotals.failByRoiMissingOrLow += row.growthRuleAudit.failByRoiMissingOrLow;
    growthRuleAuditTotals.failByRoasMissingOrLow += row.growthRuleAudit.failByRoasMissingOrLow;
    growthRuleAuditTotals.failByConfidenceOrSampleInsufficient +=
      row.growthRuleAudit.failByConfidenceOrSampleInsufficient;
    growthRuleAuditTotals.roiNullCount += row.growthRuleAudit.roiNullCount;
    growthRuleAuditTotals.roasNullCount += row.growthRuleAudit.roasNullCount;
    growthRuleAuditTotals.sourceRowsFromAdProfitRadarLegacy +=
      row.growthRuleAudit.sourceRowsFromAdProfitRadarLegacy;
    projectionRuleAuditTotals.projectionRowsAudited += row.projectionRuleAudit.projectionRowsAudited;
    projectionRuleAuditTotals.projectionPassCount += row.projectionRuleAudit.projectionPassCount;
    projectionRuleAuditTotals.projectionFailByMissingOrNonPositive +=
      row.projectionRuleAudit.projectionFailByMissingOrNonPositive;
    for (const [insightType, count] of Object.entries(row.insightTypeDistribution)) {
      insightTypeDistribution[insightType] = (insightTypeDistribution[insightType] ?? 0) + count;
    }
    for (const [radarZone, count] of Object.entries(row.radarZoneDistribution)) {
      radarZoneDistribution[radarZone] = (radarZoneDistribution[radarZone] ?? 0) + count;
    }
  }

  const totalInsightRowsAudited = rows.reduce((sum, row) => sum + row.insightsCount, 0);
  const decisionNullRows = rows.reduce((sum, row) => sum + row.rawDecisionNullCount, 0);
  const decisionNullPct =
    totalInsightRowsAudited > 0
      ? Number(((decisionNullRows / totalInsightRowsAudited) * 100).toFixed(2))
      : 0;

  const tenantsByDecisionNull = [...rows]
    .sort((a, b) => b.rawDecisionNullCount - a.rawDecisionNullCount)
    .slice(0, 15)
    .map((row) => ({
      tenantId: row.tenantId,
      rawDecisionNullCount: row.rawDecisionNullCount,
      insightsCount: row.insightsCount,
    }));

  const tenantsRiskWithoutGrowth = [...rows]
    .filter((row) => row.hasReviewSignal && !row.hasBestSignal)
    .sort((a, b) => b.counts.pause + b.counts.adjust - (a.counts.pause + a.counts.adjust))
    .slice(0, 15)
    .map((row) => ({
      tenantId: row.tenantId,
      distinctAdIdsCount: row.distinctAdIdsCount,
      riskSignals: row.counts.pause + row.counts.adjust,
      effectiveScaleCount: row.effectiveScaleCount,
      potentialScaleBySemanticRule: row.potentialScaleBySemanticRule,
      source: row.source,
    }));

  const tenantsDistinctWithReviewNoBest = [...rows]
    .filter((row) => row.distinctAdIdsCount >= 2 && row.hasReviewSignal && !row.hasBestSignal)
    .sort((a, b) => b.distinctAdIdsCount - a.distinctAdIdsCount)
    .slice(0, 15)
    .map((row) => ({
      tenantId: row.tenantId,
      distinctAdIdsCount: row.distinctAdIdsCount,
      normalizedDecisionCodes: row.normalizedDecisionCodes,
      insightTypes: Object.keys(row.insightTypeDistribution),
      source: row.source,
    }));

  const tenantsRadarGrowthButNoFeedScale = [...rows]
    .filter((row) => row.potentialGrowthFromRadarZoneCount > 0 && row.effectiveScaleCount === 0)
    .sort((a, b) => b.potentialGrowthFromRadarZoneCount - a.potentialGrowthFromRadarZoneCount)
    .slice(0, 15)
    .map((row) => ({
      tenantId: row.tenantId,
      potentialGrowthFromRadarZoneCount: row.potentialGrowthFromRadarZoneCount,
      effectiveScaleCount: row.effectiveScaleCount,
      insightTypes: Object.keys(row.insightTypeDistribution),
      radarZones: Object.keys(row.radarZoneDistribution),
    }));

  const report = {
    ok: errors.length === 0,
    meta: {
      auditLimit: limit,
      explicitTenantIdsUsed: parseTenantIdsCsv().length > 0,
      tenantsRequested: tenantIds.length,
    },
    totals: {
      tenantsAudited: rows.length,
      tenantsWithInsights: rows.filter((row) => row.insightsCount > 0).length,
      tenantsWithoutInsights: rows.filter((row) => row.insightsCount === 0).length,
      tenantsWithAtLeast2DistinctAdIds: rows.filter((row) => row.distinctAdIdsCount >= 2).length,
      totalInsightRowsAudited,
      decisionNullRows,
      decisionNullPct,
    },
    rawDecisionDistribution,
    insightTypeDistribution,
    radarZoneDistribution,
    normalizedDecisionDistribution,
    projectedNormalizedDecisionDistribution,
    potentialScaleRowsBySemanticRule,
    potentialGrowthFromRadarZoneRows,
    effectiveScaleRows,
    growthRuleAuditTotals,
    projectionRuleAuditTotals,
    topTenantsByDecisionNull: tenantsByDecisionNull,
    tenantsRiskWithoutGrowth,
    tenantsDistinctWithReviewNoBest,
    tenantsRadarGrowthButNoFeedScale,
    tenants: rows,
    errors,
  };

  console.log(JSON.stringify(report, null, 2));

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "unknown_error",
      },
      null,
      2
    )
  );
  process.exit(1);
});
