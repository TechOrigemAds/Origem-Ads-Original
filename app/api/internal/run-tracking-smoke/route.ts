import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const execFileAsync = promisify(execFile);

type SmokeCheck = {
  name: string;
  ok: boolean;
  details?: unknown;
};

type SmokeEvidence = {
  executed_at?: string;
  smoke_mode?: string;
  app_url?: string;
  loaded_env_path?: string | null;
  checks?: SmokeCheck[];
  [key: string]: unknown;
};

function isAuthorized(request: Request) {
  const secret = process.env.DECISION_EVAL_SECRET;
  if (!secret) return false;
  return request.headers.get("x-internal-secret") === secret;
}

function normalizeMode(raw: string | null) {
  const normalized = String(raw || "").trim().toLowerCase();
  if (normalized === "homolog") return "homolog";
  if (normalized === "local") return "local";
  return null;
}

function deriveMode(request: Request) {
  const explicit = normalizeMode(new URL(request.url).searchParams.get("mode"));
  if (explicit) return explicit;

  const origin = new URL(request.url).origin.toLowerCase();
  return origin.includes("localhost") || origin.includes("127.0.0.1") ? "local" : "homolog";
}

function truncate(value: string | null | undefined, maxChars = 4000) {
  if (!value) return null;
  const normalized = String(value).trim();
  if (!normalized) return null;
  return normalized.length <= maxChars ? normalized : `${normalized.slice(0, maxChars)}...`;
}

function extractEvidence(stdout: string) {
  const match = stdout.match(/\{\s*"executed_at"[\s\S]*\}\s*$/m);
  if (!match) return null;

  try {
    return JSON.parse(match[0]) as SmokeEvidence;
  } catch {
    return null;
  }
}

function mapSteps(evidence: SmokeEvidence | null) {
  const checks = Array.isArray(evidence?.checks) ? evidence.checks : [];
  return checks.map((check) => ({
    key: check.name,
    status: check.ok ? "PASS" : "FAIL",
    details: check.details ?? null,
  }));
}

function summarize(steps: Array<{ key: string; status: string }>, evidence: SmokeEvidence | null) {
  const passCount = steps.filter((step) => step.status === "PASS").length;
  const failCount = steps.length - passCount;
  const mode = evidence?.smoke_mode ? ` mode=${evidence.smoke_mode}` : "";

  if (steps.length === 0) {
    return `Smoke executado sem checks estruturados.${mode}`;
  }

  return `Smoke executado com ${passCount}/${steps.length} checks PASS e ${failCount} FAIL.${mode}`;
}

async function runTrackingSmoke(appUrl: string, mode: string) {
  const scriptPath = path.join(process.cwd(), "scripts", "run_smoke_tracking_spine.cjs");

  return execFileAsync(process.execPath, [scriptPath], {
    env: {
      ...process.env,
      SMOKE_APP_URL: appUrl,
      SMOKE_MODE: mode,
    },
    maxBuffer: 10 * 1024 * 1024,
    timeout: 55_000,
  });
}

function buildSuccessPayload(
  evidence: SmokeEvidence | null,
  stdout: string,
  stderr: string,
  appUrl: string,
  mode: string
) {
  const steps = mapSteps(evidence);
  const hasFailures = steps.some((step) => step.status !== "PASS");

  return {
    status: hasFailures ? "FAIL" : "PASS",
    executed_at: evidence?.executed_at ?? new Date().toISOString(),
    app_url: evidence?.app_url ?? appUrl,
    smoke_mode: evidence?.smoke_mode ?? mode,
    steps,
    summary: summarize(steps, evidence),
    evidence,
    stdout: truncate(stdout),
    stderr: truncate(stderr),
  };
}

function buildFailurePayload(
  error: unknown,
  stdout: string,
  stderr: string,
  appUrl: string,
  mode: string
) {
  const evidence = extractEvidence(stdout);
  const steps = mapSteps(evidence);
  const message = error instanceof Error ? error.message : "tracking smoke failed";

  return {
    status: "FAIL",
    executed_at: evidence?.executed_at ?? new Date().toISOString(),
    app_url: evidence?.app_url ?? appUrl,
    smoke_mode: evidence?.smoke_mode ?? mode,
    steps,
    summary: steps.length
      ? summarize(steps, evidence)
      : "Smoke falhou antes de produzir checks estruturados.",
    error: message,
    evidence,
    stdout: truncate(stdout),
    stderr: truncate(stderr),
  };
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const origin = new URL(request.url).origin;
  const mode = deriveMode(request);

  try {
    const { stdout, stderr } = await runTrackingSmoke(origin, mode);
    const evidence = extractEvidence(stdout);
    const payload = buildSuccessPayload(evidence, stdout, stderr, origin, mode);
    return NextResponse.json(payload, { status: payload.status === "PASS" ? 200 : 503 });
  } catch (error) {
    const stdout =
      typeof error === "object" && error && "stdout" in error
        ? String((error as { stdout?: string }).stdout || "")
        : "";
    const stderr =
      typeof error === "object" && error && "stderr" in error
        ? String((error as { stderr?: string }).stderr || "")
        : "";
    const payload = buildFailurePayload(error, stdout, stderr, origin, mode);
    return NextResponse.json(payload, { status: 503 });
  }
}