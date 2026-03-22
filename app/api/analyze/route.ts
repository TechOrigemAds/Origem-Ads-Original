import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import type { SupabaseClient } from "@supabase/supabase-js";

type EngineType = "deterministic" | "heuristic" | "graph" | "neural";

type DecisionPayload = {
  decision: string;
  confidence: number;
  reason: string;
};

type CapabilityRow = {
  capability: string | null;
  is_enabled: boolean | null;
};

type DeterministicRow = {
  decision: string | null;
  confidence: string | null;
  confidence_score: string | number | null;
  reason: string | null;
  test_strength: string | number | null;
  profit_7d: string | number | null;
};

type PredictionRow = {
  action_type: string | null;
  confidence_score: string | number | null;
  predicted_delta_profit: string | number | null;
  prediction_source: string | null;
};

type RadarRow = {
  roi: string | number | null;
  profit_7d: string | number | null;
  investment_7d: string | number | null;
};

function sanitizeRequestForSessionTenant(request: NextRequest): NextRequest {
  const sanitizedUrl = new URL(request.url);
  sanitizedUrl.searchParams.delete("tenant_id");

  const headers = new Headers(request.headers);
  headers.delete("x-tenant-id");

  return new NextRequest(sanitizedUrl.toString(), {
    method: request.method,
    headers,
  });
}

function isSchemaCompatibilityError(code: string | null | undefined): boolean {
  const normalized = (code ?? "").toUpperCase();
  return normalized === "42P01" || normalized === "42703" || normalized === "PGRST204";
}

function toNumber(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeDecision(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase();

  if (raw === "scale" || raw === "scale_campaign") return "SCALE";
  if (raw === "adjust" || raw === "review_campaign") return "ADJUST";
  if (raw === "pause" || raw === "pause_campaign") return "PAUSE";
  if (raw === "observe" || raw === "maintain") return "OBSERVE";

  return "OBSERVE";
}

function normalizeConfidence(value: string | number | null | undefined): number {
  if (typeof value === "number") {
    if (value <= 0) return 0;
    if (value >= 1) return 1;
    return Number(value.toFixed(4));
  }

  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();

    if (lower === "high") return 0.9;
    if (lower === "medium") return 0.6;
    if (lower === "low") return 0.3;

    const numeric = Number(lower);
    if (Number.isFinite(numeric)) {
      if (numeric <= 0) return 0;
      if (numeric >= 1) return 1;
      return Number(numeric.toFixed(4));
    }
  }

  return 0.3;
}

function hasAnyCapability(capabilities: string[], candidates: string[]): boolean {
  return capabilities.some((capability) => candidates.some((candidate) => capability.includes(candidate)));
}

function chooseActiveEngine(capabilities: string[]): EngineType {
  if (hasAnyCapability(capabilities, ["neural"])) return "neural";
  if (hasAnyCapability(capabilities, ["graph"])) return "graph";
  if (hasAnyCapability(capabilities, ["heuristic"])) return "heuristic";
  return "deterministic";
}

async function loadCapabilities(supabase: SupabaseClient, tenantId: string): Promise<{ enabled: string[]; error: string | null }> {
  const { data, error } = await supabase
    .from("tenant_capabilities")
    .select("capability,is_enabled")
    .eq("tenant_id", tenantId)
    .eq("is_enabled", true);

  if (error) {
    if (isSchemaCompatibilityError(error.code)) {
      return { enabled: [], error: null };
    }

    return { enabled: [], error: error.message };
  }

  const enabled = ((data ?? []) as CapabilityRow[])
    .filter((row) => row.is_enabled === true)
    .map((row) => (row.capability ?? "").trim().toLowerCase())
    .filter((value) => value.length > 0);

  return { enabled, error: null };
}

async function resolveFromPredictions(
  supabase: SupabaseClient,
  tenantId: string,
  sourceHint: "neural" | "graph"
): Promise<{ payload: DecisionPayload | null; error: string | null }> {
  const { data, error } = await supabase
    .from("decision_predictions")
    .select("action_type,confidence_score,predicted_delta_profit,prediction_source")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    if (isSchemaCompatibilityError(error.code)) {
      return { payload: null, error: null };
    }

    return { payload: null, error: error.message };
  }

  const rows = (data ?? []) as PredictionRow[];
  const sourceFiltered = rows.filter((row) =>
    (row.prediction_source ?? "").toLowerCase().includes(sourceHint)
  );
  const candidates = sourceFiltered.length > 0 ? sourceFiltered : rows;
  const top = candidates[0] ?? null;

  if (!top) {
    return { payload: null, error: null };
  }

  const delta = toNumber(top.predicted_delta_profit);

  return {
    payload: {
      decision: normalizeDecision(top.action_type),
      confidence: normalizeConfidence(top.confidence_score),
      reason: `Sinal preditivo ativo com impacto estimado de R$ ${delta.toFixed(2)}.`,
    },
    error: null,
  };
}

