import { NextRequest, NextResponse } from "next/server";
import { run_attribution_pipeline } from "@/workers/attribution/worker";

export const runtime = "nodejs";

type TriggerPayload = {
  tenant_id?: unknown;
  tenantId?: unknown;
  limit?: unknown;
};

function getBearerToken(request: NextRequest): string | null {
  const authorization = request.headers.get("authorization");

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function parseTenantId(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const tenantId = value.trim();

  if (!tenantId) {
    return null;
  }

  if (!isValidUuid(tenantId)) {
    throw new Error("tenant_id must be a valid UUID.");
  }

  return tenantId;
}

function getSafeLimit(value: unknown): number {
  const parsed = Number(value ?? 1000);

  if (!Number.isFinite(parsed)) {
    return 1000;
  }

  return Math.max(1, Math.min(5000, Math.trunc(parsed)));
}

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const expectedSecret =
    process.env.CRON_SECRET?.trim() ||
    process.env.VERCEL_CRON_SECRET?.trim() ||
    process.env.CONTROL_ROOM_SECRET?.trim() ||
    "";

  if (!expectedSecret) {
    return process.env.NODE_ENV !== "production";
  }

  const bearerToken = getBearerToken(request);
  return bearerToken === expectedSecret;
}

async function executeCron(request: NextRequest, payload?: TriggerPayload) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const queryTenant = request.nextUrl.searchParams.get("tenant_id");
  const queryLimit = request.nextUrl.searchParams.get("limit");

  let tenantId: string | null;

  try {
    tenantId =
      parseTenantId(payload?.tenant_id) ??
      parseTenantId(payload?.tenantId) ??
      parseTenantId(queryTenant);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid tenant_id.",
      },
      { status: 400 }
    );
  }

  const limit = getSafeLimit(payload?.limit ?? queryLimit);

  try {
    const result = await run_attribution_pipeline({
      tenantId,
      limit,
    });

    return NextResponse.json(
      {
        status: "WORKER_LIVE",
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Attribution pipeline failed.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return executeCron(request);
}

export async function POST(request: NextRequest) {
  let payload: TriggerPayload | undefined;

  try {
    payload = (await request.json()) as TriggerPayload;
  } catch {
    payload = undefined;
  }

  return executeCron(request, payload);
}