type QueryResult<T> = {
  data: T | null;
  error: { message?: string; code?: string } | null;
};

type MappingQueryBuilder = PromiseLike<QueryResult<WhatsappPhoneNumberMappingRow[]>> & {
  select(columns: string): MappingQueryBuilder;
  eq(column: string, value: string): MappingQueryBuilder;
  limit(count: number): MappingQueryBuilder;
};

type SingleQueryBuilder = {
  select(columns: string): SingleQueryBuilder;
  eq(column: string, value: string): SingleQueryBuilder;
  maybeSingle<T>(): PromiseLike<QueryResult<T>>;
};

type WhatsappTenantResolverClient = {
  from(table: string): MappingQueryBuilder | SingleQueryBuilder;
};

type WhatsappPhoneNumberMappingRow = {
  id: string;
  tenant_id: string;
  sales_source_id: string;
  phone_number_id: string;
  business_account_id: string | null;
  status: string;
};

type SalesSourceRow = {
  id: string;
  tenant_id: string;
  provider: string;
  status: string;
};

export type ResolveWhatsappTenantErrorCode =
  | "whatsapp_mapping_phone_number_missing"
  | "whatsapp_mapping_storage_not_available"
  | "whatsapp_mapping_source_not_found"
  | "whatsapp_mapping_multiple_sources"
  | "whatsapp_mapping_business_account_mismatch"
  | "whatsapp_mapping_source_inactive"
  | "whatsapp_mapping_source_provider_mismatch"
  | "whatsapp_mapping_tenant_source_mismatch"
  | "whatsapp_mapping_server_error";

export type ResolveWhatsappTenantInput = {
  supabase: WhatsappTenantResolverClient;
  phoneNumberId: string | null | undefined;
  businessAccountId?: string | null;
};

export type ResolveWhatsappTenantSuccess = {
  ok: true;
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
};

export type ResolveWhatsappTenantFailure = {
  ok: false;
  code: ResolveWhatsappTenantErrorCode;
};

export type ResolveWhatsappTenantResult =
  | ResolveWhatsappTenantSuccess
  | ResolveWhatsappTenantFailure;

function isMissingPhoneNumberId(value: string | null | undefined): value is null | undefined {
  return typeof value !== "string" || value.length === 0 || value !== value.trim();
}

function isMappingQueryBuilder(value: MappingQueryBuilder | SingleQueryBuilder): value is MappingQueryBuilder {
  return typeof (value as MappingQueryBuilder).limit === "function";
}

function isSingleQueryBuilder(value: MappingQueryBuilder | SingleQueryBuilder): value is SingleQueryBuilder {
  return typeof (value as SingleQueryBuilder).maybeSingle === "function";
}

export async function resolveWhatsappTenant(
  input: ResolveWhatsappTenantInput
): Promise<ResolveWhatsappTenantResult> {
  if (isMissingPhoneNumberId(input.phoneNumberId)) {
    return { ok: false, code: "whatsapp_mapping_phone_number_missing" };
  }

  const mappingQuery = input.supabase.from("whatsapp_phone_number_mappings");
  if (!isMappingQueryBuilder(mappingQuery)) {
    return { ok: false, code: "whatsapp_mapping_storage_not_available" };
  }

  const mappingsResult = await mappingQuery
    .select("id, tenant_id, sales_source_id, phone_number_id, business_account_id, status")
    .eq("phone_number_id", input.phoneNumberId)
    .eq("status", "active")
    .limit(2);

  if (mappingsResult.error) {
    return { ok: false, code: "whatsapp_mapping_storage_not_available" };
  }

  const mappings = mappingsResult.data ?? [];
  if (mappings.length === 0) {
    return { ok: false, code: "whatsapp_mapping_source_not_found" };
  }

  if (mappings.length > 1) {
    return { ok: false, code: "whatsapp_mapping_multiple_sources" };
  }

  const mapping = mappings[0];
  if (mapping.status !== "active") {
    return { ok: false, code: "whatsapp_mapping_source_inactive" };
  }

  if (mapping.business_account_id) {
    if (!input.businessAccountId || input.businessAccountId !== mapping.business_account_id) {
      return { ok: false, code: "whatsapp_mapping_business_account_mismatch" };
    }
  }

  const salesSourceQuery = input.supabase.from("sales_sources");
  if (!isSingleQueryBuilder(salesSourceQuery)) {
    return { ok: false, code: "whatsapp_mapping_server_error" };
  }

  const salesSourceResult = await salesSourceQuery
    .select("id, tenant_id, provider, status")
    .eq("id", mapping.sales_source_id)
    .maybeSingle<SalesSourceRow>();

  if (salesSourceResult.error) {
    return { ok: false, code: "whatsapp_mapping_server_error" };
  }

  if (!salesSourceResult.data) {
    return { ok: false, code: "whatsapp_mapping_source_not_found" };
  }

  const salesSource = salesSourceResult.data;
  if (salesSource.status !== "active") {
    return { ok: false, code: "whatsapp_mapping_source_inactive" };
  }

  if (salesSource.provider !== "whatsapp_assistant") {
    return { ok: false, code: "whatsapp_mapping_source_provider_mismatch" };
  }

  if (salesSource.tenant_id !== mapping.tenant_id) {
    return { ok: false, code: "whatsapp_mapping_tenant_source_mismatch" };
  }

  return {
    ok: true,
    tenantId: mapping.tenant_id,
    mappingId: mapping.id,
    salesSourceId: salesSource.id,
  };
}
