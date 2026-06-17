import { readFileSync } from "node:fs";
import {
  buildFixturesPlan,
  type FixturesPlan,
} from "./plan-whatsapp-receipt-smoke-fixtures";
import { CONTROLLED_SMOKE_REQUIRED_PREFIX } from "./run-whatsapp-receipt-controlled-smoke";

type Check = { name: string; ok: boolean; detail?: string };

function addCheck(
  checks: Check[],
  name: string,
  ok: boolean,
  detail?: string
): void {
  checks.push({ name, ok, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`
  );
}

async function run(): Promise<void> {
  const checks: Check[] = [];
  const plan: FixturesPlan = buildFixturesPlan();

  const setup = plan.setupSteps;
  const teardown = plan.teardownSteps;

  function teardownIdx(
    target: string,
    op: "delete" | "read" | "preserve" = "delete"
  ): number {
    return teardown.findIndex((s) => s.target === target && s.operation === op);
  }

  // ── 1. Setup order (FK-safe, 9 steps) ────────────────────────────────────

  const targets = setup.map((s) => s.target);
  addCheck(checks, "setup_has_9_steps", setup.length === 9, `got ${setup.length}`);
  addCheck(checks, "setup_step1_auth_users", targets[0] === "auth.users");
  addCheck(checks, "setup_step2_tenants", targets[1] === "public.tenants");
  addCheck(checks, "setup_step3_users_profile", targets[2] === "public.users_profile");
  addCheck(checks, "setup_step4_tenant_members", targets[3] === "public.tenant_members");
  addCheck(checks, "setup_step5_sales_sources", targets[4] === "public.sales_sources");
  addCheck(
    checks,
    "setup_step6_whatsapp_mapping",
    targets[5] === "public.whatsapp_phone_number_mappings"
  );
  addCheck(checks, "setup_step7_ads", targets[6] === "public.ads");
  addCheck(checks, "setup_step8_tracking_links", targets[7] === "public.tracking_links");
  addCheck(
    checks,
    "setup_step9_tracking_sessions",
    targets[8] === "public.tracking_sessions"
  );

  // ── 2. Teardown order (FK-safe) ───────────────────────────────────────────

  const attrIdx = teardownIdx("public.attribution_results");
  const ordersDelIdx = teardownIdx("public.orders");
  const eventsIdx = teardownIdx("public.tracking_events");
  const sessionsIdx = teardownIdx("public.tracking_sessions");
  const linksIdx = teardownIdx("public.tracking_links");
  const mappingsIdx = teardownIdx("public.whatsapp_phone_number_mappings");
  const sourcesIdx = teardownIdx("public.sales_sources");
  const membersIdx = teardownIdx("public.tenant_members");
  const profileIdx = teardownIdx("public.users_profile");
  const tenantsIdx = teardownIdx("public.tenants");
  const authDelIdx = teardown.findIndex(
    (s) => s.target === "auth.users" && s.operation === "delete"
  );

  addCheck(
    checks,
    "teardown_attribution_before_orders",
    attrIdx !== -1 && ordersDelIdx !== -1 && attrIdx < ordersDelIdx,
    `attrIdx=${attrIdx} ordersDelIdx=${ordersDelIdx}`
  );
  addCheck(
    checks,
    "teardown_orders_before_tracking_events",
    ordersDelIdx !== -1 && eventsIdx !== -1 && ordersDelIdx < eventsIdx
  );
  addCheck(
    checks,
    "teardown_sessions_before_links",
    sessionsIdx !== -1 && linksIdx !== -1 && sessionsIdx < linksIdx
  );
  addCheck(
    checks,
    "teardown_mappings_before_sources",
    mappingsIdx !== -1 && sourcesIdx !== -1 && mappingsIdx < sourcesIdx
  );
  addCheck(
    checks,
    "teardown_members_profile_before_tenant",
    membersIdx !== -1 &&
      profileIdx !== -1 &&
      tenantsIdx !== -1 &&
      membersIdx < tenantsIdx &&
      profileIdx < tenantsIdx
  );
  addCheck(
    checks,
    "teardown_auth_user_after_tenant",
    authDelIdx !== -1 && tenantsIdx !== -1 && authDelIdx > tenantsIdx
  );

  // ── 3. No whatsapp_inbound_events in teardown deletes ─────────────────────

  addCheck(
    checks,
    "no_whatsapp_inbound_events_in_teardown_deletes",
    !teardown.some(
      (s) => s.operation === "delete" && s.target.includes("whatsapp_inbound_events")
    )
  );

  // ── 4. No broad cleanup by tenant_id alone ────────────────────────────────

  const publicDeletes = teardown.filter(
    (s) =>
      s.operation === "delete" &&
      (s.target.startsWith("public.") || s.target.startsWith("internal."))
  );
  const broadDeletes = publicDeletes.filter(
    (s) =>
      Object.keys(s.filters).length === 1 && "tenant_id" in s.filters
  );
  addCheck(
    checks,
    "no_broad_delete_by_tenant_only",
    broadDeletes.length === 0,
    broadDeletes.length > 0
      ? `broad steps: ${broadDeletes.map((s) => s.target).join(", ")}`
      : undefined
  );

  // ── 5. All public/internal delete steps have tenant isolation ─────────────

  const missingIsolation = publicDeletes.filter((s) => {
    if (s.target === "public.tenants") return !("id" in s.filters);
    return !("tenant_id" in s.filters);
  });
  addCheck(
    checks,
    "all_teardown_public_deletes_have_tenant_isolation",
    missingIsolation.length === 0,
    missingIsolation.length > 0
      ? `missing: ${missingIsolation.map((s) => s.target).join(", ")}`
      : undefined
  );

  // ── 6. All delete steps have prefix guard or fixture-specific key ─────────

  const missingSpecificKey = publicDeletes.filter(
    (s) =>
      !s.prefixGuard &&
      Object.keys(s.filters).filter((k) => k !== "tenant_id" && k !== "status")
        .length === 0
  );
  addCheck(
    checks,
    "all_teardown_steps_have_prefix_or_specific_key",
    missingSpecificKey.length === 0,
    missingSpecificKey.length > 0
      ? `missing: ${missingSpecificKey.map((s) => s.target).join(", ")}`
      : undefined
  );

  // ── 7. phone_number_id passes guard ──────────────────────────────────────

  addCheck(
    checks,
    "phone_number_id_passes_test_smoke_guard",
    /(?:test|fake|smoke|sandbox|fixture)/i.test(plan.canonical.phoneNumberId)
  );
  addCheck(checks, "guard_phone_number_id_passes_guard", plan.guards.phoneNumberIdPassesGuard);

  // ── 8. externalOrderId starts with required prefix ────────────────────────

  addCheck(
    checks,
    "external_order_id_has_required_prefix",
    plan.canonical.externalOrderId.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)
  );

  // ── 9. externalOrderId no UUID shape ──────────────────────────────────────

  addCheck(
    checks,
    "external_order_id_no_uuid_shape",
    !/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(
      plan.canonical.externalOrderId
    )
  );
  addCheck(checks, "guard_external_order_id_no_uuid_shape", plan.guards.externalOrderIdNoUuidShape);

  // ── 10. externalOrderId no timestamp shape ────────────────────────────────

  addCheck(
    checks,
    "external_order_id_no_timestamp_shape",
    !/\d{4}-\d{2}-\d{2}(?:t|T|\s)\d{2}:\d{2}/.test(
      plan.canonical.externalOrderId
    ) && !/\b\d{13}\b/.test(plan.canonical.externalOrderId)
  );
  addCheck(
    checks,
    "guard_external_order_id_no_timestamp_shape",
    plan.guards.externalOrderIdNoTimestampShape
  );

  // ── 11. shortRef is valid ─────────────────────────────────────────────────

  addCheck(
    checks,
    "short_ref_matches_crockford_pattern",
    /^OA-[A-Z2-9]{5}$/.test(plan.canonical.shortRef),
    plan.canonical.shortRef
  );
  addCheck(checks, "guard_short_ref_valid", plan.guards.shortRefValid);

  // ── 11b. tracking_sessions uses ad_id (not tracking_link_id) ────────────

  const trackingSessionStep = setup.find(
    (s) => s.target === "public.tracking_sessions"
  );
  addCheck(
    checks,
    "tracking_sessions_step_has_ad_id",
    "ad_id" in (trackingSessionStep?.fields ?? {})
  );
  addCheck(
    checks,
    "tracking_sessions_step_has_tracking_id",
    "tracking_id" in (trackingSessionStep?.fields ?? {})
  );
  addCheck(
    checks,
    "tracking_sessions_step_no_tracking_link_id",
    !("tracking_link_id" in (trackingSessionStep?.fields ?? {}))
  );
  addCheck(
    checks,
    "tracking_sessions_depends_on_ads_not_tracking_links",
    trackingSessionStep?.dependsOn.includes("public.ads") === true &&
      !trackingSessionStep?.dependsOn.includes("public.tracking_links")
  );
  const trackingLinkStep = setup.find(
    (s) => s.target === "public.tracking_links"
  );
  addCheck(
    checks,
    "tracking_links_step_no_uuid_ad_id",
    !("ad_id" in (trackingLinkStep?.fields ?? {}))
  );

  // ── 12. provider is whatsapp_assistant ────────────────────────────────────

  const salesSourceStep = setup.find(
    (s) => s.target === "public.sales_sources"
  );
  addCheck(
    checks,
    "sales_source_provider_is_whatsapp_assistant",
    salesSourceStep?.fields["provider"] === "whatsapp_assistant"
  );
  addCheck(
    checks,
    "canonical_provider_is_whatsapp_assistant",
    plan.canonical.provider === "whatsapp_assistant"
  );

  // ── 13. sales_source status is active ────────────────────────────────────

  addCheck(
    checks,
    "sales_source_status_is_active",
    salesSourceStep?.fields["status"] === "active"
  );
  addCheck(
    checks,
    "canonical_sales_source_status_is_active",
    plan.canonical.salesSourceStatus === "active"
  );

  // ── 14. blockedRuntimeExecution is true ──────────────────────────────────

  addCheck(
    checks,
    "plan_blocked_runtime_execution_is_true",
    plan.blockedRuntimeExecution === true
  );
  addCheck(
    checks,
    "guards_blocked_runtime_execution_is_true",
    plan.guards.blockedRuntimeExecution === true
  );

  // ── 15. Source does not contain forbidden strings ─────────────────────────

  const planSource = readFileSync(
    "scripts/plan-whatsapp-receipt-smoke-fixtures.ts",
    "utf8"
  );

  const forbidden: [string, string][] = [
    ["createClient", "createClient"],
    ["getSupabaseAdminClient", "getSupabaseAdminClient"],
    [".insert(", "dot_insert"],
    [".update(", "dot_update"],
    [".delete(", "dot_delete"],
    ["fetch(", "fetch_call"],
    ["/api/receipt", "api_receipt"],
    ["/api/sale", "api_sale"],
    ["/api/webhooks/sale", "api_webhooks_sale"],
  ];

  for (const [token, label] of forbidden) {
    addCheck(
      checks,
      `plan_source_no_${label}`,
      !planSource.includes(token),
      planSource.includes(token) ? `FOUND: ${token}` : undefined
    );
  }

  // ── 16. No generated UUID leaks into externalOrderId ─────────────────────

  const ids = plan.generatedIds;
  const externalOrderId = plan.canonical.externalOrderId;
  const leaked = Object.entries(ids).filter(
    ([, v]) => typeof v === "string" && v.length > 8 && externalOrderId.includes(v)
  );
  addCheck(
    checks,
    "no_generated_id_in_external_order_id",
    leaked.length === 0,
    leaked.length > 0 ? `leaked: ${leaked.map(([k]) => k).join(", ")}` : undefined
  );
  addCheck(
    checks,
    "guard_no_generated_id_in_external_order_id",
    plan.guards.noGeneratedIdInExternalOrderId
  );

  // ── 17. Guard consistency ─────────────────────────────────────────────────

  addCheck(
    checks,
    "guards_no_whatsapp_inbound_events_in_teardown",
    plan.guards.noWhatsappInboundEventsInTeardown
  );
  addCheck(
    checks,
    "guards_teardown_attribution_before_orders",
    plan.guards.teardownAttributionBeforeOrders
  );
  addCheck(
    checks,
    "guards_teardown_sessions_before_links",
    plan.guards.teardownSessionsBeforeLinks
  );
  addCheck(
    checks,
    "guards_teardown_mappings_before_sources",
    plan.guards.teardownMappingsBeforeSources
  );
  addCheck(
    checks,
    "guards_teardown_members_profile_before_tenant",
    plan.guards.teardownMembersProfileBeforeTenant
  );
  addCheck(
    checks,
    "guards_all_public_deletes_have_tenant_isolation",
    plan.guards.allPublicTeardownDeletesHaveTenantId
  );
  addCheck(
    checks,
    "guards_all_public_deletes_have_specific_key",
    plan.guards.allPublicTeardownDeletesHaveSpecificKey
  );

  // ── Summary ───────────────────────────────────────────────────────────────

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`\nSUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }

  console.log(`\nSUMMARY PASS ${passed}/${checks.length}`);
}

void run().catch((err) => {
  console.error(
    `FAIL unexpected_error — ${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
});
