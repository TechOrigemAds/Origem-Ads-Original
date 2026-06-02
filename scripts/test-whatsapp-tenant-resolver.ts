import {
  resolveWhatsappTenant,
  type ResolveWhatsappTenantErrorCode,
  type ResolveWhatsappTenantResult,
} from "../lib/origem-assistant/resolveWhatsappTenant";

type MappingRow = {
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

type QueryError = { message: string; code?: string };
type QueryResult<T> = { data: T | null; error: QueryError | null };

type FakeData = {
  mappings?: MappingRow[];
  salesSources?: SalesSourceRow[];
  mappingError?: QueryError;
  salesSourceError?: QueryError;
};

type Check = { name: string; ok: boolean; detail?: string };

class FakeMappingQuery implements PromiseLike<QueryResult<MappingRow[]>> {
  private filters = new Map<string, string>();
  private rowLimit: number | null = null;

  constructor(private readonly data: FakeData) {}

  select(_columns: string) {
    void _columns;
    return this;
  }

  eq(column: string, value: string) {
    this.filters.set(column, value);
    return this;
  }

  limit(count: number) {
    this.rowLimit = count;
    return this;
  }

  then<TResult1 = QueryResult<MappingRow[]>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<MappingRow[]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }

  private execute(): QueryResult<MappingRow[]> {
    if (this.data.mappingError) {
      return { data: null, error: this.data.mappingError };
    }

    let rows = [...(this.data.mappings ?? [])];
    for (const [column, value] of this.filters) {
      rows = rows.filter((row) => String(row[column as keyof MappingRow]) === value);
    }

    if (this.rowLimit !== null) {
      rows = rows.slice(0, this.rowLimit);
    }

    return { data: rows, error: null };
  }
}

class FakeSingleQuery {
  private filters = new Map<string, string>();

  constructor(private readonly data: FakeData) {}

  select(_columns: string) {
    void _columns;
    return this;
  }

  eq(column: string, value: string) {
    this.filters.set(column, value);
    return this;
  }

  async maybeSingle<T>(): Promise<QueryResult<T>> {
    if (this.data.salesSourceError) {
      return { data: null, error: this.data.salesSourceError };
    }

    let rows = [...(this.data.salesSources ?? [])];
    for (const [column, value] of this.filters) {
      rows = rows.filter((row) => String(row[column as keyof SalesSourceRow]) === value);
    }

    return { data: (rows[0] as T | undefined) ?? null, error: null };
  }
}

class FakeSupabase {
  constructor(private readonly data: FakeData) {}

  from(table: string) {
    if (table === "whatsapp_phone_number_mappings") {
      return new FakeMappingQuery(this.data);
    }

    if (table === "sales_sources") {
      return new FakeSingleQuery(this.data);
    }

    throw new Error(`unexpected_table:${table}`);
  }
}

const tenantA = "00000000-0000-4000-8000-000000000001";
const tenantB = "00000000-0000-4000-8000-000000000002";
const sourceA = "00000000-0000-4000-8000-000000000101";
const phoneA = "1234567890";
const businessA = "waba_123";

function activeMapping(overrides: Partial<MappingRow> = {}): MappingRow {
  return {
    id: "00000000-0000-4000-8000-000000000201",
    tenant_id: tenantA,
    sales_source_id: sourceA,
    phone_number_id: phoneA,
    business_account_id: businessA,
    status: "active",
    ...overrides,
  };
}

function activeSalesSource(overrides: Partial<SalesSourceRow> = {}): SalesSourceRow {
  return {
    id: sourceA,
    tenant_id: tenantA,
    provider: "whatsapp_assistant",
    status: "active",
    ...overrides,
  };
}

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function expectFailure(
  result: ResolveWhatsappTenantResult,
  code: ResolveWhatsappTenantErrorCode
): boolean {
  return !result.ok && result.code === code;
}

