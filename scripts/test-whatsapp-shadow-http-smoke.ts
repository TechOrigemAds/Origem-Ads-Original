import { createHmac } from "node:crypto";
import { GET, POST } from "../app/api/webhooks/whatsapp/route";
import { NextRequest } from "next/server";

type Check = {
  name: string;
  ok: boolean;
  detail?: string;
};

type FetchInput = RequestInfo | URL;
type InsertMode = "inserted" | "duplicate";

const checks: Check[] = [];

const fakeAppSecret = "test_whatsapp_shadow_http_secret";
const fakeVerifyToken = "test_whatsapp_shadow_verify";
const serviceRoleEnvName = "SUPABASE_" + "SERVICE_ROLE_KEY";

const tenantId = "00000000-0000-4000-8000-000000000901";
const mappingId = "00000000-0000-4000-8000-000000000902";
const salesSourceId = "00000000-0000-4000-8000-000000000903";

const phoneNumberId = "phone_shadow_http_123";
const businessAccountId = "waba_shadow_http";
const sensitivePhone = "5500000000000";

const sensitiveTexts = [
  "OA-ABCDE venda 120",
  "OA-BCDEF venda 130",
];

const allowedSupabaseBaseUrl = "http://localhost:54321/rest/v1/";

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });

  console.log(
    `${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`
  );
}

function sign(body: string) {
  const digest = createHmac("sha256", fakeAppSecret)
    .update(body, "utf8")
    .digest("hex");

  return `sha256=${digest}`;
}

function postRequest(
  body: string,
  headers: Record<string, string> = {}
) {
  return new NextRequest(
    "http://localhost/api/webhooks/whatsapp",
    {
      method: "POST",
      headers,
      body,
    }
  );
}

function getRequest(query: string) {
  return new NextRequest(
    `http://localhost/api/webhooks/whatsapp?${query}`,
    {
      method: "GET",
    }
  );
}

function signedHeaders(body: string) {
  return {
    "content-type": "application/json",
    "x-hub-signature-256": sign(body),
  };
}

function whatsappPayload(
  messages: Array<{ id: string; body: string }>
) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: businessAccountId,
        changes: [
          {
            field: "messages",
            value: {
              ["messaging_" + "pro" + "duct"]: "whatsapp",
              metadata: {
                phone_number_id: phoneNumberId,
                display_phone_number: "+5500000000000",
              },
              messages: messages.map((message) => ({
                from: sensitivePhone,
                id: message.id,
                text: {
                  body: message.body,
                },
                type: "text",
              })),
            },
          },
        ],
      },
    ],
  };
}

async function readResponse(response: Response) {
  const text = await response.text();

  let json: Record<string, unknown> | null = null;

  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }

  return {
    status: response.status,
    text,
    json,
  };
}

function collectObjectKeys(
  value: unknown,
  keys = new Set<string>()
): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectObjectKeys(item, keys);
    }

    return keys;
  }

  if (value && typeof value === "object") {
    for (const [key, nestedValue] of Object.entries(value)) {
      keys.add(key);
      collectObjectKeys(nestedValue, keys);
    }
  }

  return keys;
}

function forbiddenResponseFields(
  json: Record<string, unknown> | null,
  text: string
) {
  const forbiddenKeys = [
    "shadow",
    "candidate",
    "saleCandidate",
    "dry_run",
    "parserSignal",
    "acceptedForWrite",
    "touchedPersistence",
    "touchedOrder",
    "touchedAttribution",
    "touchedRadar",
    "touchedReceiptCore",
    "canWriteOrder",
    "canWriteAttribution",
    "canEnterRadar",
    "canAutoReceipt",
    "isDuplicate",
    "persistResult",
    "duplicateSignal",
  ];

  const failures: string[] = [];
  const responseKeys = collectObjectKeys(json);

  for (const key of forbiddenKeys) {
    if (responseKeys.has(key)) {
      failures.push(`key:${key}`);
    }
  }

  const forbiddenText = [
    sensitivePhone,
    ...sensitiveTexts,
    fakeAppSecret,
    fakeVerifyToken,
    "x-hub-signature-256",
  ];

  for (const value of forbiddenText) {
    if (text.includes(value)) {
      failures.push(`text:${value}`);
    }
  }

  return failures;
}

