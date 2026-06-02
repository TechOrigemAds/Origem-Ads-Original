import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";

type Check = { name: string; ok: boolean; detail?: string };
type FetchInput = RequestInfo | URL;

const checks: Check[] = [];
const appSecret = "test-real-app-secret";
const fullTenantId = "00000000-0000-4000-8000-000000000001";
const fullPhoneNumberId = "phone_test_123";
const messageText = "OA-ABCDE venda 120";

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function sign(body: string) {
  return `sha256=${createHmac("sha256", appSecret).update(body, "utf8").digest("hex")}`;
}

function req(body: string, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/webhooks/whatsapp", {
    method: "POST",
    headers,
    body,
  });
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "waba_test",
        changes: [
          {
            value: {
              messaging_product: "whatsapp",
              metadata: {
                phone_number_id: fullPhoneNumberId,
                display_phone_number: "+5500000000000",
              },
              messages: [
                {
                  from: "5500000000000",
                  id: "wamid.test",
                  text: { body: messageText },
                  type: "text",
                },
              ],
            },
            field: "messages",
          },
        ],
      },
    ],
    ...overrides,
  };
}

function payloadText(payload: unknown) {
  return JSON.stringify(payload);
}

function installSupabaseFetchMock() {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: FetchInput) => {
    const url = String(input);

    if (url.includes("/rest/v1/whatsapp_phone_number_mappings")) {
      return new Response(
        JSON.stringify([
          {
            id: "00000000-0000-4000-8000-000000000201",
            tenant_id: fullTenantId,
            sales_source_id: "00000000-0000-4000-8000-000000000101",
            phone_number_id: fullPhoneNumberId,
            business_account_id: "waba_test",
            status: "active",
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (url.includes("/rest/v1/sales_sources")) {
      return new Response(
        JSON.stringify({
          id: "00000000-0000-4000-8000-000000000101",
          tenant_id: fullTenantId,
          provider: "whatsapp_assistant",
          status: "active",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "unexpected_fetch" }), { status: 500 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

function hasLeak(text: string) {
  return (
    text.includes(appSecret) ||
    text.includes(fullTenantId) ||
    text.includes(fullPhoneNumberId) ||
    text.includes(messageText) ||
    text.includes("5500000000000") ||
    text.includes("raw body")
  );
}

async function readText(response: Response) {
  return { status: response.status, text: await response.text() };
}

async function run() {
  const originalAppSecret = process.env.WHATSAPP_APP_SECRET;
  const originalVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const originalNextSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const restoreFetch = installSupabaseFetchMock();
  const { GET, POST } = await import("../app/api/webhooks/whatsapp/route");

  try {
    const body = payloadText(validPayload());

    delete process.env.WHATSAPP_APP_SECRET;
    const noSecret = await readText(
      await POST(req(body, { "content-type": "application/json", "x-hub-signature-256": sign(body) }))
    );
    addCheck("post_no_app_secret", noSecret.status === 503 && noSecret.text.includes("whatsapp_app_secret_not_configured"), noSecret.text);

    process.env.WHATSAPP_APP_SECRET = appSecret;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const invalidContentType = await readText(await POST(req(body, { "content-type": "text/plain" })));
    addCheck("post_invalid_content_type", invalidContentType.status === 415 && invalidContentType.text.includes("unsupported_content_type"), invalidContentType.text);

    const largeBody = "a".repeat(512 * 1024 + 1);
    const tooLarge = await readText(await POST(req(largeBody, { "content-type": "application/json" })));
    addCheck("post_payload_too_large", tooLarge.status === 413 && tooLarge.text.includes("payload_too_large"), tooLarge.text);

    const missingSignature = await readText(await POST(req(body, { "content-type": "application/json" })));
    addCheck("post_missing_signature", missingSignature.status === 401 && missingSignature.text.includes("missing_signature"), missingSignature.text);

    const invalidSignature = await readText(
      await POST(req(body, { "content-type": "application/json", "x-hub-signature-256": "sha256=bad" }))
    );
    addCheck("post_invalid_signature", invalidSignature.status === 401 && invalidSignature.text.includes("invalid_signature"), invalidSignature.text);

    const invalidJsonBody = "{invalid";
    const invalidJson = await readText(
      await POST(req(invalidJsonBody, { "content-type": "application/json", "x-hub-signature-256": sign(invalidJsonBody) }))
    );
    addCheck("post_signature_before_json_parse", invalidJson.status === 400 && invalidJson.text.includes("invalid_json"), invalidJson.text);

    const tenantPayload = payloadText(validPayload({ nested: { tenant_id: "forbidden" } }));
    const tenantKey = await readText(
      await POST(req(tenantPayload, { "content-type": "application/json", "x-hub-signature-256": sign(tenantPayload) }))
    );
    addCheck("post_tenant_key_forbidden", tenantKey.status === 400 && tenantKey.text.includes("tenant_key_not_allowed"), tenantKey.text);

    const invalidStructureBody = payloadText({ object: "wrong" });
    const invalidStructure = await readText(
      await POST(req(invalidStructureBody, { "content-type": "application/json", "x-hub-signature-256": sign(invalidStructureBody) }))
    );
    addCheck("post_invalid_structure", invalidStructure.status === 400 && invalidStructure.text.includes("invalid_payload_structure"), invalidStructure.text);

    const missingPhoneBody = payloadText({
      object: "whatsapp_business_account",
      entry: [{ id: "waba_test", changes: [{ value: { messaging_product: "whatsapp", metadata: {} } }] }],
    });
    const missingPhone = await readText(
      await POST(req(missingPhoneBody, { "content-type": "application/json", "x-hub-signature-256": sign(missingPhoneBody) }))
    );
    addCheck("post_missing_phone_number_id", missingPhone.status === 400 && missingPhone.text.includes("whatsapp_mapping_phone_number_missing"), missingPhone.text);

    delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED;
    const noDryRunFlags = await readText(
      await POST(req(body, { "content-type": "application/json", "x-hub-signature-256": sign(body) }))
    );
    addCheck("post_no_dry_run_flags", noDryRunFlags.status === 200 && noDryRunFlags.text.includes("\"tenantResolved\":true"), noDryRunFlags.text);

    const securityTexts = [
      noSecret.text,
      invalidContentType.text,
      tooLarge.text,
      missingSignature.text,
      invalidSignature.text,
      invalidJson.text,
      tenantKey.text,
      invalidStructure.text,
      missingPhone.text,
      noDryRunFlags.text,
    ];
    addCheck("post_security_no_leak", !securityTexts.some(hasLeak), "mocked tenant mapping; banco real não provado neste script");

    process.env.WHATSAPP_VERIFY_TOKEN = "test-token-regression";
    const getRes = await GET(
      new NextRequest(
        "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-token-regression&hub.challenge=regression-challenge"
      )
    );
    const getBody = await getRes.text();
    addCheck("get_regression", getRes.status === 200 && getBody === "regression-challenge", `status=${getRes.status}`);
  } finally {
    if (originalAppSecret === undefined) delete process.env.WHATSAPP_APP_SECRET;
    else process.env.WHATSAPP_APP_SECRET = originalAppSecret;

    if (originalVerifyToken === undefined) delete process.env.WHATSAPP_VERIFY_TOKEN;
    else process.env.WHATSAPP_VERIFY_TOKEN = originalVerifyToken;

    if (originalNextSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalNextSupabaseUrl;

    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;

    if (originalServiceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRole;

    restoreFetch();
  }

  const passed = checks.filter((check) => check.ok).length;
  if (passed !== checks.length) {
    console.log(`SUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }

  console.log(`SUMMARY PASS ${passed}/${checks.length}`);
}

void run();