async function resolveDeterministic(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ payload: DecisionPayload | null; error: string | null }> {
  const { data, error } = await supabase
    .from("ad_decision_engine")
    .select("decision,confidence,confidence_score,reason,test_strength,profit_7d")
    .eq("tenant_id", tenantId)
    .order("test_strength", { ascending: false })
    .order("profit_7d", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isSchemaCompatibilityError(error.code)) {
      return { payload: null, error: null };
    }

    return { payload: null, error: error.message };
  }

  const row = (data ?? null) as DeterministicRow | null;
  if (!row) {
    return { payload: null, error: null };
  }

  return {
    payload: {
      decision: normalizeDecision(row.decision),
      confidence: normalizeConfidence(row.confidence_score ?? row.confidence),
      reason: (row.reason ?? "Leitura deterministica pronta.").trim(),
    },
    error: null,
  };
}

async function resolveHeuristic(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ payload: DecisionPayload; error: string | null }> {
  const { data, error } = await supabase
    .from("ad_profit_radar")
    .select("roi,profit_7d,investment_7d")
    .eq("tenant_id", tenantId)
    .order("investment_7d", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return {
      payload: {
        decision: "OBSERVE",
        confidence: 0.2,
        reason: "Sem dados suficientes para leitura confiavel.",
      },
      error: isSchemaCompatibilityError(error.code) ? null : error.message,
    };
  }

  const row = (data ?? null) as RadarRow | null;

  if (!row) {
    return {
      payload: {
        decision: "OBSERVE",
        confidence: 0.2,
        reason: "Sem sinais suficientes no radar para decidir agora.",
      },
      error: null,
    };
  }

  const roi = toNumber(row.roi);
  const profit = toNumber(row.profit_7d);
  const spend = toNumber(row.investment_7d);

  if (roi >= 2 && profit > 0) {
    return {
      payload: {
        decision: "SCALE",
        confidence: 0.55,
        reason: `ROI ${roi.toFixed(2)} com lucro positivo recente.`,
      },
      error: null,
    };
  }

  if (roi >= 1) {
    return {
      payload: {
        decision: "ADJUST",
        confidence: 0.45,
        reason: `ROI ${roi.toFixed(2)} pede ajuste antes de escalar.`,
      },
      error: null,
    };
  }

  if (spend > 0) {
    return {
      payload: {
        decision: "PAUSE",
        confidence: 0.5,
        reason: `ROI ${roi.toFixed(2)} com sinal de desperdicio no periodo.`,
      },
      error: null,
    };
  }

  return {
    payload: {
      decision: "OBSERVE",
      confidence: 0.3,
      reason: "Sem gasto suficiente para concluir uma acao segura.",
    },
    error: null,
  };
}

export async function GET(request: NextRequest) {
  const authRequest = sanitizeRequestForSessionTenant(request);
  const auth = await requireTenantContext(authRequest);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const capabilitiesResult = await loadCapabilities(supabase, tenantId);
  if (capabilitiesResult.error) {
    return NextResponse.json(
      { error: "Failed to load tenant_capabilities.", details: capabilitiesResult.error },
      { status: 500 }
    );
  }

  const activeEngine = chooseActiveEngine(capabilitiesResult.enabled);

  if (activeEngine === "neural") {
    const neural = await resolveFromPredictions(supabase, tenantId, "neural");
    if (neural.error) {
      return NextResponse.json({ error: "Failed to resolve neural decision.", details: neural.error }, { status: 500 });
    }

    if (neural.payload) {
      return NextResponse.json(neural.payload);
    }
  }

  if (activeEngine === "graph") {
    const graph = await resolveFromPredictions(supabase, tenantId, "graph");
    if (graph.error) {
      return NextResponse.json({ error: "Failed to resolve graph decision.", details: graph.error }, { status: 500 });
    }

    if (graph.payload) {
      return NextResponse.json(graph.payload);
    }
  }

  if (activeEngine === "deterministic" || activeEngine === "graph" || activeEngine === "neural") {
    const deterministic = await resolveDeterministic(supabase, tenantId);
    if (deterministic.error) {
      return NextResponse.json(
        { error: "Failed to resolve deterministic decision.", details: deterministic.error },
        { status: 500 }
      );
    }

    if (deterministic.payload) {
      return NextResponse.json(deterministic.payload);
    }
  }

  const heuristic = await resolveHeuristic(supabase, tenantId);

  if (heuristic.error) {
    return NextResponse.json({
      ...heuristic.payload,
      reason: `${heuristic.payload.reason} (${heuristic.error})`,
    });
  }

  return NextResponse.json(heuristic.payload);
}
