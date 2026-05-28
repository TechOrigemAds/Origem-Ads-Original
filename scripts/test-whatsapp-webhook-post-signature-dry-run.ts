import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { POST } from "../app/api/webhooks/whatsapp/route";

type Check = { name: string; ok: boolean; detail?: string };
const checks: Check[] = [];

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function req(body: string, headers?: Record<string, string>) {
  return new NextRequest("http://localhost/api/webhooks/whatsapp", {
    method: "POST",
    headers,
    body,
  });
}

function validPayloadText() {
  return JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        id: "waba_test",
        changes: [
          {
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "+5500000000000",
                phone_number_id: "phone_test_123",
              },
              messages: [
                {
                  from: "5500000000000",
                  id: "wamid.test",
                  timestamp: "1710000000",
                  text: { body: "OA-ABCDE venda 120" },
                  type: "text",
                },
              ],
            },
            field: "messages",
          },
        ],
      },
    ],
  });
}

function sign(secret: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

function hasLeak(text: string, secret: string, signature: string) {
  return (
    text.includes(secret) ||
    text.includes(signature) ||
    text.includes("OA-ABCDE") ||
    text.includes("phone_test_123") ||
    text.includes("5500000000000") ||
    text.includes("tenant_id") ||
    text.includes("raw body")
  );
}

function createSourceTokenFixture() {
  const lookupKey = "walookupsignature";
  const secret = "wa-source-signature-secret";
  const pepper = "wa-source-signature-pepper";
  const token = `oa_src_${lookupKey}_${secret}`;
  const secretHash = createHmac("sha256", pepper).update(secret).digest("hex");
  return { lookupKey, pepper, secretHash, token };
}

function installSalesSourceFetchMock(params: { lookupKey: string; secretHash: string }) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (!url.includes("/rest/v1/sales_sources")) {
      return new Response(JSON.stringify({ error: "unexpected_fetch" }), { status: 500 });
    }

    if (!url.includes(`token_lookup_key=eq.${params.lookupKey}`)) {
      return new Response("null", {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        id: "00000000-0000-4000-8000-000000000011",
        tenant_id: "00000000-0000-4000-8000-000000000012",
        source_type: "custom",
        provider: "whatsapp_assistant",
        status: "active",
        health_status: "pending",
        secret_hash: params.secretHash,
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

async function run() {
  const originalDryRun = process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED;
  const originalSecret = process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET;
  const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalPepper = process.env.SALES_SOURCE_SECRET_PEPPER;
  const secret = "test-dry-run-app-secret";
  const body = validPayloadText();
  const goodSig = sign(secret, body);
  const sourceFixture = createSourceTokenFixture();
  const restoreFetch = installSalesSourceFetchMock({
    lookupKey: sourceFixture.lookupKey,
    secretHash: sourceFixture.secretHash,
  });
  const sourceHeader = { "x-origem-whatsapp-source-token": sourceFixture.token };

  try {
    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = "1";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.SALES_SOURCE_SECRET_PEPPER = sourceFixture.pepper;
    delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET;

    const noSecret = await POST(
      req(body, { "content-type": "application/json", "x-origem-whatsapp-dry-run": "1" })
    );
    const noSecretText = await noSecret.text();
    addCheck("signature_missing_app_secret", noSecret.status === 503, `status=${noSecret.status}`);
    addCheck("signature_missing_app_secret_error", noSecretText.includes("whatsapp_dry_run_app_secret_not_configured"), noSecretText);

    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET = secret;

    const missingSig = await POST(
      req(body, { "content-type": "application/json", "x-origem-whatsapp-dry-run": "1" })
    );
    const missingSigText = await missingSig.text();
    addCheck("signature_missing_header", missingSig.status === 401, `status=${missingSig.status}`);
    addCheck("signature_missing_header_error", missingSigText.includes("missing_signature"), missingSigText);

    const invalidSig = await POST(
      req(body, {
        "content-type": "application/json",
        "x-origem-whatsapp-dry-run": "1",
        "x-hub-signature-256": "sha256=aaaaaaaaaaaaaaaaaaaaa",
      })
    );
    const invalidSigText = await invalidSig.text();
    addCheck("signature_invalid_any", invalidSig.status === 401, `status=${invalidSig.status}`);
    addCheck("signature_invalid_any_error", invalidSigText.includes("invalid_signature"), invalidSigText);

    const wrongPrefix = await POST(
      req(body, {
        "content-type": "application/json",
        "x-origem-whatsapp-dry-run": "1",
        "x-hub-signature-256": `sha1=${createHmac("sha1", secret).update(body, "utf8").digest("hex")}`,
      })
    );
    const wrongPrefixText = await wrongPrefix.text();
    addCheck("signature_wrong_prefix", wrongPrefix.status === 401, `status=${wrongPrefix.status}`);
    addCheck("signature_wrong_prefix_error", wrongPrefixText.includes("invalid_signature"), wrongPrefixText);

    const valid = await POST(
      req(body, {
        "content-type": "application/json",
        "x-origem-whatsapp-dry-run": "1",
        "x-hub-signature-256": goodSig,
        ...sourceHeader,
      })
    );
    const validJson = (await valid.json()) as Record<string, unknown>;
    addCheck("signature_valid", valid.status === 200, `status=${valid.status}`);
    addCheck("signature_valid_flag", validJson.signatureValidated === true, JSON.stringify(validJson));
    addCheck("signature_valid_source_token", validJson.sourceTokenValidated === true, JSON.stringify(validJson));
    addCheck("signature_valid_tenant_resolved", validJson.tenantResolved === true, JSON.stringify(validJson));

    const bodyB = body.replace("waba_test", "waba_test_b");
    const mismatch = await POST(
      req(bodyB, {
        "content-type": "application/json",
        "x-origem-whatsapp-dry-run": "1",
        "x-hub-signature-256": goodSig,
      })
    );
    const mismatchText = await mismatch.text();
    addCheck("signature_body_mismatch", mismatch.status === 401, `status=${mismatch.status}`);
    addCheck("signature_body_mismatch_error", mismatchText.includes("invalid_signature"), mismatchText);

    const invalidJsonBody = "{invalid";
    const invalidJsonSig = sign(secret, invalidJsonBody);
    const invalidJson = await POST(
      req(invalidJsonBody, {
        "content-type": "application/json",
        "x-origem-whatsapp-dry-run": "1",
        "x-hub-signature-256": invalidJsonSig,
        ...sourceHeader,
      })
    );
    const invalidJsonText = await invalidJson.text();
    addCheck("signature_before_json_parse", invalidJson.status === 400, `status=${invalidJson.status}`);
    addCheck("signature_before_json_parse_error", invalidJsonText.includes("invalid_json"), invalidJsonText);

    const leakTexts = [noSecretText, missingSigText, invalidSigText, wrongPrefixText, mismatchText, invalidJsonText];
    const leaked =
      leakTexts.some((text) => hasLeak(text, secret, goodSig)) ||
      leakTexts.some((text) => text.includes(sourceFixture.token));
    addCheck("signature_no_leak", !leaked, leaked ? "sensitive content leaked" : "ok");
  } finally {
    if (originalDryRun === undefined) delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED;
    else process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = originalDryRun;

    if (originalSecret === undefined) delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET;
    else process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET = originalSecret;

    if (originalSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;

    if (originalSupabaseServiceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalSupabaseServiceRole;

    if (originalPepper === undefined) delete process.env.SALES_SOURCE_SECRET_PEPPER;
    else process.env.SALES_SOURCE_SECRET_PEPPER = originalPepper;

    restoreFetch();
  }

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`SUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }
  console.log(`SUMMARY PASS ${passed}/${checks.length}`);
}

void run();
