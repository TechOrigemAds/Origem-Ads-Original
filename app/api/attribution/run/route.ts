import { NextRequest, NextResponse } from "next/server";
import { run_attribution_pipeline } from "@/workers/attribution/worker";

export const runtime = "nodejs";

type RunAttributionBody = {
  tenantId?: unknown;
};

type AuthCheck =
  | { ok: true; method: "dedicated-secret" | "basic" | "service-role" }
  | { ok: false; status: number; error: string };

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }

  return "unknown error";
}

function getBearerToken(authHeader: string | null): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function getBasicDecoded(authHeader: string | null): string | null {
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return null;
  }

  const encoded = authHeader.slice("Basic ".length).trim();

  if (!encoded) {
    return null;
  }

  try {
    return Buffer.from(encoded, "base64").toString("utf8");
  } catch {
    return null;
  }
}

function resolveExpectedBasicCredential(): string | null {
  const composed = process.env.ATTRIBUTION_RUN_BASIC_AUTH?.trim();

  if (composed && composed.length > 0) {
    return composed;
  }

  const user = process.env.ATTRIBUTION_RUN_BASIC_USER?.trim();
  const pass = process.env.ATTRIBUTION_RUN_BASIC_PASSWORD?.trim();

  if (!user || !pass) {
    return null;
  }

  return `${user}:${pass}`;
}

function authorizeRequest(request: NextRequest): AuthCheck {
  const attributionRunSecret = process.env.ATTRIBUTION_RUN_SECRET?.trim() ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const authHeader = request.headers.get("authorization");
  const serviceRoleHeader = request.headers.get("x-service-role-key")?.trim() ?? "";
  const bearerToken = getBearerToken(authHeader) ?? "";

  if (attributionRunSecret.length > 0 && bearerToken === attributionRunSecret) {
    return { ok: true, method: "dedicated-secret" };
  }

  const expectedBasicCredential = resolveExpectedBasicCredential();
  const basicDecoded = getBasicDecoded(authHeader) ?? "";

  if (expectedBasicCredential && basicDecoded === expectedBasicCredential) {
    return { ok: true, method: "basic" };
  }

  // Temporary legacy compatibility for Phase A. Remove service-role HTTP auth in Fase B.
  if (serviceRoleKey.length > 0) {
    if (serviceRoleHeader === serviceRoleKey || bearerToken === serviceRoleKey) {
      return { ok: true, method: "service-role" };
    }
  }

  if (attributionRunSecret.length === 0 && serviceRoleKey.length === 0 && !expectedBasicCredential) {
    return {
      ok: false,
      status: 500,
      error:
        "Route auth is not configured. Define ATTRIBUTION_RUN_SECRET, basic auth env vars, or legacy service-role auth.",
    };
  }

  return {
    ok: false,
    status: 401,
    error: "Unauthorized",
  };
}

export async function POST(request: NextRequest) {
  const auth = authorizeRequest(request);

  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: RunAttributionBody;

  try {
    body = (await request.json()) as RunAttributionBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";

  if (!tenantId) {
    return NextResponse.json(
      { error: "tenantId is required in body as a non-empty string." },
      { status: 400 }
    );
  }

  try {
    const result = await run_attribution_pipeline({
      tenantId,
    });

    return NextResponse.json(
      {
        resolved: result.resolved,
        inserted: result.inserted,
        skipped: result.skipped,
        refreshed: result.refreshed,
        refreshError: result.refreshError,
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to run attribution pipeline.",
        details: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
