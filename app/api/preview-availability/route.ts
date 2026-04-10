import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { loadReadingContext } from "@/lib/preview/reading-flow";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

export const runtime = "nodejs";

type PreviewAvailabilityResponse = {
  previewMode: "none" | "partial" | "full";
  canOpenPreview: boolean;
  hasSignals: boolean;
  source: string | null;
  recommendedHref: string;
  recommendedLabel: string;
};

function toAvailability(params: {
  previewMode: "none" | "partial" | "full";
  hasSignals: boolean;
  source: string | null;
}): PreviewAvailabilityResponse {
  const { previewMode, hasSignals, source } = params;

  if (previewMode === "full") {
    return {
      previewMode,
      canOpenPreview: true,
      hasSignals,
      source,
      recommendedHref: "/preview",
      recommendedLabel: "Abrir leitura",
    };
  }

  if (previewMode === "partial") {
    return {
      previewMode,
      canOpenPreview: true,
      hasSignals,
      source,
      recommendedHref: "/preview",
      recommendedLabel: "Abrir leitura inicial",
    };
  }

  if (source === "heuristic") {
    return {
      previewMode,
      canOpenPreview: false,
      hasSignals: false,
      source,
      recommendedHref: "/dashboard/tracking-links/new",
      recommendedLabel: "Continuar ativacao",
    };
  }

  return {
    previewMode,
    canOpenPreview: false,
    hasSignals: false,
    source,
    recommendedHref: "/connect-ads",
    recommendedLabel: "Continuar ativacao",
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  try {
    const reading = await loadReadingContext();
    const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

    return NextResponse.json(
      toAvailability({
        previewMode: flowGate.previewMode,
        hasSignals: reading.signals.length > 0,
        source: reading.source ?? null,
      })
    );
  } catch {
    return NextResponse.json(
      {
        previewMode: "none",
        canOpenPreview: false,
        hasSignals: false,
        source: null,
        recommendedHref: "/connect-ads",
        recommendedLabel: "Continuar ativacao",
      } satisfies PreviewAvailabilityResponse,
      { status: 500 }
    );
  }
}
