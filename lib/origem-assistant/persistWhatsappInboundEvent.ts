export const WHATSAPP_INBOUND_WRITE_FLAG = "WHATSAPP_INBOUND_WRITE_ENABLED" as const;

type InsertResult<T> = {
  data: T | null;
  error: { code?: string; message?: string } | null;
};

type InsertQuery = {
  select(columns: string): InsertQuery;
  single<T>(): PromiseLike<InsertResult<T>>;
};

export type WhatsappInboundEventSupabaseClient = {
  from(table: string): {
    insert(payload: Record<string, unknown>): InsertQuery;
  };
};

export type PersistWhatsappInboundEventInput = {
  supabase: WhatsappInboundEventSupabaseClient;
  tenantId: string;
  salesSourceId: string;
  mappingId: string;
  phoneNumberId: string;
  businessAccountId?: string | null;
  providerMessageId: string;
  fromPhoneHash?: string | null;
  messageType: string;
  messageText?: string | null;
  payloadDigest?: string | null;
  receivedAt?: string | null;
  env?: Partial<NodeJS.ProcessEnv>;
};

export type PersistWhatsappInboundEventResult =
  | { ok: true; status: "inserted"; inboundEventId: string }
  | { ok: true; status: "duplicate" }
  | { ok: false; status: "skipped"; reason: string }
  | { ok: false; status: "error"; reason: string };

type InboundInsertRow = {
  id: string;
};

type PersistWhatsappInboundEventFailure = Extract<PersistWhatsappInboundEventResult, { ok: false }>;

type RequiredTrimResult = { ok: true; value: string } | PersistWhatsappInboundEventFailure;

type OptionalTrimResult = { ok: true; value: string | null } | PersistWhatsappInboundEventFailure;

function trimRequired(value: string, reason: string): RequiredTrimResult {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) {
    return { ok: false, status: "skipped", reason };
  }
  return { ok: true, value: trimmed };
}

function trimOptional(value: string | null | undefined, reason: string): OptionalTrimResult {
  if (value == null) return { ok: true, value: null };

  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, status: "skipped", reason };
  }

  return { ok: true, value: trimmed };
}

function hasForbiddenPayloadKey(input: Record<string, unknown>): boolean {
  return [
    "raw_payload",
    "rawPayload",
    "payload",
    "fromPhone",
    "from_phone",
    "phone",
    "from",
  ].some((key) => Object.prototype.hasOwnProperty.call(input, key));
}

function isDuplicateError(error: { code?: string; message?: string }): boolean {
  return error.code === "23505";
}

export async function persistWhatsappInboundEvent(
  input: PersistWhatsappInboundEventInput
): Promise<PersistWhatsappInboundEventResult> {
  if (hasForbiddenPayloadKey(input as unknown as Record<string, unknown>)) {
    return { ok: false, status: "skipped", reason: "whatsapp_inbound_forbidden_payload_field" };
  }

  const phoneNumberId = trimRequired(input.phoneNumberId, "whatsapp_inbound_phone_number_id_missing");
  if (!phoneNumberId.ok) return phoneNumberId;

  const providerMessageId = trimRequired(input.providerMessageId, "whatsapp_inbound_provider_message_id_missing");
  if (!providerMessageId.ok) return providerMessageId;

  const messageType = trimRequired(input.messageType, "whatsapp_inbound_message_type_missing");
  if (!messageType.ok) return messageType;

  const tenantId = trimRequired(input.tenantId, "whatsapp_inbound_tenant_id_missing");
  if (!tenantId.ok) return tenantId;

  const salesSourceId = trimRequired(input.salesSourceId, "whatsapp_inbound_sales_source_id_missing");
  if (!salesSourceId.ok) return salesSourceId;

  const mappingId = trimRequired(input.mappingId, "whatsapp_inbound_mapping_id_missing");
  if (!mappingId.ok) return mappingId;

  const businessAccountId = trimOptional(input.businessAccountId, "whatsapp_inbound_business_account_id_invalid");
  if (!businessAccountId.ok) return businessAccountId;

  const fromPhoneHash = trimOptional(input.fromPhoneHash, "whatsapp_inbound_from_phone_hash_invalid");
  if (!fromPhoneHash.ok) return fromPhoneHash;

  const payloadDigest = trimOptional(input.payloadDigest, "whatsapp_inbound_payload_digest_invalid");
  if (!payloadDigest.ok) return payloadDigest;

  const receivedAt = trimOptional(input.receivedAt, "whatsapp_inbound_received_at_invalid");
  if (!receivedAt.ok) return receivedAt;

  const env = input.env ?? process.env;
  if (env[WHATSAPP_INBOUND_WRITE_FLAG] !== "true") {
    return { ok: false, status: "skipped", reason: "whatsapp_inbound_write_disabled" };
  }

  const payload: Record<string, unknown> = {
    tenant_id: tenantId.value,
    sales_source_id: salesSourceId.value,
    mapping_id: mappingId.value,
    phone_number_id: phoneNumberId.value,
    provider_message_id: providerMessageId.value,
    message_type: messageType.value,
    ...(businessAccountId.value ? { business_account_id: businessAccountId.value } : {}),
    ...(fromPhoneHash.value ? { from_phone_hash: fromPhoneHash.value } : {}),
    ...(typeof input.messageText === "string" ? { message_text: input.messageText } : {}),
    ...(payloadDigest.value ? { payload_digest: payloadDigest.value } : {}),
    ...(receivedAt.value ? { received_at: receivedAt.value } : {}),
  };

  const { data, error } = await input.supabase
    .from("whatsapp_inbound_events")
    .insert(payload)
    .select("id")
    .single<InboundInsertRow>();

  if (!error && data?.id) {
    return { ok: true, status: "inserted", inboundEventId: data.id };
  }

  if (error && isDuplicateError(error)) {
    return { ok: true, status: "duplicate" };
  }

  return { ok: false, status: "error", reason: "whatsapp_inbound_insert_failed" };
}
