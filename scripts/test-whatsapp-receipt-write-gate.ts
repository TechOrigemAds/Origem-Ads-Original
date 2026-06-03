import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import {
  evaluateWhatsappReceiptWriteGate,
  WHATSAPP_RECEIPT_WRITES_FLAG,
  type WhatsappReceiptWriteGate,
} from "../lib/origem-assistant/whatsappReceiptWriteGate";

type Check = { name: string; ok: boolean; detail?: string };
type FetchInput = RequestInfo | URL;

const checks: Check[] = [];
const appSecret = "test-write-gate-app-secret";
const fullTenantId = "00000000-0000-4000-8000-000000000001";
const fullPhoneNumberId = "phone_test_123";

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function sign(body: string) {
  return `sha256=${createHmac("sha256", appSecret).update(body, "utf8").digest("hex")}`;
}

function req(url: string, body: string, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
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
                  id: "wamid.test.write.gate",
                  text: { body: "paguei" },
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

function routeSource() {
  return readFileSync("app/api/webhooks/whatsapp/route.ts", "utf8");
}

function expectGate(
  gate: WhatsappReceiptWriteGate,
  expected: WhatsappReceiptWriteGate
) {
  return gate.enabled === expected.enabled && gate.code === expected.code;
}

function installSupabaseFetchMock() {
  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: FetchInput) => {
    const url = String(input);
    calledUrls.push(url);

    if (url.includes("/api/receipt") || url.includes("/api/sale") || url.includes("/api/webhooks/sale")) {
      return new Response(JSON.stringify({ error: "unexpected_write_endpoint_call" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    }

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

  return {
    calledUrls,
    restore() {
      globalThis.fetch = originalFetch;
    },
  };
}

async function readJson(response: Response) {
  return {
    status: response.status,
    text: await response.text(),
  };
}

function runGateChecks() {
  addCheck(
    "gate_flag_name_contract",
    WHATSAPP_RECEIPT_WRITES_FLAG === "ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED"
  );

  addCheck(
    "gate_env_missing_disabled",
    expectGate(evaluateWhatsappReceiptWriteGate({}), {
      enabled: false,
      code: "whatsapp_receipt_writes_disabled_env_missing",
    })
  );

  addCheck(
    "gate_env_empty_disabled",
    expectGate(
      evaluateWhatsappReceiptWriteGate({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "",
      }),
      {
        enabled: false,
        code: "whatsapp_receipt_writes_disabled_env_missing",
      }
    )
  );

  addCheck(
    "gate_env_false_disabled",
    expectGate(
      evaluateWhatsappReceiptWriteGate({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "false",
      }),
      {
        enabled: false,
        code: "whatsapp_receipt_writes_disabled_env_false",
      }
    )
  );

  addCheck(
    "gate_env_TRUE_disabled",
    expectGate(
      evaluateWhatsappReceiptWriteGate({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "TRUE",
      }),
      {
        enabled: false,
        code: "whatsapp_receipt_writes_disabled_env_unexpected",
      }
    )
  );

  addCheck(
    "gate_env_1_disabled",
    expectGate(
      evaluateWhatsappReceiptWriteGate({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "1",
      }),
      {
        enabled: false,
        code: "whatsapp_receipt_writes_disabled_env_unexpected",
      }
    )
  );

  addCheck(
    "gate_env_true_enabled_but_no_write_path",
    expectGate(
      evaluateWhatsappReceiptWriteGate({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "true",
      }),
      {
        enabled: true,
        code: "whatsapp_receipt_writes_enabled_but_no_write_path_authorized",
      }
    )
  );
}

async function runRouteChecks() {
  const originalAppSecret = process.env.WHATSAPP_APP_SECRET;
  const originalVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const originalNextSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalWriteGate = process.env[WHATSAPP_RECEIPT_WRITES_FLAG];
  const fetchMock = installSupabaseFetchMock();
  const { POST } = await import("../app/api/webhooks/whatsapp/route");

  try {
    process.env.WHATSAPP_APP_SECRET = appSecret;
    process.env.WHATSAPP_VERIFY_TOKEN = "write-gate-verify-token";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const body = payloadText(validPayload());
    const headers = {
      "content-type": "application/json",
      "x-hub-signature-256": sign(body),
    };

    delete process.env[WHATSAPP_RECEIPT_WRITES_FLAG];
    const missingEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_missing_env_gate_code",
      missingEnv.status === 200 &&
        missingEnv.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_missing\""),
      missingEnv.text
    );
    addCheck(
      "route_missing_env_sale_confirmed_false",
      missingEnv.text.includes("\"saleConfirmed\":false"),
      missingEnv.text
    );
    addCheck(
      "route_missing_env_warning_preserved",
      missingEnv.text.includes("\"warning\":\"no_writes_no_receipt_no_core\""),
      missingEnv.text
    );

    process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = "";
    const emptyEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_empty_env_gate_code",
      emptyEnv.status === 200 &&
        emptyEnv.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_missing\""),
      emptyEnv.text
    );

    process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = "false";
    const falseEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_false_env_gate_code",
      falseEnv.status === 200 &&
        falseEnv.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_false\""),
      falseEnv.text
    );

    process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = "TRUE";
    const upperTrueEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_upper_true_env_gate_code",
      upperTrueEnv.status === 200 &&
        upperTrueEnv.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_unexpected\""),
      upperTrueEnv.text
    );

    process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = "1";
    const oneEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_one_env_gate_code",
      oneEnv.status === 200 &&
        oneEnv.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_unexpected\""),
      oneEnv.text
    );

    process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = "true";
    const trueEnv = await readJson(
      await POST(req("http://localhost/api/webhooks/whatsapp", body, headers))
    );
    addCheck(
      "route_true_env_gate_code_enabled_but_no_write",
      trueEnv.status === 200 &&
        trueEnv.text.includes(
          "\"receiptWriteGateCode\":\"whatsapp_receipt_writes_enabled_but_no_write_path_authorized\""
        ),
      trueEnv.text
    );
    addCheck(
      "route_true_env_still_sale_confirmed_false",
      trueEnv.text.includes("\"saleConfirmed\":false"),
      trueEnv.text
    );
    addCheck(
      "route_true_env_still_no_write_warning",
      trueEnv.text.includes("\"warning\":\"no_writes_no_receipt_no_core\""),
      trueEnv.text
    );

    delete process.env[WHATSAPP_RECEIPT_WRITES_FLAG];
    const headerPoison = await readJson(
      await POST(
        req("http://localhost/api/webhooks/whatsapp", body, {
          ...headers,
          [WHATSAPP_RECEIPT_WRITES_FLAG]: "true",
        })
      )
    );
    addCheck(
      "route_header_cannot_control_gate",
      headerPoison.status === 200 &&
        headerPoison.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_missing\""),
      headerPoison.text
    );

    const queryPoison = await readJson(
      await POST(
        req(
          `http://localhost/api/webhooks/whatsapp?${WHATSAPP_RECEIPT_WRITES_FLAG}=true`,
          body,
          headers
        )
      )
    );
    addCheck(
      "route_query_cannot_control_gate",
      queryPoison.status === 200 &&
        queryPoison.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_missing\""),
      queryPoison.text
    );

    const payloadPoisonBody = payloadText(
      validPayload({
        [WHATSAPP_RECEIPT_WRITES_FLAG]: "true",
      })
    );
    const payloadPoison = await readJson(
      await POST(
        req("http://localhost/api/webhooks/whatsapp", payloadPoisonBody, {
          "content-type": "application/json",
          "x-hub-signature-256": sign(payloadPoisonBody),
        })
      )
    );
    addCheck(
      "route_payload_cannot_control_gate",
      payloadPoison.status === 200 &&
        payloadPoison.text.includes("\"receiptWriteGateCode\":\"whatsapp_receipt_writes_disabled_env_missing\""),
      payloadPoison.text
    );

    addCheck(
      "route_fetch_urls_do_not_hit_write_endpoints",
      fetchMock.calledUrls.every(
        (url) =>
          !url.includes("/api/receipt") &&
          !url.includes("/api/sale") &&
          !url.includes("/api/webhooks/sale")
      ),
      fetchMock.calledUrls.join(" | ")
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

    if (originalWriteGate === undefined) delete process.env[WHATSAPP_RECEIPT_WRITES_FLAG];
    else process.env[WHATSAPP_RECEIPT_WRITES_FLAG] = originalWriteGate;

    fetchMock.restore();
  }
}

function runSourceChecks() {
  const source = routeSource();
  addCheck(
    "route_imports_gate_helper",
    source.includes("evaluateWhatsappReceiptWriteGate"),
    "checked route source"
  );
  addCheck(
    "route_returns_gate_code",
    source.includes("receiptWriteGateCode"),
    "checked route source"
  );
  addCheck(
    "route_has_no_api_receipt_or_sale_calls",
    !/\/api\/receipt|api\/receipt|\/api\/sale|api\/sale|webhooks\/sale/.test(source),
    "checked route source"
  );
  addCheck(
    "route_has_no_write_tokens",
    !/writeCanonicalOrder|conversation_events|orders|tracking_events|insert\(|upsert\(|\.delete\(/.test(source),
    "checked route source"
  );
}

async function run() {
  runGateChecks();
  await runRouteChecks();
  runSourceChecks();

  const passed = checks.filter((check) => check.ok).length;
  if (passed !== checks.length) {
    console.log(`SUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }

  console.log(`SUMMARY PASS ${passed}/${checks.length}`);
}

void run();
