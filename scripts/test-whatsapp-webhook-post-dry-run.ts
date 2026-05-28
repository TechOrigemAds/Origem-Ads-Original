import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { GET, POST } from "../app/api/webhooks/whatsapp/route";

type Check = { name: string; ok: boolean; detail?: string };

const checks: Check[] = [];

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  const prefix = ok ? "PASS" : "FAIL";
  console.log(`${prefix} ${name}${detail ? ` - ${detail}` : ""}`);
}

function buildValidPayload() {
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
  };
}

function req(url: string, init: { headers?: Record<string, string>; body?: string }) {
  return new NextRequest(url, {
    method: "POST",
    headers: init.headers,
    body: init.body,
  });
}

function hasLeak(text: string, token: string): string | null {
  if (text.includes(token)) return "env_token_leak";
  if (text.includes("tenant_id")) return "tenant_id_leak";
  if (text.includes("raw body")) return "raw_body_leak";
  return null;
}

function createSourceTokenFixture() {
  const lookupKey = "walookupdryrun";
  const secret = "wa-source-secret-value";
  const pepper = "wa-source-pepper-value";
  const token = `oa_src_${lookupKey}_${secret}`;
  const secretHash = createHmac("sha256", pepper).update(secret).digest("hex");
  return { lookupKey, pepper, secretHash, token };
}

