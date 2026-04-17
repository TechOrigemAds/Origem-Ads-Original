/* eslint-disable no-console */
const { spawn } = require("child_process");

function parseMode() {
  const modeArg = process.argv.find((arg) => arg.startsWith("--mode="));
  const mode = (modeArg ? modeArg.split("=")[1] : process.env.SMOKE_MODE || "local")
    .trim()
    .toLowerCase();

  if (mode !== "local" && mode !== "homolog") {
    throw new Error(`Invalid mode "${mode}". Use --mode=local or --mode=homolog.`);
  }

  return mode;
}

function getNpmCommand() {
  return "npm";
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(appUrl, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(appUrl, { method: "GET" });
      if (response.status >= 200 && response.status < 500) {
        return;
      }
    } catch {}

    await wait(1000);
  }

  throw new Error(`Local server did not become ready at ${appUrl} within ${timeoutMs}ms.`);
}

async function isServerReady(appUrl) {
  try {
    const response = await fetch(appUrl, { method: "GET" });
    return response.status >= 200 && response.status < 500;
  } catch {
    return false;
  }
}

function runCommand(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env,
      shell: process.platform === "win32",
      cwd: process.cwd(),
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`Command failed: ${command} ${args.join(" ")} (exit ${code})`));
    });
  });
}

async function runLocalGate() {
  const appUrl = process.env.SMOKE_APP_URL || "http://localhost:3000";

  if (await isServerReady(appUrl)) {
    console.log(`Using existing local server at ${appUrl}.`);
    await runCommand("node", ["scripts/run_smoke_tracking_spine.cjs"], {
      ...process.env,
      SMOKE_MODE: "local",
      SMOKE_APP_URL: appUrl,
    });
    await runCommand("npx", ["tsx", "scripts/run-attribution-explanation-read-smoke.ts"], {
      ...process.env,
      APP_ORIGIN: process.env.APP_ORIGIN || appUrl,
      SMOKE_APP_URL: appUrl,
    });
    return;
  }

  const npm = getNpmCommand();
  const devProcess = spawn(npm, ["run", "dev"], {
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
    cwd: process.cwd(),
  });

  try {
    await waitForServer(appUrl, 45000);
    await runCommand("node", ["scripts/run_smoke_tracking_spine.cjs"], {
      ...process.env,
      SMOKE_MODE: "local",
      SMOKE_APP_URL: appUrl,
    });
    await runCommand("npx", ["tsx", "scripts/run-attribution-explanation-read-smoke.ts"], {
      ...process.env,
      APP_ORIGIN: process.env.APP_ORIGIN || appUrl,
      SMOKE_APP_URL: appUrl,
    });
  } finally {
    if (!devProcess.killed) {
      devProcess.kill("SIGTERM");
      await wait(1200);
      if (!devProcess.killed) {
        devProcess.kill("SIGKILL");
      }
    }
  }
}

async function runHomologGate() {
  const appUrl = (process.env.SMOKE_APP_URL || "").trim();

  if (!appUrl) {
    throw new Error("SMOKE_APP_URL is required in homolog mode.");
  }

  if (appUrl.includes("localhost") || appUrl.includes("127.0.0.1")) {
    throw new Error("Homolog mode cannot target localhost. Set SMOKE_APP_URL to the homolog URL.");
  }

  await runCommand("node", ["scripts/run_smoke_tracking_spine.cjs"], {
    ...process.env,
    SMOKE_MODE: "homolog",
  });
  await runCommand("npx", ["tsx", "scripts/run-attribution-explanation-read-smoke.ts"], {
    ...process.env,
    APP_ORIGIN: process.env.APP_ORIGIN || appUrl,
  });
}

async function main() {
  const mode = parseMode();
  console.log(`\n=== tracking spine gate mode: ${mode} ===`);

  if (mode === "local") {
    await runLocalGate();
    return;
  }

  await runHomologGate();
}

main().catch((error) => {
  console.error(`TRACKING_SPINE_GATE_ERROR: ${error.message}`);
  process.exit(1);
});