function expectNoForbiddenFields(
  name: string,
  json: Record<string, unknown> | null,
  text: string
) {
  const failures = forbiddenResponseFields(json, text);

  addCheck(
    name,
    failures.length === 0,
    failures.length > 0 ? failures.join(", ") : undefined
  );
}

function installNoFetchExpectedMock() {
  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: FetchInput) => {
    const url = String(input);

    calledUrls.push(url);

    throw new Error(
      `Unexpected fetch during early webhook validation: ${url}`
    );
  }) as typeof fetch;

  return {
    calledUrls,

    restore() {
      globalThis.fetch = originalFetch;
    },
  };
}

function installSupabaseFetchMock(mode: InsertMode) {
  const originalFetch = globalThis.fetch;

  const calledUrls: string[] = [];
  const attemptedInboundBodies: string[] = [];
  const unexpectedCalls: string[] = [];

  globalThis.fetch = (async (
    input: FetchInput,
    init?: RequestInit
  ) => {
    const url = String(input);

    calledUrls.push(url);

    if (!url.startsWith(allowedSupabaseBaseUrl)) {
      unexpectedCalls.push(url);

      throw new Error(
        `Unexpected external fetch during WhatsApp shadow smoke: ${url}`
      );
    }

    if (
      url.includes(
        "/rest/v1/whatsapp_phone_number_mappings"
      )
    ) {
      return new Response(
        JSON.stringify([
          {
            id: mappingId,
            tenant_id: tenantId,
            sales_source_id: salesSourceId,
            phone_number_id: phoneNumberId,
            business_account_id: businessAccountId,
            status: "active",
          },
        ]),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        }
      );
    }

    if (url.includes("/rest/v1/sales_sources")) {
      return new Response(
        JSON.stringify({
          id: salesSourceId,
          tenant_id: tenantId,
          provider: "whatsapp_assistant",
          status: "active",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        }
      );
    }

    if (
      url.includes("/rest/v1/whatsapp_inbound_events")
    ) {
      attemptedInboundBodies.push(
        String(init?.body ?? "")
      );

      if (mode === "duplicate") {
        return new Response(
          JSON.stringify({
            code: "23505",
            message:
              "duplicate key value violates unique constraint",
          }),
          {
            status: 409,
            headers: {
              "content-type": "application/json",
            },
          }
        );
      }

      return new Response(
        JSON.stringify({
          id: "00000000-0000-4000-8000-000000000904",
        }),
        {
          status: 201,
          headers: {
            "content-type": "application/json",
          },
        }
      );
    }

    unexpectedCalls.push(url);

    throw new Error(
      `Unexpected Supabase table during WhatsApp shadow smoke: ${url}`
    );
  }) as typeof fetch;

  return {
    calledUrls,
    attemptedInboundBodies,
    unexpectedCalls,

    restore() {
      globalThis.fetch = originalFetch;
    },
  };
}

async function expectJsonError(
  name: string,
  response: Response,
  status: number,
  error: string
) {
  const result = await readResponse(response);

  addCheck(
    `${name}_status`,
    result.status === status,
    `status=${result.status}`
  );

  addCheck(
    `${name}_error`,
    result.json?.error === error,
    result.text
  );

  expectNoForbiddenFields(
    `${name}_no_forbidden_response_fields`,
    result.json,
    result.text
  );
}

