const { spawn } = require("node:child_process");
const http = require("node:http");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const HEALTH_INTERVAL_MS = 15000;
const HEALTH_TIMEOUT_MS = 4000;
const MAX_CONSECUTIVE_FAILURES = 3;
const RESTART_DELAY_MS = 1200;

let child = null;
let stopping = false;
let failureCount = 0;
let healthTimer = null;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(
      {
        host: HOST,
        port: PORT,
        path: "/",
        timeout: HEALTH_TIMEOUT_MS,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 500);
      }
    );

    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

function stopHealthMonitor() {
  if (healthTimer) {
    clearInterval(healthTimer);
    healthTimer = null;
  }
}

function startHealthMonitor() {
  stopHealthMonitor();
  healthTimer = setInterval(async () => {
    if (!child || child.killed || stopping) return;

    const ok = await checkHealth();
    if (ok) {
      failureCount = 0;
      return;
    }

    failureCount += 1;
    if (failureCount < MAX_CONSECUTIVE_FAILURES) return;

    failureCount = 0;
    try {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (child && !child.killed) child.kill("SIGKILL");
      }, 1500);
    } catch {}
  }, HEALTH_INTERVAL_MS);
}

function run() {
  if (stopping) return;

  child = spawn(
    "node",
    ["./node_modules/next/dist/bin/next", "dev", "-p", String(PORT), "-H", HOST],
    {
      stdio: "inherit",
      shell: false,
      env: process.env,
    }
  );

  startHealthMonitor();

  child.on("exit", () => {
    stopHealthMonitor();
    if (stopping) return;
    setTimeout(run, RESTART_DELAY_MS);
  });
}

function shutdown() {
  stopping = true;
  stopHealthMonitor();
  if (!child || child.killed) {
    process.exit(0);
    return;
  }

  child.once("exit", () => process.exit(0));
  child.kill("SIGTERM");
  setTimeout(() => {
    if (child && !child.killed) child.kill("SIGKILL");
  }, 1500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

run();
