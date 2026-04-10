import path from "node:path";
import dotenv from "dotenv";
import {
  evaluateOfficialFlowGateForTenant,
  type OfficialFlowGateResult,
} from "../lib/preview/preview-eligibility";
import { loadInsightContextForTenant } from "../lib/onboarding/insight-context";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });
dotenv.config({ path: path.resolve(__dirname, "..", ".env.vercel.production.local") });

type CheckStatus = "PASS" | "FAIL" | "NAO_EXECUTADO";

type SmokeCheck = {
  key:
    | "unauth_preview_redirect"
    | "active_subscription_goes_dashboard"
    | "no_comparison_not_ready"
    | "comparison_ready_pair_exists";
  status: CheckStatus;
  details: string;
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function getTenantEnv(name: string): { ok: true; value: string } | { ok: false; reason: string } {
  const value = readEnv(name);
  if (!value) {
    return {
      ok: false,
      reason: `env ${name} ausente`,
    };
  }

  return { ok: true, value };
}

function pass(
  key: SmokeCheck["key"],
  details: string
): SmokeCheck {
  return { key, status: "PASS", details };
}

function fail(
  key: SmokeCheck["key"],
  details: string
): SmokeCheck {
  return { key, status: "FAIL", details };
}

function notExecuted(
  key: SmokeCheck["key"],
  details: string
): SmokeCheck {
  return { key, status: "NAO_EXECUTADO", details };
}

function assertGateHasComparisonReady(
  gate: OfficialFlowGateResult,
  expected: boolean
): string | null {
  if (gate.comparisonReady !== expected) {
    return `comparisonReady esperado=${expected} recebido=${gate.comparisonReady}`;
  }
  return null;
}

async function runCheckUnauthPreviewRedirect(appOrigin: string): Promise<SmokeCheck> {
  try {
    const response = await fetch(`${appOrigin}/preview`, {
      method: "GET",
      redirect: "manual",
    });

    const expectedStatuses = new Set([302, 307, 308]);
    const location = response.headers.get("location") || "";

    if (!expectedStatuses.has(response.status)) {
      return fail(
        "unauth_preview_redirect",
        `status inesperado: ${response.status}`
      );
    }

    if (!location.includes("/login?next=%2Fpreview")) {
      return fail(
        "unauth_preview_redirect",
        `location inesperado: ${location || "(vazio)"}`
      );
    }

    return pass(
      "unauth_preview_redirect",
      `status=${response.status} location=${location}`
    );
  } catch (error) {
    return fail(
      "unauth_preview_redirect",
      `erro de rede: ${error instanceof Error ? error.message : "unknown_error"}`
    );
  }
}

async function runCheckActiveSubscriptionGoesDashboard(): Promise<SmokeCheck> {
  const tenant = getTenantEnv("SMOKE_TENANT_ACTIVE_SUBSCRIPTION");
  if (!tenant.ok) {
    return notExecuted("active_subscription_goes_dashboard", tenant.reason);
  }

  try {
    const gate = await evaluateOfficialFlowGateForTenant(tenant.value);

    if (gate.hasActiveSubscription !== true) {
      return fail(
        "active_subscription_goes_dashboard",
        `hasActiveSubscription esperado=true recebido=${gate.hasActiveSubscription}`
      );
    }

    const destination = gate.decision?.destination ?? "null";
    if (destination !== "/dashboard") {
      return fail(
        "active_subscription_goes_dashboard",
        `destination esperado=/dashboard recebido=${destination}`
      );
    }

    return pass(
      "active_subscription_goes_dashboard",
      `tenant=${tenant.value} destination=${destination}`
    );
  } catch (error) {
    return fail(
      "active_subscription_goes_dashboard",
      `erro: ${error instanceof Error ? error.message : "unknown_error"}`
    );
  }
}

async function runCheckNoComparisonNotReady(): Promise<SmokeCheck> {
  const tenant = getTenantEnv("SMOKE_TENANT_NO_COMPARISON");
  if (!tenant.ok) {
    return notExecuted("no_comparison_not_ready", tenant.reason);
  }

  try {
    const insight = await loadInsightContextForTenant(tenant.value);
    if (insight.meaningfulComparisonReady !== false) {
      return fail(
        "no_comparison_not_ready",
        `meaningfulComparisonReady esperado=false recebido=${insight.meaningfulComparisonReady}`
      );
    }

    const gate = await evaluateOfficialFlowGateForTenant(tenant.value);
    const comparisonMismatch = assertGateHasComparisonReady(gate, false);
    if (comparisonMismatch) {
      return fail("no_comparison_not_ready", comparisonMismatch);
    }

    return pass(
      "no_comparison_not_ready",
      `tenant=${tenant.value} comparisonReason=${insight.comparisonReason}`
    );
  } catch (error) {
    return fail(
      "no_comparison_not_ready",
      `erro: ${error instanceof Error ? error.message : "unknown_error"}`
    );
  }
}

async function runCheckComparisonReadyPairExists(): Promise<SmokeCheck> {
  const tenant = getTenantEnv("SMOKE_TENANT_COMPARISON_READY");
  if (!tenant.ok) {
    return notExecuted("comparison_ready_pair_exists", tenant.reason);
  }

  try {
    const insight = await loadInsightContextForTenant(tenant.value);
    if (insight.meaningfulComparisonReady !== true) {
      return fail(
        "comparison_ready_pair_exists",
        `meaningfulComparisonReady esperado=true recebido=${insight.meaningfulComparisonReady}`
      );
    }

    const review = insight.comparisonPair?.review ?? null;
    const best = insight.comparisonPair?.best ?? null;

    if (!review || !best) {
      return fail(
        "comparison_ready_pair_exists",
        "comparisonPair.review/best ausente"
      );
    }

    if (!review.adId || !best.adId || review.adId === best.adId) {
      return fail(
        "comparison_ready_pair_exists",
        `adId invalido para par comparativo (review=${review.adId ?? "null"} best=${best.adId ?? "null"})`
      );
    }

    const gate = await evaluateOfficialFlowGateForTenant(tenant.value);
    const comparisonMismatch = assertGateHasComparisonReady(gate, true);
    if (comparisonMismatch) {
      return fail("comparison_ready_pair_exists", comparisonMismatch);
    }

    return pass(
      "comparison_ready_pair_exists",
      `tenant=${tenant.value} reviewAd=${review.adId} bestAd=${best.adId}`
    );
  } catch (error) {
    return fail(
      "comparison_ready_pair_exists",
      `erro: ${error instanceof Error ? error.message : "unknown_error"}`
    );
  }
}

async function main() {
  const appOrigin = readEnv("APP_ORIGIN") || "http://localhost:3000";

  const checks: SmokeCheck[] = [];
  checks.push(await runCheckUnauthPreviewRedirect(appOrigin));
  checks.push(await runCheckActiveSubscriptionGoesDashboard());
  checks.push(await runCheckNoComparisonNotReady());
  checks.push(await runCheckComparisonReadyPairExists());

  const failures = checks.filter((check) => check.status === "FAIL");
  const report = {
    ok: failures.length === 0,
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
            key: "script_runtime_error",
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

