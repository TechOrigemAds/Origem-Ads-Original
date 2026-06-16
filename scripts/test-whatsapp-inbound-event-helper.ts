import { readFileSync } from "node:fs";
import {
  WHATSAPP_INBOUND_WRITE_FLAG,
  persistWhatsappInboundEvent,
  type WhatsappInboundEventSupabaseClient,
} from "../lib/origem-assistant/persistWhatsappInboundEvent";

type Check = { name: string; ok: boolean; detail?: string };
type InsertMode = "success" | "duplicate" | "error";

class FakeInsertQuery {
  constructor(private readonly mode: InsertMode) {}

  select(_columns: string) {
    void _columns;
    return this;
  }

  async single<T>() {
    if (this.mode === "duplicate") {
      return { data: null, error: { code: "23505", message: "duplicate key value" } };
    }

    if (this.mode === "error") {
      return { data: null, error: { code: "XX000", message: "database failed" } };
    }

    return {
      data: { id: "00000000-0000-4000-8000-000000000301" } as T,
      error: null,
    };
  }
}

class FakeSupabase implements WhatsappInboundEventSupabaseClient {
  readonly inserts: Array<{ table: string; payload: Record<string, unknown> }> = [];

  constructor(private readonly mode: InsertMode = "success") {}

  from(table: string) {
    return {
      insert: (payload: Record<string, unknown>) => {
        this.inserts.push({ table, payload });
        return new FakeInsertQuery(this.mode);
      },
    };
  }
}

const baseInput = {
  tenantId: "00000000-0000-4000-8000-000000000001",
  salesSourceId: "00000000-0000-4000-8000-000000000101",
  mappingId: "00000000-0000-4000-8000-000000000201",
  phoneNumberId: "phone_number_id_123",
  businessAccountId: "business_account_id_123",
  providerMessageId: "wamid.test.message",
  fromPhoneHash: "sha256:from-phone-hash",
  messageType: "text",
  messageText: "venda 120",
  payloadDigest: "sha256:payload-digest",
  receivedAt: "2026-06-14T00:00:00.000Z",
};

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

async function run() {
  const checks: Check[] = [];

  addCheck(
    checks,
    "inbound_write_flag_name",
    WHATSAPP_INBOUND_WRITE_FLAG === "WHATSAPP_INBOUND_WRITE_ENABLED"
  );

  const disabledSupabase = new FakeSupabase();
  const disabled = await persistWhatsappInboundEvent({
    supabase: disabledSupabase,
    ...baseInput,
    env: {},
  });
  addCheck(
    checks,
    "gate_disabled_no_write",
    !disabled.ok &&
      disabled.status === "skipped" &&
      disabled.reason === "whatsapp_inbound_write_disabled" &&
      disabledSupabase.inserts.length === 0
  );

  for (const testCase of [
    {
      name: "provider_message_id_blank_skipped",
      patch: { providerMessageId: " " },
      reason: "whatsapp_inbound_provider_message_id_missing",
    },
    {
      name: "phone_number_id_blank_skipped",
      patch: { phoneNumberId: " " },
      reason: "whatsapp_inbound_phone_number_id_missing",
    },
    {
      name: "message_type_blank_skipped",
      patch: { messageType: " " },
      reason: "whatsapp_inbound_message_type_missing",
    },
  ]) {
    const supabase = new FakeSupabase();
    const result = await persistWhatsappInboundEvent({
      supabase,
      ...baseInput,
      ...testCase.patch,
      env: { WHATSAPP_INBOUND_WRITE_ENABLED: "true" },
    });
    addCheck(
      checks,
      testCase.name,
      !result.ok &&
        result.status === "skipped" &&
        result.reason === testCase.reason &&
        supabase.inserts.length === 0
    );
  }

  const duplicateSupabase = new FakeSupabase("duplicate");
  const duplicate = await persistWhatsappInboundEvent({
    supabase: duplicateSupabase,
    ...baseInput,
    env: { WHATSAPP_INBOUND_WRITE_ENABLED: "true" },
  });
  addCheck(
    checks,
    "duplicate_unique_violation_is_idempotent",
    duplicate.ok && duplicate.status === "duplicate" && duplicateSupabase.inserts.length === 1
  );

  const errorSupabase = new FakeSupabase("error");
  const error = await persistWhatsappInboundEvent({
    supabase: errorSupabase,
    ...baseInput,
    env: { WHATSAPP_INBOUND_WRITE_ENABLED: "true" },
  });
  addCheck(
    checks,
    "supabase_error_is_sanitized",
    !error.ok &&
      error.status === "error" &&
      error.reason === "whatsapp_inbound_insert_failed" &&
      !JSON.stringify(error).includes("database failed")
  );

  const successSupabase = new FakeSupabase();
  const inserted = await persistWhatsappInboundEvent({
    supabase: successSupabase,
    ...baseInput,
    env: { WHATSAPP_INBOUND_WRITE_ENABLED: "true" },
  });
  addCheck(
    checks,
    "insert_targets_only_whatsapp_inbound_events",
    inserted.ok &&
      inserted.status === "inserted" &&
      successSupabase.inserts.length === 1 &&
      successSupabase.inserts[0]?.table === "whatsapp_inbound_events"
  );
  addCheck(
    checks,
    "insert_payload_has_no_raw_payload_or_plain_phone",
    !("raw_payload" in successSupabase.inserts[0].payload) &&
      !("rawPayload" in successSupabase.inserts[0].payload) &&
      !("phone" in successSupabase.inserts[0].payload) &&
      !("from" in successSupabase.inserts[0].payload)
  );

  const helperSource = readFileSync("lib/origem-assistant/persistWhatsappInboundEvent.ts", "utf8");
  addCheck(
    checks,
    "helper_does_not_reference_order_or_attribution_tables",
    !/writeCanonicalOrder|orders|attribution_results|radar|api\/receipt|api\/sale|webhooks\/sale/.test(helperSource)
  );

  const passed = checks.filter((check) => check.ok).length;
  if (passed !== checks.length) {
    console.log(`SUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }

  console.log(`SUMMARY PASS ${passed}/${checks.length}`);
}

void run().catch((error) => {
  console.error(`FAIL unexpected_error - ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
