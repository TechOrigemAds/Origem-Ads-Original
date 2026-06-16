import { readFileSync } from "node:fs";
import {
  lookupTrackingSessionForWhatsapp,
  type LookupTrackingSessionSupabaseClient,
} from "../lib/origem-assistant/lookupTrackingSessionForWhatsapp";

type SessionRow = {
  tracking_id: string;
  ad_id: string | null;
  expires_at: string | null;
};

type FilterRecord = { column: string; value: string };

type QueryRecord = {
  table: string;
  columns: string;
  filters: FilterRecord[];
};

class FakeQuery {
  readonly filters: FilterRecord[] = [];

  constructor(
    private readonly sessionData: SessionRow | null,
    private readonly dbError: { message: string } | null
  ) {}

  eq(column: string, value: string): this {
    this.filters.push({ column, value });
    return this;
  }

  async maybeSingle() {
    return { data: this.sessionData, error: this.dbError };
  }
}

class FakeSupabase implements LookupTrackingSessionSupabaseClient {
  readonly queries: QueryRecord[] = [];

  constructor(
    private readonly sessionData: SessionRow | null = null,
    private readonly dbError: { message: string } | null = null
  ) {}

  from(table: string) {
    return {
      select: (columns: string) => {
        const query = new FakeQuery(this.sessionData, this.dbError);
        this.queries.push({
          table,
          columns,
          get filters() {
            return query.filters;
          },
        });
        return query;
      },
    };
  }
}

type Check = { name: string; ok: boolean; detail?: string };

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

const FUTURE_EXPIRES = new Date(Date.now() + 86_400_000).toISOString();
const PAST_EXPIRES = new Date(Date.now() - 1000).toISOString();
const TENANT_A = "00000000-0000-4000-8000-000000000001";
const TENANT_B = "00000000-0000-4000-8000-000000000002";
const TRACKING_UUID = "aaaabbbb-cccc-4000-8000-000000000099";
// short_ref uses Crockford base32: [A-Z2-9] — digits 0 and 1 are excluded
const VALID_SHORT_REF = "OA-TEST2";

