import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";

type Check = { name: string; ok: boolean; detail?: string };
type FetchInput = RequestInfo | URL;

const checks: Check[] = [];
const appSecret = "test-receipt-candidate-app-secret";
const fullTenantId = "00000000-0000-4000-8000-000000000001";
const fullPhoneNumberId = "phone_test_123";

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

function validPayload(messageBody = "paguei", overrides: Record<string, unknown> = {}) {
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
                  id: "wamid.test.message",
                  text: { body: messageBody },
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

async function readJson(response: Response) {
  return {
    status: response.status,
    text: await response.text(),
  };
}

function routeSource() {
  return readFileSync("app/api/webhooks/whatsapp/route.ts", "utf8");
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
    process.env.WHATSAPP_APP_SECRET = appSecret;
    process.env.WHATSAPP_VERIFY_TOKEN = "candidate-verify-token";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const body = payloadText(validPayload());
    const valid = await readJson(
      await POST(req(body, { "content-type": "application/json", "x-hub-signature-256": sign(body) }))
    );
    addCheck(
      "post_valid_no_tracking_amount_receipt_candidate_false",
      valid.status === 200 && valid.text.includes("\"receiptCandidate\":false"),
      valid.text
    );
    addCheck(
      "post_sale_confirmed_always_false",
      valid.text.includes("\"saleConfirmed\":false"),
      valid.text
    );
    addCheck(
      "post_warning_preserved",
      valid.text.includes("\"warning\":\"no_writes_no_receipt_no_core\""),
      valid.text
    );
    addCheck(
      "post_no_full_tenant_id_in_response",
      !valid.text.includes(fullTenantId) && valid.text.includes("\"tenantIdMasked\":\"00000000...\""),
      valid.text
    );
    addCheck(
      "post_no_full_phone_id_in_response",
      !valid.text.includes(fullPhoneNumberId) && valid.text.includes("\"phoneNumberIdMasked\":\"phon****\""),
      valid.text
    );
    addCheck(
      "post_no_raw_body_in_response",
      !valid.text.includes("rawBody") && !valid.text.includes("raw body"),
      valid.text
    );

    const pagueiBody = payloadText(validPayload("paguei"));
    const paguei = await readJson(
      await POST(req(pagueiBody, { "content-type": "application/json", "x-hub-signature-256": sign(pagueiBody) }))
    );
    addCheck(
      "post_free_text_paguei_not_confirmed",
      paguei.status === 200 &&
        paguei.text.includes("\"receiptCandidate\":false") &&
        paguei.text.includes("\"saleConfirmed\":false"),
      paguei.text
    );

    const feitoBody = payloadText(validPayload("feito"));
    const feito = await readJson(
      await POST(req(feitoBody, { "content-type": "application/json", "x-hub-signature-256": sign(feitoBody) }))
    );
    addCheck(
      "post_free_text_feito_not_confirmed",
      feito.status === 200 &&
        feito.text.includes("\"receiptCandidate\":false") &&
        feito.text.includes("\"saleConfirmed\":false"),
      feito.text
    );

    const tenantPayload = payloadText(validPayload("paguei", { nested: { tenant_id: "forbidden" } }));
    const tenantRejected = await readJson(
      await POST(
        req(tenantPayload, {
          "content-type": "application/json",
          "x-hub-signature-256": sign(tenantPayload),
        })
      )
    );
    addCheck(
      "post_public_tenant_rejected_before_candidate",
      tenantRejected.status === 400 && tenantRejected.text.includes("tenant_key_not_allowed"),
      tenantRejected.text
    );

    const missingPhoneBody = payloadText({
      object: "whatsapp_business_account",
      entry: [{ id: "waba_test", changes: [{ value: { messaging_product: "whatsapp", metadata: {} } }] }],
    });
    const missingPhone = await readJson(
      await POST(
        req(missingPhoneBody, {
          "content-type": "application/json",
          "x-hub-signature-256": sign(missingPhoneBody),
        })
      )
    );
    addCheck(
      "post_missing_phone_still_mapping_error",
      missingPhone.status === 400 && missingPhone.text.includes("whatsapp_mapping_phone_number_missing"),
      missingPhone.text
    );

    const invalidHmac = await readJson(
      await POST(
        req(body, {
          "content-type": "application/json",
          "x-hub-signature-256": "sha256=bad",
        })
      )
    );
    addCheck(
      "post_invalid_hmac_blocked_before_candidate",
      invalidHmac.status === 401 && invalidHmac.text.includes("invalid_signature"),
      invalidHmac.text
    );

    const getRes = await GET(
      new NextRequest(
        "http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=candidate-verify-token&hub.challenge=candidate-challenge"
      )
    );
    const getBody = await getRes.text();
    addCheck("get_verification_still_passes", getRes.status === 200 && getBody === "candidate-challenge", `status=${getRes.status}`);

    const source = routeSource();
    addCheck(
      "route_has_no_api_receipt_call",
      !/\/api\/receipt|api\/receipt/.test(source),
      "checked route source"
    );
    addCheck(
      "route_has_no_db_write_tokens",
      !/insert|upsert|writeCanonicalOrder|conversation_events|orders/.test(source),
      "checked route source"
    );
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
