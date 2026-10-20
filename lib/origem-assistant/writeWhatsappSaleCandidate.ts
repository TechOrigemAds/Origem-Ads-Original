export type WhatsappSaleCandidateStatus =
  | "candidate_created"
  | "candidate_duplicate"
  | "candidate_rejected"
  | "candidate_blocked"
  | "candidate_review_required";

export type WhatsappSaleCandidateEvidenceLevel =
  | "none"
  | "weak"
  | "structured"
  | "confirmed_manual"
  | "blocked";

type QueryResult<T> = {
  data: T | null;
  error: { code?: string; message?: string } | null;
};

type InsertQuery = {
  select(columns: string): InsertQuery;
  single<T>(): PromiseLike<QueryResult<T>>;
};

type SelectQuery = {
  select(columns: string): SelectQuery;
  eq(column: string, value: string): SelectQuery;
  maybeSingle<T>(): PromiseLike<QueryResult<T>>;
};

export type WriteWhatsappSaleCandidateSupabaseClient = {
  from(table: string): {
    insert(payload: Record<string, unknown>): InsertQuery;
    select(columns: string): SelectQuery;
  };
};

export type TrustedWhatsappSaleCandidateInput = {
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
  providerMessageId: string;
  inboundEventId?: string | null;
  candidateStatus: WhatsappSaleCandidateStatus;
  decisionCode: string;
  evidenceLevel: WhatsappSaleCandidateEvidenceLevel;
};

export type WriteWhatsappSaleCandidateResult =
  | { status: "inserted"; candidateId: string }
  | { status: "duplicate"; candidateId: string }
  | {
      status: "conflict";
      candidateId: string;
      reason: "duplicate_identity_payload_mismatch";
    }
  | { status: "error"; reason: string };

type WhatsappSaleCandidateRow = {
  id: string;
  sales_source_id: string;
  inbound_event_id: string | null;
  candidate_status: string;
  decision_code: string;
  evidence_level: string;
};

const SAFE_ERROR_REASON = "whatsapp_sale_candidate_write_failed";

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

function toInsertPayload(input: TrustedWhatsappSaleCandidateInput): Record<string, unknown> {
  return {
    tenant_id: input.tenantId,
    mapping_id: input.mappingId,
    sales_source_id: input.salesSourceId,
    provider_message_id: input.providerMessageId,
    inbound_event_id: input.inboundEventId ?? null,
    candidate_status: input.candidateStatus,
    decision_code: input.decisionCode,
    evidence_level: input.evidenceLevel,
  };
}

function isEquivalentExistingRow(
  existing: WhatsappSaleCandidateRow,
  input: TrustedWhatsappSaleCandidateInput
): boolean {
  return (
    existing.sales_source_id === input.salesSourceId &&
    (input.inboundEventId == null || existing.inbound_event_id === input.inboundEventId) &&
    existing.candidate_status === input.candidateStatus &&
    existing.decision_code === input.decisionCode &&
    existing.evidence_level === input.evidenceLevel
  );
}

async function findExistingCandidate(
  supabase: WriteWhatsappSaleCandidateSupabaseClient,
  input: TrustedWhatsappSaleCandidateInput
): Promise<QueryResult<WhatsappSaleCandidateRow>> {
  return await supabase
    .from("whatsapp_sale_candidates")
    .select("id, sales_source_id, inbound_event_id, candidate_status, decision_code, evidence_level")
    .eq("tenant_id", input.tenantId)
    .eq("mapping_id", input.mappingId)
    .eq("provider_message_id", input.providerMessageId)
    .maybeSingle<WhatsappSaleCandidateRow>();
}

export async function writeWhatsappSaleCandidate(
  supabase: WriteWhatsappSaleCandidateSupabaseClient,
  input: TrustedWhatsappSaleCandidateInput
): Promise<WriteWhatsappSaleCandidateResult> {
  try {
    const inserted = await supabase
      .from("whatsapp_sale_candidates")
      .insert(toInsertPayload(input))
      .select("id")
      .single<{ id: string }>();

    if (!inserted.error && inserted.data?.id) {
      return { status: "inserted", candidateId: inserted.data.id };
    }

    if (!isUniqueViolation(inserted.error)) {
      return { status: "error", reason: SAFE_ERROR_REASON };
    }

    const existing = await findExistingCandidate(supabase, input);
    if (existing.error || !existing.data?.id) {
      return { status: "error", reason: SAFE_ERROR_REASON };
    }

    if (isEquivalentExistingRow(existing.data, input)) {
      return { status: "duplicate", candidateId: existing.data.id };
    }

    return {
      status: "conflict",
      candidateId: existing.data.id,
      reason: "duplicate_identity_payload_mismatch",
    };
  } catch {
    return { status: "error", reason: SAFE_ERROR_REASON };
  }
}