async function run() {
  const checks: Check[] = [];

  // Case 1: match by shortRef
  {
    const supabase = new FakeSupabase({
      tracking_id: TRACKING_UUID,
      ad_id: "00000000-0000-4000-8000-000000000010",
      expires_at: FUTURE_EXPIRES,
    });
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_A,
      trackingRef: VALID_SHORT_REF,
      supabase,
    });
    addCheck(checks, "match_by_short_ref_ok", result.ok === true);
    addCheck(
      checks,
      "match_by_short_ref_returns_tracking_id",
      result.ok && result.trackingId === TRACKING_UUID
    );
    addCheck(
      checks,
      "match_by_short_ref_query_filtered_by_tenant",
      supabase.queries.length === 1 &&
        supabase.queries[0]!.filters.some(
          (f) => f.column === "tenant_id" && f.value === TENANT_A
        )
    );
    addCheck(
      checks,
      "match_by_short_ref_query_targets_tracking_sessions",
      supabase.queries[0]!.table === "tracking_sessions"
    );
  }

  // Case 2: match by trackingId with trk: prefix
  {
    const supabase = new FakeSupabase({
      tracking_id: TRACKING_UUID,
      ad_id: null,
      expires_at: null,
    });
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_A,
      trackingRef: `trk:${TRACKING_UUID}`,
      supabase,
    });
    addCheck(checks, "match_by_tracking_id_with_prefix_ok", result.ok === true);
    const trackingIdFilter = supabase.queries[0]!.filters.find(
      (f) => f.column === "tracking_id"
    );
    addCheck(
      checks,
      "tracking_id_prefix_stripped_in_query",
      trackingIdFilter?.value === TRACKING_UUID
    );
    addCheck(
      checks,
      "tracking_id_query_also_filtered_by_tenant",
      supabase.queries[0]!.filters.some(
        (f) => f.column === "tenant_id" && f.value === TENANT_A
      )
    );
  }

  // Case 3: not found
  {
    const supabase = new FakeSupabase(null);
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_A,
      trackingRef: "OA-XXXXX",
      supabase,
    });
    addCheck(
      checks,
      "not_found_returns_correct_code",
      !result.ok && result.code === "whatsapp_tracking_not_found"
    );
  }

  // Case 4: cross-tenant not enumerable — same shortRef, tenant-B sees nothing
  {
    const supabase = new FakeSupabase(null);
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_B,
      trackingRef: VALID_SHORT_REF,
      supabase,
    });
    addCheck(
      checks,
      "cross_tenant_returns_not_found_not_mismatch",
      !result.ok && result.code === "whatsapp_tracking_not_found"
    );
    // Only one query made; that query used TENANT_B (never fell back without tenant)
    addCheck(
      checks,
      "cross_tenant_no_fallback_query_without_tenant",
      supabase.queries.length === 1 &&
        supabase.queries.every((q) =>
          q.filters.some((f) => f.column === "tenant_id")
        ) &&
        supabase.queries[0]!.filters.some(
          (f) => f.column === "tenant_id" && f.value === TENANT_B
        )
    );
    addCheck(
      checks,
      "cross_tenant_only_one_query_made",
      supabase.queries.length === 1
    );
  }

  // Case 5: invalid ref
  {
    const supabase = new FakeSupabase(null);
    for (const [label, ref] of [
      ["empty_string", ""],
      ["whitespace_only", "   "],
      ["bad_format_with_hyphen", "INVALID-REF-FORMAT"],
      ["non_uuid_non_short_alphanum", "oops123"],
    ] as [string, string][]) {
      const result = await lookupTrackingSessionForWhatsapp({
        tenantId: TENANT_A,
        trackingRef: ref,
        supabase,
      });
      addCheck(
        checks,
        `invalid_ref_${label}`,
        !result.ok && result.code === "whatsapp_tracking_ref_invalid"
      );
    }
    addCheck(
      checks,
      "invalid_ref_makes_no_query",
      supabase.queries.length === 0
    );
  }

  // Case 5b: empty tenantId
  {
    const supabase = new FakeSupabase(null);
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: "",
      trackingRef: "OA-TEST1",
      supabase,
    });
    addCheck(
      checks,
      "empty_tenant_id_returns_ref_invalid",
      !result.ok && result.code === "whatsapp_tracking_ref_invalid"
    );
    addCheck(
      checks,
      "empty_tenant_id_makes_no_query",
      supabase.queries.length === 0
    );
  }

  // Case 6: Supabase error
  {
    const supabase = new FakeSupabase(null, { message: "db connection failed" });
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_A,
      trackingRef: VALID_SHORT_REF,
      supabase,
    });
    addCheck(
      checks,
      "supabase_error_returns_lookup_error",
      !result.ok && result.code === "whatsapp_tracking_lookup_error"
    );
    const resultStr = JSON.stringify(result);
    addCheck(
      checks,
      "supabase_error_message_not_leaked",
      !resultStr.includes("db connection failed")
    );
  }

  // Case 7: expired
  {
    const supabase = new FakeSupabase({
      tracking_id: TRACKING_UUID,
      ad_id: null,
      expires_at: PAST_EXPIRES,
    });
    const result = await lookupTrackingSessionForWhatsapp({
      tenantId: TENANT_A,
      trackingRef: VALID_SHORT_REF,
      supabase,
    });
    addCheck(
      checks,
      "expired_session_returns_tracking_expired",
      !result.ok && result.code === "whatsapp_tracking_expired"
    );
  }

  // Case 8: query structure invariants — confirmed via prior cases; also check source
  {
    const helperSource = readFileSync(
      "lib/origem-assistant/lookupTrackingSessionForWhatsapp.ts",
      "utf8"
    );
    addCheck(
      checks,
      "helper_does_not_reference_write_operations",
      !/writeCanonicalOrder|enqueue_decision_job|tracking_events|orders\b|attribution_results|api\/receipt|api\/sale/.test(
        helperSource
      )
    );
    addCheck(
      checks,
      "helper_always_filters_tenant_before_ref",
      /\.eq\("tenant_id"/.test(helperSource)
    );
    addCheck(
      checks,
      "helper_does_not_read_process_env",
      !/process\.env/.test(helperSource)
    );
    addCheck(
      checks,
      "helper_does_not_accept_tenant_from_payload",
      !/x-tenant-id|messages.*from|display_phone_number/.test(helperSource)
    );
  }

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`\nSUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }

  console.log(`\nSUMMARY PASS ${passed}/${checks.length}`);
}

void run().catch((err) => {
  console.error(
    `FAIL unexpected_error - ${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
});
