// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-service-role-key",
};

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function parseTenantId(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  const tenantId = raw.trim();

  if (!tenantId) {
    return null;
  }

  if (!isValidUuid(tenantId)) {
    throw new Error("tenant_id must be a valid UUID.");
  }

  return tenantId;
}

async function readRequestPayload(request: Request): Promise<Record<string, unknown>> {
  if (request.method !== "POST") {
    return {};
  }

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    return payload && typeof payload === "object" ? payload : {};
  } catch {
    return {};
  }
}

function getAuthorizationToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

async function proxyToCanonical(params: {
  appBaseUrl: string;
  serviceRoleKey: string;
  tenantId: string | null;
}): Promise<Response> {
  const { appBaseUrl, serviceRoleKey, tenantId } = params;
  const endpoint = `${trimTrailingSlash(appBaseUrl)}/api/attribution/run`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-service-role-key": serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({ tenantId }),
  });

  const bodyText = await response.text();
  const contentType = response.headers.get("content-type") || "application/json";

  return new Response(bodyText, {
    status: response.status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": contentType,
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const appBaseUrl = (Deno.env.get("NEXT_PUBLIC_URL") ?? "").trim();
  const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();

  if (!appBaseUrl || !serviceRoleKey) {
    return jsonResponse(
      {
        error: "Missing NEXT_PUBLIC_URL or SUPABASE_SERVICE_ROLE_KEY.",
      },
      500
    );
  }

  const token = (getAuthorizationToken(request) ?? "").trim();
  const serviceRoleHeader = request.headers.get("x-service-role-key")?.trim() ?? "";
  const apiKeyHeader = request.headers.get("apikey")?.trim() ?? "";
  const strictTriggerSecret =
    (Deno.env.get("ATTRIBUTION_FUNCTION_SECRET") ?? "").trim();

  if (strictTriggerSecret) {
    if (token !== strictTriggerSecret) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  }

  const hasCredential =
    token.length > 0 || serviceRoleHeader.length > 0 || apiKeyHeader.length > 0;

  if (!hasCredential) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const payload = await readRequestPayload(request);

  let tenantId: string | null;

  try {
    tenantId =
      parseTenantId(payload.tenant_id) ??
      parseTenantId(payload.tenantId) ??
      parseTenantId(url.searchParams.get("tenant_id"));
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Invalid tenant_id.",
      },
      400
    );
  }

  try {
    return await proxyToCanonical({
      appBaseUrl,
      serviceRoleKey,
      tenantId,
    });
  } catch {
    return jsonResponse({ error: "Failed to call canonical attribution endpoint." }, 502);
  }
});


