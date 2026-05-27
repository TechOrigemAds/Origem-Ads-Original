// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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
  attributionRunSecret: string;
  tenantId: string | null;
}): Promise<Response> {
  const { appBaseUrl, attributionRunSecret, tenantId } = params;
  const endpoint = `${trimTrailingSlash(appBaseUrl)}/api/attribution/run`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${attributionRunSecret}`,
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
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
  const attributionRunSecret =
    (Deno.env.get("ATTRIBUTION_RUN_SECRET") ?? "").trim();

  if (!appBaseUrl || !attributionRunSecret) {
    return jsonResponse(
      {
        error: "Missing NEXT_PUBLIC_URL or ATTRIBUTION_RUN_SECRET.",
      },
      500
    );
  }

  const token = (getAuthorizationToken(request) ?? "").trim();
  const apiKeyHeader = request.headers.get("apikey")?.trim() ?? "";

  const hasCredential =
    token.length > 0 || apiKeyHeader.length > 0;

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
      attributionRunSecret,
      tenantId,
    });
  } catch {
    return jsonResponse({ error: "Failed to call canonical attribution endpoint." }, 502);
  }
});


