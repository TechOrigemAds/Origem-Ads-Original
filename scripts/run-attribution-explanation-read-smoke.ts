import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "NAO_EXECUTADO";

type SmokeCheck = {
  key: "with_attribution_explanation_resolves" | "without_attribution_contract_stable";
  status: CheckStatus;
  details: string;
};

type TrackingLinkDetailResponse = {
  latest_attribution?: Record<string, unknown> | null;
  decision_context?: {
    action: string | null;
    decision: string | null;
    explanation: string | null;
    confidence_score: number | null;
  } | null;
  error?: string;
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function pass(key: SmokeCheck["key"], details: string): SmokeCheck {
  return { key, status: "PASS", details };
}

function fail(key: SmokeCheck["key"], details: string): SmokeCheck {
  return { key, status: "FAIL", details };
}

function notExecuted(key: SmokeCheck["key"], details: string): SmokeCheck {
  return { key, status: "NAO_EXECUTADO", details };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function fetchTrackingLinkDetail(params: {
  appOrigin: string;
  bearerToken: string;
  trackingLinkId: string;
}): Promise<{
  status: number;
  payload: TrackingLinkDetailResponse | null;
  error: string | null;
}> {
  try {
    const response = await fetch(
      `${params.appOrigin}/api/tracking-links/${params.trackingLinkId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${params.bearerToken}`,
        },
        cache: "no-store",
      }
    );

    const payload = (await response.json().catch(() => null)) as
      | TrackingLinkDetailResponse
      | null;

    return {
      status: response.status,
      payload,
      error: null,
    };
  } catch (error) {
    return {
      status: 0,
      payload: null,
      error: error instanceof Error ? error.message : "unknown_error",
    };
  }
}

async function runWithAttributionCheck(params: {
  appOrigin: string;
  bearerToken: string;
  trackingLinkId: string;
}): Promise<SmokeCheck> {
  const detail = await fetchTrackingLinkDetail(params);

  if (detail.error) {
    return fail(
      "with_attribution_explanation_resolves",
      `network_error=${detail.error}`
    );
  }

  if (detail.status !== 200 || !detail.payload) {
    return fail(
      "with_attribution_explanation_resolves",
      `status=${detail.status} payload_missing=true`
    );
  }

  const context = detail.payload.decision_context;
  const latestAttribution = detail.payload.latest_attribution;

  if (!latestAttribution) {
    return fail(
      "with_attribution_explanation_resolves",
      "latest_attribution ausente no caso WITH_ATTRIBUTION"
    );
  }

  if (!context) {
    return fail(
      "with_attribution_explanation_resolves",
      "decision_context ausente no caso WITH_ATTRIBUTION"
    );
  }

  if (!isFiniteNumber(context.confidence_score)) {
    return fail(
      "with_attribution_explanation_resolves",
      `confidence_score invalido: ${String(context.confidence_score)}`
    );
  }

  const explanation = asText(context.explanation);
  if (!explanation) {
    return fail(
      "with_attribution_explanation_resolves",
      "explanation vazia; fallback de leitura nao resolveu"
    );
  }

  return pass(
    "with_attribution_explanation_resolves",
    `status=200 confidence_score=${context.confidence_score} explanation="${explanation}"`
  );
}

async function runWithoutAttributionCheck(params: {
  appOrigin: string;
  bearerToken: string;
  trackingLinkId: string;
}): Promise<SmokeCheck> {
  const detail = await fetchTrackingLinkDetail(params);

  if (detail.error) {
    return fail(
      "without_attribution_contract_stable",
      `network_error=${detail.error}`
    );
  }

  if (detail.status !== 200 || !detail.payload) {
    return fail(
      "without_attribution_contract_stable",
      `status=${detail.status} payload_missing=true`
    );
  }

  const context = detail.payload.decision_context;
  if (context === null || context === undefined) {
    return pass(
      "without_attribution_contract_stable",
      "status=200 decision_context=null (contrato estavel)"
    );
  }

  const hasShape =
    "action" in context &&
    "decision" in context &&
    "explanation" in context &&
    "confidence_score" in context;

  if (!hasShape) {
    return fail(
      "without_attribution_contract_stable",
      "decision_context presente com shape invalido"
    );
  }

  return pass(
    "without_attribution_contract_stable",
    `status=200 decision_context_object confidence_score=${String(
      context.confidence_score
    )}`
  );
}

async function main() {
  const appOrigin = readEnv("APP_ORIGIN") || "http://localhost:3000";
  const bearerToken = readEnv("SMOKE_BEARER_TOKEN");
  const withAttributionId = readEnv("SMOKE_TRACKING_LINK_WITH_ATTRIBUTION");
  const withoutAttributionId = readEnv("SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION");

  const failures: SmokeCheck[] = [];
  const checks: SmokeCheck[] = [];

  if (!bearerToken) {
    checks.push(
      fail(
        "with_attribution_explanation_resolves",
        "env SMOKE_BEARER_TOKEN ausente"
      )
    );
  } else if (!withAttributionId) {
    checks.push(
      fail(
        "with_attribution_explanation_resolves",
        "env SMOKE_TRACKING_LINK_WITH_ATTRIBUTION ausente"
      )
    );
  } else {
    checks.push(
      await runWithAttributionCheck({
        appOrigin,
        bearerToken,
        trackingLinkId: withAttributionId,
      })
    );
  }

  if (!withoutAttributionId) {
    checks.push(
      notExecuted(
        "without_attribution_contract_stable",
        "env SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION ausente"
      )
    );
  } else if (!bearerToken) {
    checks.push(
      fail(
        "without_attribution_contract_stable",
        "env SMOKE_BEARER_TOKEN ausente"
      )
    );
  } else {
    checks.push(
      await runWithoutAttributionCheck({
        appOrigin,
        bearerToken,
        trackingLinkId: withoutAttributionId,
      })
    );
  }

  for (const check of checks) {
    if (check.status === "FAIL") failures.push(check);
  }

  const report = {
    ok: failures.length === 0,
    appOrigin,
    checks,
    failures,
  };

  console.log(JSON.stringify(report, null, 2));

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        checks: [],
        failures: [
          {
            key: "with_attribution_explanation_resolves",
            status: "FAIL",
            details: error instanceof Error ? error.message : "unknown_error",
          },
        ],
      },
      null,
      2
    )
  );
  process.exit(1);
});