function installSalesSourceFetchMock(params: {
  lookupKey: string;
  secretHash: string;
  providerRef: { value: string };
}) {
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
        id: "00000000-0000-4000-8000-000000000001",
        tenant_id: "00000000-0000-4000-8000-000000000002",
        source_type: "custom",
        provider: params.providerRef.value,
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
  const originalAppSecret = process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET;
  const originalVerify = process.env.WHATSAPP_VERIFY_TOKEN;
  const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalPepper = process.env.SALES_SOURCE_SECRET_PEPPER;
  const dryRunSecret = "dry-run-secret-value";
  const appSecret = "test-dry-run-app-secret";
  const sourceFixture = createSourceTokenFixture();
  const providerRef = { value: "whatsapp_assistant" };
  const restoreFetch = installSalesSourceFetchMock({
    lookupKey: sourceFixture.lookupKey,
    secretHash: sourceFixture.secretHash,
    providerRef,
  });

  const sourceHeader = { "x-origem-whatsapp-source-token": sourceFixture.token };

  try {
    const payload = JSON.stringify(buildValidPayload());
    const payloadSig = `sha256=${createHmac("sha256", appSecret).update(payload, "utf8").digest("hex")}`;

    delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED;
    const blocked = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: { "content-type": "application/json" },
        body: payload,
      })
    );
    const blockedText = await blocked.text();
    addCheck("post_default_blocked", blocked.status === 405, `status=${blocked.status}`);
    addCheck(
      "post_default_blocked_error",
      blockedText.includes("whatsapp_inbound_not_implemented"),
      blockedText
    );

    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = "1";
    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET = appSecret;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.SALES_SOURCE_SECRET_PEPPER = sourceFixture.pepper;

    const missingSourceToken = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
        },
        body: payload,
      })
    );
    const missingSourceTokenText = await missingSourceToken.text();
    addCheck(
      "post_source_token_required_status",
      missingSourceToken.status === 401,
      `status=${missingSourceToken.status}`
    );
    addCheck(
      "post_source_token_required_error",
      missingSourceTokenText.includes("whatsapp_source_token_required"),
      missingSourceTokenText
    );

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const sourceTokenNoServer = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
          ...sourceHeader,
        },
        body: payload,
      })
    );
    const sourceTokenNoServerText = await sourceTokenNoServer.text();
    addCheck(
      "post_source_token_server_not_configured_status",
      sourceTokenNoServer.status === 503,
      `status=${sourceTokenNoServer.status}`
    );
    addCheck(
      "post_source_token_server_not_configured_error",
      sourceTokenNoServerText.includes("whatsapp_source_token_server_not_configured"),
      sourceTokenNoServerText
    );

    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const valid = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
          ...sourceHeader,
        },
        body: payload,
      })
    );
    const validText = await valid.text();
    const validJson = JSON.parse(validText) as Record<string, unknown>;
    addCheck("post_dry_run_valid_status", valid.status === 200, `status=${valid.status}`);
    addCheck("post_dry_run_valid_mode", validJson.status === "dry_run", validText);
    addCheck("post_dry_run_valid_entry_count", validJson.entryCount === 1, validText);
    addCheck("post_dry_run_valid_message_count", validJson.messageCount === 1, validText);
    addCheck("post_dry_run_warning", !!validJson.warning, validText);
    addCheck("post_dry_run_signature_validated", validJson.signatureValidated === true, validText);
    addCheck("post_dry_run_source_validated", validJson.sourceTokenValidated === true, validText);
    addCheck("post_dry_run_tenant_resolved", validJson.tenantResolved === true, validText);
    addCheck("post_dry_run_provider", validJson.sourceProvider === "whatsapp_assistant", validText);
    addCheck("post_dry_run_no_message_leak", !validText.includes("OA-ABCDE"), validText);
    addCheck(
      "post_dry_run_no_phone_leak_1",
      !validText.includes("+5500000000000"),
      validText
    );
    addCheck(
      "post_dry_run_no_phone_leak_2",
      !validText.includes("phone_test_123"),
      validText
    );
    addCheck(
      "post_dry_run_no_phone_leak_3",
      !validText.includes("5500000000000"),
      validText
    );
    addCheck("post_dry_run_no_source_token_leak", !validText.includes(sourceFixture.token), validText);
    addCheck("post_dry_run_no_tenant_id_leak", !validText.includes("tenant_id"), validText);

    providerRef.value = "other_provider";
    const wrongProvider = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
          ...sourceHeader,
        },
        body: payload,
      })
    );
    const wrongProviderText = await wrongProvider.text();
    addCheck(
      "post_source_provider_guard_status",
      wrongProvider.status === 403,
      `status=${wrongProvider.status}`
    );
    addCheck(
      "post_source_provider_guard_error",
      wrongProviderText.includes("whatsapp_source_provider_not_allowed"),
      wrongProviderText
    );
    providerRef.value = "whatsapp_assistant";

    const noHeader = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: { "content-type": "application/json" },
        body: payload,
      })
    );
    const noHeaderText = await noHeader.text();
    addCheck("post_dry_run_missing_header", noHeader.status === 403, `status=${noHeader.status}`);
    addCheck(
      "post_dry_run_missing_header_error",
      noHeaderText.includes("whatsapp_dry_run_header_required"),
      noHeaderText
    );

    const badType = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: { "content-type": "text/plain", "x-origem-whatsapp-dry-run": "1" },
        body: payload,
      })
    );
    const badTypeText = await badType.text();
    addCheck("post_invalid_content_type", badType.status === 415, `status=${badType.status}`);
    addCheck(
      "post_invalid_content_type_error",
      badTypeText.includes("unsupported_content_type"),
      badTypeText
    );

    const badJson = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update("{bad", "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: "{bad",
      })
    );
    const badJsonText = await badJson.text();
    addCheck("post_invalid_json", badJson.status === 400, `status=${badJson.status}`);
    addCheck("post_invalid_json_error", badJsonText.includes("invalid_json"), badJsonText);

    const badObjectPayload = JSON.stringify({
      ...buildValidPayload(),
      object: "wrong",
    });
    const badObject = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(badObjectPayload, "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: badObjectPayload,
      })
    );
    const badObjectText = await badObject.text();
    addCheck("post_invalid_structure_object", badObject.status === 400, `status=${badObject.status}`);
    addCheck(
      "post_invalid_structure_object_error",
      badObjectText.includes("invalid_payload_structure"),
      badObjectText
    );

    const missingEntry = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(JSON.stringify({ object: "whatsapp_business_account" }), "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: JSON.stringify({ object: "whatsapp_business_account" }),
      })
    );
    addCheck("post_missing_entry", missingEntry.status === 400, `status=${missingEntry.status}`);

    const invalidProductPayload = JSON.stringify({
      ...buildValidPayload(),
      entry: [
        {
          id: "waba_test",
          changes: [{ value: { messaging_product: "not_whatsapp" }, field: "messages" }],
        },
      ],
    });
    const invalidProduct = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(invalidProductPayload, "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: invalidProductPayload,
      })
    );
    addCheck(
      "post_invalid_messaging_product",
      invalidProduct.status === 400,
      `status=${invalidProduct.status}`
    );

    const malformedSecondChangePayload = JSON.stringify({
      ...buildValidPayload(),
      entry: [
        {
          id: "waba_test",
          changes: [
            {
              value: { messaging_product: "whatsapp", messages: [] },
              field: "messages",
            },
            {
              value: "not-an-object",
              field: "messages",
            },
          ],
        },
      ],
    });
    const malformedSecondChange = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(malformedSecondChangePayload, "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: malformedSecondChangePayload,
      })
    );
    addCheck(
      "post_second_change_malformed_returns_400",
      malformedSecondChange.status === 400,
      `status=${malformedSecondChange.status}`
    );

    const tenantPayload = JSON.stringify({
      ...buildValidPayload(),
      nested: { tenant_id: "forbidden" },
    });
    const tenantRes = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(tenantPayload, "utf8").digest("hex")}`,
          ...sourceHeader,
        },
        body: tenantPayload,
      })
    );
    const tenantText = await tenantRes.text();
    addCheck("post_tenant_key_forbidden_status", tenantRes.status === 400, `status=${tenantRes.status}`);
    addCheck(
      "post_tenant_key_forbidden_error",
      tenantText.includes("tenant_key_not_allowed"),
      tenantText
    );

    const largeBody = "a".repeat(64 * 1024 + 1);
    const tooLarge = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: { "content-type": "application/json", "x-origem-whatsapp-dry-run": "1" },
        body: largeBody,
      })
    );
    const tooLargeText = await tooLarge.text();
    addCheck("post_payload_too_large_status", tooLarge.status === 413, `status=${tooLarge.status}`);
    addCheck(
      "post_payload_too_large_error",
      tooLargeText.includes("payload_too_large"),
      tooLargeText
    );

    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = dryRunSecret;
    const leakProbe = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
          ...sourceHeader,
        },
        body: payload,
      })
    );
    const leakProbeText = await leakProbe.text();
    const leakIssue = [
      blockedText,
      missingSourceTokenText,
      sourceTokenNoServerText,
      wrongProviderText,
      noHeaderText,
      badTypeText,
      badJsonText,
      badObjectText,
      tenantText,
      tooLargeText,
      leakProbeText,
    ]
      .map((text) => hasLeak(text, dryRunSecret))
      .find((item) => item !== null);
    const sourceTokenLeaked = [
      missingSourceTokenText,
      sourceTokenNoServerText,
      wrongProviderText,
      badJsonText,
      badObjectText,
      tenantText,
      leakProbeText,
    ].some((text) => text.includes(sourceFixture.token));
    addCheck(
      "post_security_no_leak",
      !leakIssue && !sourceTokenLeaked,
      leakIssue ?? (sourceTokenLeaked ? "source_token_leak" : "ok")
    );

    process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = "1";
    const noWritesRes = await POST(
      req("http://localhost/api/webhooks/whatsapp", {
        headers: {
          "content-type": "application/json",
          "x-origem-whatsapp-dry-run": "1",
          "x-hub-signature-256": payloadSig,
          ...sourceHeader,
        },
        body: payload,
      })
    );
    const noWritesJson = (await noWritesRes.json()) as Record<string, unknown>;
    addCheck(
      "post_no_writes_warning",
      noWritesJson.warning === "no_writes_no_receipt_no_core",
      JSON.stringify(noWritesJson)
    );
    addCheck("post_no_writes_accepted", noWritesJson.accepted === true, JSON.stringify(noWritesJson));
    addCheck(
      "post_no_writes_mode",
      noWritesJson.mode === "structural_only",
      JSON.stringify(noWritesJson)
    );

    process.env.WHATSAPP_VERIFY_TOKEN = "test-token-regression";
    const getReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-token-regression&hub.challenge=regression-challenge"
    );
    const getRes = await GET(getReq);
    const getBody = await getRes.text();
    addCheck("get_regression_status", getRes.status === 200, `status=${getRes.status}`);
    addCheck("get_regression_body", getBody === "regression-challenge", getBody);
  } finally {
    if (originalDryRun === undefined) {
      delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED;
    } else {
      process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED = originalDryRun;
    }
    if (originalAppSecret === undefined) {
      delete process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET;
    } else {
      process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET = originalAppSecret;
    }

    if (originalVerify === undefined) {
      delete process.env.WHATSAPP_VERIFY_TOKEN;
    } else {
      process.env.WHATSAPP_VERIFY_TOKEN = originalVerify;
    }

    if (originalSupabaseUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
    }
    if (originalSupabaseServiceRole === undefined) {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    } else {
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalSupabaseServiceRole;
    }
    if (originalPepper === undefined) {
      delete process.env.SALES_SOURCE_SECRET_PEPPER;
    } else {
      process.env.SALES_SOURCE_SECRET_PEPPER = originalPepper;
    }
    restoreFetch();
  }

  const passed = checks.filter((check) => check.ok).length;
  const total = checks.length;
  if (passed !== total) {
    console.log(`SUMMARY FAIL ${passed}/${total}`);
    process.exit(1);
  }
  console.log(`SUMMARY PASS ${passed}/${total}`);
}

void run();