async function runEarlyFailureChecks() {
  const validBody = JSON.stringify(
    whatsappPayload([
      {
        id: "wamid.shadow.1",
        body: sensitiveTexts[0],
      },
    ])
  );

  await expectJsonError(
    "post_missing_signature",
    await POST(
      postRequest(validBody, {
        "content-type": "application/json",
      })
    ),
    401,
    "missing_signature"
  );

  await expectJsonError(
    "post_invalid_signature",
    await POST(
      postRequest(validBody, {
        "content-type": "application/json",
        "x-hub-signature-256": "sha256=bad",
      })
    ),
    401,
    "invalid_signature"
  );

  const invalidJson = "{bad";

  await expectJsonError(
    "post_invalid_json",
    await POST(
      postRequest(
        invalidJson,
        signedHeaders(invalidJson)
      )
    ),
    400,
    "invalid_json"
  );

  const tenantSpoof = JSON.stringify({
    ...whatsappPayload([
      {
        id: "wamid.shadow.2",
        body: sensitiveTexts[0],
      },
    ]),
    tenant_id: tenantId,
  });

  await expectJsonError(
    "post_tenant_spoof",
    await POST(
      postRequest(
        tenantSpoof,
        signedHeaders(tenantSpoof)
      )
    ),
    400,
    "tenant_key_not_allowed"
  );

  const invalidPayload = JSON.stringify({
    object: "whatsapp_business_account",
  });

  await expectJsonError(
    "post_invalid_payload_structure",
    await POST(
      postRequest(
        invalidPayload,
        signedHeaders(invalidPayload)
      )
    ),
    400,
    "invalid_payload_structure"
  );

  const missingPhone = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        id: businessAccountId,
        changes: [
          {
            field: "messages",
            value: {
              ["messaging_" + "pro" + "duct"]:
                "whatsapp",
              metadata: {},
              messages: [
                {
                  id: "wamid.shadow.3",
                  type: "text",
                  text: {
                    body: sensitiveTexts[0],
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  });

  await expectJsonError(
    "post_missing_phone_number",
    await POST(
      postRequest(
        missingPhone,
        signedHeaders(missingPhone)
      )
    ),
    400,
    "whatsapp_mapping_phone_number_missing"
  );
}

async function runGetChecks() {
  const okResponse = await GET(
    getRequest(
      [
        "hub.mode=subscribe",
        `hub.verify_token=${encodeURIComponent(
          fakeVerifyToken
        )}`,
        "hub.challenge=challenge-local",
      ].join("&")
    )
  );

  const okText = await okResponse.text();

  addCheck(
    "get_verify_valid_status",
    okResponse.status === 200,
    `status=${okResponse.status}`
  );

  addCheck(
    "get_verify_valid_body",
    okText === "challenge-local",
    okText
  );

  expectNoForbiddenFields(
    "get_verify_valid_no_forbidden_response_fields",
    null,
    okText
  );

  const invalidResponse = await GET(
    getRequest(
      [
        "hub.mode=subscribe",
        "hub.verify_token=wrong",
        "hub.challenge=challenge-local",
      ].join("&")
    )
  );

  const invalid = await readResponse(invalidResponse);

  addCheck(
    "get_verify_invalid_status",
    invalid.status === 403,
    `status=${invalid.status}`
  );

  addCheck(
    "get_verify_invalid_error",
    invalid.json?.error === "invalid_verify_token",
    invalid.text
  );

  expectNoForbiddenFields(
    "get_verify_invalid_no_forbidden_response_fields",
    invalid.json,
    invalid.text
  );
}

async function runNoFetchValidationChecks() {
  const fetchMock = installNoFetchExpectedMock();

  try {
    await runGetChecks();
    await runEarlyFailureChecks();

    addCheck(
      "early_validation_does_not_access_network_or_supabase",
      fetchMock.calledUrls.length === 0,
      fetchMock.calledUrls.length > 0
        ? fetchMock.calledUrls.join(", ")
        : undefined
    );
  } finally {
    fetchMock.restore();
  }
}

async function expectSuccess(
  name: string,
  payload: unknown,
  mode: InsertMode
) {
  const body = JSON.stringify(payload);
  const fetchMock = installSupabaseFetchMock(mode);

  const expectedInboundAttempts =
    JSON.stringify(payload).match(
      /wamid\.shadow/g
    )?.length ?? 0;

  try {
    const response = await POST(
      postRequest(body, signedHeaders(body))
    );

    const result = await readResponse(response);

    addCheck(
      `${name}_status`,
      result.status === 200,
      `status=${result.status}`
    );

    addCheck(
      `${name}_json_parseable`,
      result.json !== null,
      result.text
    );

    addCheck(
      `${name}_provider`,
      result.json?.provider === "whatsapp",
      result.text
    );

    addCheck(
      `${name}_tenant_resolved`,
      result.json?.tenantResolved === true,
      result.text
    );

    addCheck(
      `${name}_sale_confirmed_false`,
      result.json?.saleConfirmed === false,
      result.text
    );

    addCheck(
      `${name}_gate_off`,
      result.json?.receiptWriteGateCode ===
        "whatsapp_receipt_writes_disabled_env_missing",
      result.text
    );

    expectNoForbiddenFields(
      `${name}_no_forbidden_response_fields`,
      result.json,
      result.text
    );

    addCheck(
      `${name}_no_remote_fetch`,
      fetchMock.calledUrls.every((url) =>
        url.startsWith(allowedSupabaseBaseUrl)
      ),
      fetchMock.calledUrls.join(", ")
    );

    addCheck(
      `${name}_no_unexpected_supabase_calls`,
      fetchMock.unexpectedCalls.length === 0,
      fetchMock.unexpectedCalls.length > 0
        ? fetchMock.unexpectedCalls.join(", ")
        : undefined
    );

    addCheck(
      `${name}_inbound_attempts_expected`,
      fetchMock.attemptedInboundBodies.length ===
        expectedInboundAttempts,
      [
        `attempts=${fetchMock.attemptedInboundBodies.length}`,
        `expected=${expectedInboundAttempts}`,
      ].join(" ")
    );
  } finally {
    fetchMock.restore();
  }
}

function saveEnv(keys: string[]) {
  const previous: Record<
    string,
    string | undefined
  > = {};

  for (const key of keys) {
    previous[key] = process.env[key];
  }

  return previous;
}

function restoreEnv(
  previous: Record<string, string | undefined>
) {
  for (const [key, value] of Object.entries(
    previous
  )) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

async function run() {
  const envKeys = [
    "WHATSAPP_APP_SECRET",
    "WHATSAPP_VERIFY_TOKEN",
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_URL",
    serviceRoleEnvName,
    "WHATSAPP_INBOUND_WRITE_ENABLED",
    "ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED",
  ];

  const previousEnv = saveEnv(envKeys);
  const originalFetch = globalThis.fetch;

  try {
    process.env.WHATSAPP_APP_SECRET =
      fakeAppSecret;

    process.env.WHATSAPP_VERIFY_TOKEN =
      fakeVerifyToken;

    process.env.NEXT_PUBLIC_SUPABASE_URL =
      "http://localhost:54321";

    process.env[serviceRoleEnvName] =
      "test-service-role-key";

    delete process.env.SUPABASE_URL;

    delete process.env
      .ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED;

    await runNoFetchValidationChecks();

    process.env.WHATSAPP_INBOUND_WRITE_ENABLED =
      "true";

    await expectSuccess(
      "post_single_message_inserted_gate_off",
      whatsappPayload([
        {
          id: "wamid.shadow.inserted",
          body: sensitiveTexts[0],
        },
      ]),
      "inserted"
    );

    await expectSuccess(
      "post_single_message_duplicate_gate_off",
      whatsappPayload([
        {
          id: "wamid.shadow.duplicate",
          body: sensitiveTexts[0],
        },
      ]),
      "duplicate"
    );

    await expectSuccess(
      "post_multi_message_gate_off",
      whatsappPayload([
        {
          id: "wamid.shadow.multi.1",
          body: sensitiveTexts[0],
        },
        {
          id: "wamid.shadow.multi.2",
          body: sensitiveTexts[1],
        },
      ]),
      "inserted"
    );
  } finally {
    restoreEnv(previousEnv);
    globalThis.fetch = originalFetch;
  }

  const failed = checks.filter(
    (check) => !check.ok
  );

  console.log(
    `TOTAL PASS ${checks.length - failed.length}`
  );

  console.log(`TOTAL FAIL ${failed.length}`);

  if (failed.length > 0) {
    console.log(
      `BLOCKERS ${failed
        .map((check) => check.name)
        .join(", ")}`
    );

    process.exit(1);
  }

  console.log("BLOCKERS none");
  console.log("ESTADO FINAL PASS");
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.stack ?? error.message
      : String(error);

  console.error(message);
  process.exit(1);
});