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

function runHomologGate(url, target) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      SMOKE_MODE: "homolog",
      SMOKE_APP_URL: url,
      SMOKE_TARGET: target,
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

  ensureRemoteUrl(smokeUrl, target);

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

  await runHomologGate(smokeUrl, target);
}

main().catch((error) => {
  console.error(`PREDEPLOY_TRACKING_GATE_ERROR: ${error.message}`);
  process.exit(1);
});