async function run() {
  const checks: Check[] = [];

  const cases: Array<{
    name: string;
    phoneNumberId: string | null | undefined;
    businessAccountId?: string | null;
    data: FakeData;
    expect: (result: ResolveWhatsappTenantResult) => boolean;
    detail: string;
  }> = [
    {
      name: "phone_number_missing",
      phoneNumberId: null,
      data: {},
      expect: (result) => expectFailure(result, "whatsapp_mapping_phone_number_missing"),
      detail: "null phoneNumberId rejected before storage",
    },
    {
      name: "phone_number_edge_whitespace",
      phoneNumberId: ` ${phoneA}`,
      data: {},
      expect: (result) => expectFailure(result, "whatsapp_mapping_phone_number_missing"),
      detail: "edge whitespace rejected without trim",
    },
    {
      name: "zero_mappings",
      phoneNumberId: phoneA,
      data: { mappings: [], salesSources: [activeSalesSource()] },
      expect: (result) => expectFailure(result, "whatsapp_mapping_source_not_found"),
      detail: "no active mapping",
    },
    {
      name: "multiple_mappings",
      phoneNumberId: phoneA,
      data: {
        mappings: [
          activeMapping(),
          activeMapping({ id: "00000000-0000-4000-8000-000000000202" }),
        ],
        salesSources: [activeSalesSource()],
      },
      expect: (result) => expectFailure(result, "whatsapp_mapping_multiple_sources"),
      detail: "limit 2 detects ambiguity",
    },
    {
      name: "valid_active_mapping",
      phoneNumberId: phoneA,
      businessAccountId: businessA,
      data: { mappings: [activeMapping()], salesSources: [activeSalesSource()] },
      expect: (result) =>
        result.ok &&
        result.tenantId === tenantA &&
        result.mappingId === "00000000-0000-4000-8000-000000000201" &&
        result.salesSourceId === sourceA,
      detail: "tenant resolved server-side",
    },
    {
      name: "business_account_mismatch",
      phoneNumberId: phoneA,
      businessAccountId: "waba_other",
      data: { mappings: [activeMapping()], salesSources: [activeSalesSource()] },
      expect: (result) => expectFailure(result, "whatsapp_mapping_business_account_mismatch"),
      detail: "configured business account guard",
    },
    {
      name: "sales_source_inactive",
      phoneNumberId: phoneA,
      businessAccountId: businessA,
      data: {
        mappings: [activeMapping()],
        salesSources: [activeSalesSource({ status: "inactive" })],
      },
      expect: (result) => expectFailure(result, "whatsapp_mapping_source_inactive"),
      detail: "inactive source blocked",
    },
    {
      name: "sales_source_provider_mismatch",
      phoneNumberId: phoneA,
      businessAccountId: businessA,
      data: {
        mappings: [activeMapping()],
        salesSources: [activeSalesSource({ provider: "other_provider" })],
      },
      expect: (result) => expectFailure(result, "whatsapp_mapping_source_provider_mismatch"),
      detail: "provider must be whatsapp_assistant",
    },
    {
      name: "tenant_source_mismatch",
      phoneNumberId: phoneA,
      businessAccountId: businessA,
      data: {
        mappings: [activeMapping()],
        salesSources: [activeSalesSource({ tenant_id: tenantB })],
      },
      expect: (result) => expectFailure(result, "whatsapp_mapping_tenant_source_mismatch"),
      detail: "mapping tenant must match sales source tenant",
    },
    {
      name: "storage_query_error",
      phoneNumberId: phoneA,
      data: {
        mappingError: { message: "relation does not exist", code: "42P01" },
      },
      expect: (result) => expectFailure(result, "whatsapp_mapping_storage_not_available"),
      detail: "storage/table error is sanitized",
    },
  ];

  for (const testCase of cases) {
    const result = await resolveWhatsappTenant({
      supabase: new FakeSupabase(testCase.data),
      phoneNumberId: testCase.phoneNumberId,
      businessAccountId: testCase.businessAccountId,
    });
    addCheck(checks, testCase.name, testCase.expect(result), testCase.detail);
  }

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
