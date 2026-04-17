/* eslint-disable no-console */
const { spawn } = require("child_process");

function parseTarget() {
  const arg = process.argv.find((item) => item.startsWith("--target="));
  const target = (arg ? arg.split("=")[1] : "").trim().toLowerCase();

  if (target !== "preview" && target !== "prod") {
    throw new Error('Invalid target. Use "--target=preview" or "--target=prod".');
  }

  return target;
}

function getCronSecret() {
  return (
    process.env.CRON_SECRET ||
    process.env.VERCEL_CRON_SECRET ||
    process.env.CONTROL_ROOM_SECRET ||
    ""
  ).trim();
}

function getVercelAutomationBypassSecret() {
  return (process.env.VERCEL_AUTOMATION_BYPASS_SECRET || "").trim();
}

function resolveSmokeUrl(target) {
  const generic = (process.env.SMOKE_APP_URL || "").trim();
  const preview = (process.env.SMOKE_APP_URL_PREVIEW || "").trim();
  const prod = (process.env.SMOKE_APP_URL_PROD || "").trim();

  if (target === "preview") {
    return preview || generic;
  }

  return prod || generic;
}

function ensureRemoteUrl(url, target) {
  if (!url) {
    throw new Error(
      `Missing smoke URL for ${target}. Set SMOKE_APP_URL_${target.toUpperCase()} or SMOKE_APP_URL.`
    );
  }

  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    throw new Error(
      `Invalid remote smoke URL for ${target}: ${url}. Use a remote preview/prod URL.`
    );
  }
}

function resolveTargetScopedEnv(baseName, target) {
  const suffix = target === "prod" ? "PROD" : "PREVIEW";
  const scopedName = `${baseName}_${suffix}`;
  const scopedValue = (process.env[scopedName] || "").trim();
  if (scopedValue) {
    return { value: scopedValue, source: scopedName };
  }

  const genericValue = (process.env[baseName] || "").trim();
  if (genericValue) {
    return { value: genericValue, source: baseName };
  }

  return { value: "", source: null };
}

function resolveSmokeIdentityEnv(target) {
  const bearer = resolveTargetScopedEnv("SMOKE_BEARER_TOKEN", target);
  const withAttribution = resolveTargetScopedEnv(
    "SMOKE_TRACKING_LINK_WITH_ATTRIBUTION",
    target
  );
  const withoutAttribution = resolveTargetScopedEnv(
    "SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION",
    target
  );

  return {
    bearer,
    withAttribution,
    withoutAttribution,
  };
}

function ensureRequiredSmokeIdentity(params) {
  const { target, identity } = params;

  if (!identity.bearer.value) {
    throw new Error(
      `Missing SMOKE_BEARER_TOKEN for ${target}. Resolution order: SMOKE_BEARER_TOKEN_${target === "prod" ? "PROD" : "PREVIEW"} -> SMOKE_BEARER_TOKEN.`
    );
  }

  if (!identity.withAttribution.value) {
    throw new Error(
      `Missing SMOKE_TRACKING_LINK_WITH_ATTRIBUTION for ${target}. Resolution order: SMOKE_TRACKING_LINK_WITH_ATTRIBUTION_${target === "prod" ? "PROD" : "PREVIEW"} -> SMOKE_TRACKING_LINK_WITH_ATTRIBUTION.`
    );
  }
}

function runHomologGate(url, target, identityEnv) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      SMOKE_MODE: "homolog",
      SMOKE_APP_URL: url,
      SMOKE_TARGET: target,
      APP_ORIGIN: process.env.APP_ORIGIN || url,
      SMOKE_BEARER_TOKEN: identityEnv.bearer.value,
      SMOKE_TRACKING_LINK_WITH_ATTRIBUTION: identityEnv.withAttribution.value,
      ...(identityEnv.withoutAttribution.value
        ? {
            SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION:
              identityEnv.withoutAttribution.value,
          }
        : {}),
    };

    const child = spawn("node", ["scripts/run_smoke_tracking_spine_gate.cjs", "--mode=homolog"], {
      cwd: process.cwd(),
      stdio: "inherit",
      env,
      shell: process.platform === "win32",
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`tracking gate failed for ${target} (exit ${code})`));
    });
  });
}

async function main() {
  const target = parseTarget();
  const smokeUrl = resolveSmokeUrl(target);
  const cronSecret = getCronSecret();
  const bypassSecret = getVercelAutomationBypassSecret();
  const identityEnv = resolveSmokeIdentityEnv(target);

  ensureRemoteUrl(smokeUrl, target);
  ensureRequiredSmokeIdentity({ target, identity: identityEnv });

  if (!cronSecret) {
    throw new Error(
      "Missing cron secret. Set CRON_SECRET, VERCEL_CRON_SECRET, or CONTROL_ROOM_SECRET."
    );
  }

  if (target === "preview" && !bypassSecret) {
    throw new Error(
      "Missing VERCEL_AUTOMATION_BYPASS_SECRET for preview. Protected previews require bypass secret for automation."
    );
  }

  console.log(`\n=== predeploy tracking gate target: ${target} ===`);
  console.log(`SMOKE_APP_URL=${smokeUrl}`);
  console.log("CRON_SECRET_SOURCE=resolved");
  console.log(
    `SMOKE_BEARER_TOKEN_SOURCE=${identityEnv.bearer.source || "missing"} (order: ${target === "prod" ? "SMOKE_BEARER_TOKEN_PROD" : "SMOKE_BEARER_TOKEN_PREVIEW"} -> SMOKE_BEARER_TOKEN)`
  );
  console.log(
    `SMOKE_TRACKING_LINK_WITH_ATTRIBUTION_SOURCE=${identityEnv.withAttribution.source || "missing"} (order: ${target === "prod" ? "SMOKE_TRACKING_LINK_WITH_ATTRIBUTION_PROD" : "SMOKE_TRACKING_LINK_WITH_ATTRIBUTION_PREVIEW"} -> SMOKE_TRACKING_LINK_WITH_ATTRIBUTION)`
  );
  console.log(
    `SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION_SOURCE=${identityEnv.withoutAttribution.source || "not_set"} (order: ${target === "prod" ? "SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION_PROD" : "SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION_PREVIEW"} -> SMOKE_TRACKING_LINK_WITHOUT_ATTRIBUTION)`
  );

  await runHomologGate(smokeUrl, target, identityEnv);
}

main().catch((error) => {
  console.error(`PREDEPLOY_TRACKING_GATE_ERROR: ${error.message}`);
  process.exit(1);
});
