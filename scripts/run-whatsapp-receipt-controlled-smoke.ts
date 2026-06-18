export const CONTROLLED_SMOKE_REQUIRED_PREFIX =
  "origem_smoke_whatsapp_receipt_" as const;

export const CONTROLLED_SMOKE_REQUIRED_PROVIDER = "whatsapp_assistant" as const;

export type ControlledSmokeMode =
  | "plan-only"
  | "dry-run-local"
  | "fixture-checker-plan"
  | "execute-controlled";

export type ControlledSmokeEnvironment =
  | "local"
  | "preview"
  | "homolog"
  | "production";

export type ControlledSmokeKillSwitchState = "off" | "on";

export type ControlledSmokeReasonCode =
  | "whatsapp_controlled_smoke_plan_ok"
  | "whatsapp_controlled_smoke_mode_blocked"
  | "whatsapp_controlled_smoke_environment_missing"
  | "whatsapp_controlled_smoke_environment_blocked"
  | "whatsapp_controlled_smoke_required_field_missing"
  | "whatsapp_controlled_smoke_forbidden_parameter"
  | "whatsapp_controlled_smoke_edge_whitespace"
  | "whatsapp_controlled_smoke_tracking_missing"
  | "whatsapp_controlled_smoke_event_id_missing"
  | "whatsapp_controlled_smoke_invalid_amount"
  | "whatsapp_controlled_smoke_currency_unsupported"
  | "whatsapp_controlled_smoke_prefix_invalid"
  | "whatsapp_controlled_smoke_provider_invalid"
  | "whatsapp_controlled_smoke_kill_switch_state_invalid"
  | "whatsapp_controlled_smoke_fake_kill_switch_invalid"
  | "whatsapp_controlled_smoke_fake_cross_tenant_ok"
  | "whatsapp_controlled_smoke_fake_cross_tenant_mapping_mismatch"
  | "whatsapp_controlled_smoke_fake_cross_tenant_auth_mismatch"
  | "whatsapp_controlled_smoke_fake_replay_new"
  | "whatsapp_controlled_smoke_fake_replay_duplicate"
  | "whatsapp_controlled_smoke_fake_replay_amount_mismatch"
  | "whatsapp_controlled_smoke_fake_replay_tracking_mismatch"
  | "whatsapp_controlled_smoke_fake_provider_invalid"
  | "whatsapp_controlled_smoke_fake_mapping_status_invalid"
  | "whatsapp_controlled_smoke_fake_tenant_auth_mismatch"
  | "whatsapp_controlled_smoke_tenant_auth_mismatch"
  | "whatsapp_controlled_smoke_tracking_tenant_mismatch"
  | "whatsapp_controlled_smoke_sales_source_tenant_mismatch"
  | "whatsapp_controlled_smoke_mapping_tenant_mismatch"
  | "whatsapp_controlled_smoke_mapping_sales_source_mismatch"
  | "whatsapp_controlled_smoke_sales_source_status_invalid"
  | "whatsapp_controlled_smoke_phone_number_not_test_fixture"
  | "whatsapp_controlled_smoke_deterministic_identifier_invalid";

export type FakeTenantAuth = {
  tenantId: string;
  userId: string;
  authContextTenantId: string;
  isTestTenant: true;
};

export type FakeWhatsappMapping = {
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
  phoneNumberId: string;
  businessAccountId: string | "none";
  provider: typeof CONTROLLED_SMOKE_REQUIRED_PROVIDER;
  status: "active";
};

export type FakeTrackingSession = {
  tenantId: string;
  trackingId: string;
  shortRef: string;
  trackingLinkId: string;
  isTestSession: true;
};

export type FakeReceiptPlan = {
  externalOrderId: string;
  amount: number;
  currency: "BRL";
  wouldCallReceipt: false;
  wouldCreateOrder: false;
  wouldCreateTrackingEvent: false;
};

export type FakeReplayStore = Array<{
  externalOrderId: string;
  amount: number;
  trackingKey: string;
}>;

export type FakeCrossTenantCheck =
  | {
      status: "ok";
      code: "whatsapp_controlled_smoke_fake_cross_tenant_ok";
    }
  | {
      status: "mapping_mismatch";
      code: "whatsapp_controlled_smoke_fake_cross_tenant_mapping_mismatch";
    }
  | {
      status: "auth_mismatch";
      code: "whatsapp_controlled_smoke_fake_cross_tenant_auth_mismatch";
    };

export type FakeReplayCheck =
  | {
      status: "new_local";
      code: "whatsapp_controlled_smoke_fake_replay_new";
    }
  | {
      status: "duplicate_local";
      code: "whatsapp_controlled_smoke_fake_replay_duplicate";
    }
  | {
      status: "amount_mismatch";
      code: "whatsapp_controlled_smoke_fake_replay_amount_mismatch";
    }
  | {
      status: "tracking_mismatch";
      code: "whatsapp_controlled_smoke_fake_replay_tracking_mismatch";
    };

export type ControlledSmokePlanInput = {
  mode?: string;
  environment?: string;
  tenantId?: string;
  tenantSlug?: string;
  tenantLabel?: string;
  authUserId?: string;
  authTenantId?: string;
  phoneNumberId?: string;
  businessAccountId?: string;
  salesSourceId?: string;
  salesSourceTenantId?: string;
  salesSourceProvider?: string;
  salesSourceStatus?: string;
  mappingId?: string;
  mappingTenantId?: string;
  mappingSalesSourceId?: string;
  trackingId?: string;
  shortRef?: string;
  trackingTenantId?: string;
  trackingLinkSlug?: string;
  messageId?: string;
  providerEventId?: string;
  amount?: string | number;
  currency?: string;
  prefix?: string;
  externalOrderIdPrefix?: string;
  expectedProvider?: string;
  expectedKillSwitchState?: string;
  forbiddenParameter?: string;
  fakeUserId?: string;
  fakeAuthTenantId?: string;
  fakeTrackingTenantId?: string;
  fakeMappingTenantId?: string;
  fakeTrackingLinkId?: string;
  fakeKillSwitchState?: string;
  fakeExistingExternalOrderId?: string;
  fakeExistingAmount?: string | number;
  fakeExistingTrackingId?: string;
  fakeMappingProvider?: string;
  fakeMappingStatus?: string;
  warnings?: string[];
};

type MaskedFakeTenantAuth = {
  tenantIdMasked: string;
  userIdMasked: string;
  authContextTenantIdMasked: string;
  isTestTenant: true;
};

type MaskedFakeWhatsappMapping = {
  tenantIdMasked: string;
  mappingIdMasked: string;
  salesSourceIdMasked: string;
  phoneNumberIdMasked: string;
  businessAccountIdMasked: string;
  provider: typeof CONTROLLED_SMOKE_REQUIRED_PROVIDER;
  status: "active";
};

type MaskedFakeTrackingSession = {
  tenantIdMasked: string;
  trackingIdMasked: string;
  shortRefMasked: string;
  trackingLinkIdMasked: string;
  isTestSession: true;
};

export type ControlledSmokePlanOutput = {
  ok: boolean;
  mode: ControlledSmokeMode;
  environment?: string;
  blocked: boolean;
  blockCode?: ControlledSmokeReasonCode;
  reasonCode: ControlledSmokeReasonCode;
  tenantIdMasked?: string;
  phoneNumberIdMasked?: string;
  businessAccountIdMasked?: string;
  salesSourceIdMasked?: string;
  mappingIdMasked?: string;
  trackingIdMasked?: string;
  shortRefMasked?: string;
  messageIdMasked?: string;
  providerEventIdMasked?: string;
  externalOrderId?: string;
  amount?: number;
  currency?: "BRL";
  expectedProvider?: typeof CONTROLLED_SMOKE_REQUIRED_PROVIDER;
  expectedKillSwitchState?: ControlledSmokeKillSwitchState;
  writePathAuthorized: false;
  receiptCallPlanned: false;
  supabasePlanned: false;
  cleanupPlanned: false;
  executeControlledBlocked?: true;
  wouldCallReceipt?: false;
  wouldCreateOrder?: false;
  wouldCreateTrackingEvent?: false;
  fakeOnly?: true;
  notProofOfRealDatabase?: true;
  fakeTenantAuth?: MaskedFakeTenantAuth;
  fakeWhatsappMapping?: MaskedFakeWhatsappMapping;
  fakeTrackingSession?: MaskedFakeTrackingSession;
  fakeKillSwitchState?: ControlledSmokeKillSwitchState;
  fakeCrossTenantCheck?: FakeCrossTenantCheck;
  fakeReplayCheck?: FakeReplayCheck;
  fixture?: FixtureCheckerPlanFixture;
  identifiers?: FixtureCheckerPlanIdentifiers;
  preCheckPlan?: FixtureCheckerStep[];
  postCheckPlan?: FixtureCheckerStep[];
  cleanupPlan?: FixtureCheckerStep[];
  blockers?: string[];
  checksPlanned: string[];
  warnings: string[];
};

export type DryRunLocalResult = ControlledSmokePlanOutput & {
  mode: "dry-run-local";
  blocked: false;
  fakeOnly: true;
  notProofOfRealDatabase: true;
  fakeTenantAuth: MaskedFakeTenantAuth;
  fakeWhatsappMapping: MaskedFakeWhatsappMapping;
  fakeTrackingSession: MaskedFakeTrackingSession;
  fakeKillSwitchState: ControlledSmokeKillSwitchState;
  fakeCrossTenantCheck: Extract<FakeCrossTenantCheck, { status: "ok" }>;
  fakeReplayCheck: Extract<FakeReplayCheck, { status: "new_local" | "duplicate_local" }>;
  wouldCallReceipt: false;
  wouldCreateOrder: false;
  wouldCreateTrackingEvent: false;
};

type RequiredStringField =
  | "tenantId"
  | "phoneNumberId"
  | "businessAccountId"
  | "salesSourceId"
  | "mappingId";

type FixtureRequiredStringField =
  | "tenantId"
  | "authUserId"
  | "authTenantId"
  | "phoneNumberId"
  | "businessAccountId"
  | "salesSourceId"
  | "salesSourceTenantId"
  | "salesSourceProvider"
  | "salesSourceStatus"
  | "mappingId"
  | "mappingTenantId"
  | "mappingSalesSourceId"
  | "trackingTenantId"
  | "trackingLinkSlug";

type SanitizedFixtureValue = {
  provided: true;
  masked: string;
};

type FixtureCheckerPlanFixture = {
  tenant: {
    id: SanitizedFixtureValue;
    slugOrLabel: SanitizedFixtureValue;
  };
  auth: {
    userId: SanitizedFixtureValue;
    tenantId: SanitizedFixtureValue;
    belongsToTenant: boolean;
    serviceRoleForbidden: true;
  };
  tracking: {
    tenantId: SanitizedFixtureValue;
    trackingId?: SanitizedFixtureValue;
    shortRef?: SanitizedFixtureValue;
    trackingLinkSlug: SanitizedFixtureValue;
    tenantMatches: boolean;
  };
  salesSource: {
    id: SanitizedFixtureValue;
    tenantId: SanitizedFixtureValue;
    provider: typeof CONTROLLED_SMOKE_REQUIRED_PROVIDER;
    status: "active";
    tenantMatches: boolean;
  };
  whatsappMapping: {
    id: SanitizedFixtureValue;
    tenantId: SanitizedFixtureValue;
    salesSourceId: SanitizedFixtureValue;
    phoneNumberId: SanitizedFixtureValue;
    businessAccountId: SanitizedFixtureValue;
    tenantMatches: boolean;
    salesSourceMatches: boolean;
  };
};

type FixtureCheckerPlanIdentifiers = {
  prefix: typeof CONTROLLED_SMOKE_REQUIRED_PREFIX;
  externalOrderId: string;
  expectedSourceEventId: string;
};

type FixtureCheckerStep = {
  key: string;
  status: "planned";
  readOnly?: true;
  capturesField?: string;
  requiresCapturedField?: string;
  target?: string;
  operation?: string;
  note?: string;
  filters?: Record<string, string>;
  stopOnFailure: true;
};

export type CleanupPlanValidationResult =
  | { ok: true }
  | { ok: false; code: string; detail?: string };

export function validateCleanupPlan(
  plan: FixtureCheckerStep[],
  params: { tenantId: string; externalOrderId: string }
): CleanupPlanValidationResult {
  if (!params.tenantId || params.tenantId.trim().length === 0) {
    return { ok: false, code: "cleanup_tenant_id_required" };
  }

  if (!params.externalOrderId.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)) {
    return { ok: false, code: "cleanup_external_order_id_prefix_invalid" };
  }

  for (const step of plan) {
    if (step.target === "whatsapp_inbound_events") {
      return { ok: false, code: "cleanup_whatsapp_inbound_events_forbidden", detail: step.key };
    }

    if (!step.readOnly && step.target) {
      const hasTenantFilter = !!step.filters && "tenant_id" in step.filters;
      if (!hasTenantFilter) {
        return { ok: false, code: "cleanup_step_missing_tenant_id_filter", detail: step.key };
      }
    }
  }

  const attributionIdx = plan.findIndex((s) => s.target === "attribution_results" && !s.readOnly);
  const ordersDeleteIdx = plan.findIndex((s) => s.target === "orders" && !s.readOnly);

  if (attributionIdx === -1) {
    return { ok: false, code: "cleanup_attribution_results_step_missing" };
  }

  if (ordersDeleteIdx !== -1 && attributionIdx > ordersDeleteIdx) {
    return { ok: false, code: "cleanup_attribution_results_must_precede_orders" };
  }

  return { ok: true };
}

export type FixtureCheckerPlanOutput = ControlledSmokePlanOutput & {
  ok: boolean;
  mode: "fixture-checker-plan";
  writePathAuthorized: false;
  receiptCallPlanned: false;
  supabasePlanned: false;
  cleanupPlanned: false;
  executeControlledBlocked: true;
  notProofOfRealDatabase: true;
  fixture?: FixtureCheckerPlanFixture;
  identifiers?: FixtureCheckerPlanIdentifiers;
  preCheckPlan: FixtureCheckerStep[];
  postCheckPlan: FixtureCheckerStep[];
  cleanupPlan: FixtureCheckerStep[];
  blockers: string[];
};

type FieldCheck =
  | { ok: true; value: string }
  | { ok: false; code: ControlledSmokeReasonCode };

const FORBIDDEN_CLI_PARAMETERS = new Set([
  "--public-tenant-id",
  "--tenant_id",
  "--message-from",
  "--display-phone-number",
  "--free-text",
  "--ocr-text",
  "--ai-confirmation",
  "--customer-phone",
  "--allow-write",
  "--allowWrite",
  "--confirm-production",
  "--production",
  "--execute",
  "--cleanup-now",
  "--receipt-url",
  "--api-url",
  "--supabase-service-role",
  "--api-receipt-url",
  "--supabase-url",
  "--service-role-key",
  "--service-role",
  "--db-url",
]);

const KNOWN_CLI_PARAMETERS = new Set([
  "--mode",
  "--environment",
  "--tenant-id",
  "--tenant-slug",
  "--tenant-label",
  "--auth-user-id",
  "--auth-tenant-id",
  "--phone-number-id",
  "--business-account-id",
  "--sales-source-id",
  "--sales-source-tenant-id",
  "--sales-source-provider",
  "--sales-source-status",
  "--mapping-id",
  "--mapping-tenant-id",
  "--mapping-sales-source-id",
  "--tracking-id",
  "--short-ref",
  "--tracking-tenant-id",
  "--tracking-link-slug",
  "--message-id",
  "--provider-event-id",
  "--amount",
  "--currency",
  "--prefix",
  "--external-order-id-prefix",
  "--expected-provider",
  "--expected-kill-switch-state",
  "--fake-user-id",
  "--fake-auth-tenant-id",
  "--fake-tracking-tenant-id",
  "--fake-mapping-tenant-id",
  "--fake-tracking-link-id",
  "--fake-kill-switch-state",
  "--fake-existing-external-order-id",
  "--fake-existing-amount",
  "--fake-existing-tracking-id",
]);

const CHECKS_PLANNED = [
  "validate-controlled-mode",
  "validate-non-production-environment",
  "validate-test-tenant-parameter",
  "validate-test-channel-mapping-parameters",
  "validate-tracking-reference-parameter",
  "validate-event-reference-parameter",
  "calculate-deterministic-external-order-id",
  "keep-write-path-disabled",
  "keep-network-and-database-disabled",
  "require-future-cleanup-before-execution",
];

function emptyOutput(params: {
  mode: ControlledSmokeMode;
  environment?: string;
  warnings?: string[];
}): Omit<
  ControlledSmokePlanOutput,
  "ok" | "blocked" | "blockCode" | "reasonCode"
> {
  return {
    mode: params.mode,
    ...(params.environment ? { environment: params.environment } : {}),
    writePathAuthorized: false,
    receiptCallPlanned: false,
    supabasePlanned: false,
    cleanupPlanned: false,
    executeControlledBlocked: true,
    checksPlanned: CHECKS_PLANNED,
    warnings: params.warnings ?? [],
  };
}

function blockedOutput(params: {
  mode: ControlledSmokeMode;
  environment?: string;
  code: ControlledSmokeReasonCode;
  warnings?: string[];
}): ControlledSmokePlanOutput {
  return {
    ...emptyOutput(params),
    ok: false,
    blocked: true,
    blockCode: params.code,
    reasonCode: params.code,
  };
}

function hasEdgeWhitespace(value: string): boolean {
  return value.trim() !== value;
}

function validateRequiredString(value: unknown): FieldCheck {
  if (typeof value !== "string" || value.length === 0) {
    return { ok: false, code: "whatsapp_controlled_smoke_required_field_missing" };
  }

  if (hasEdgeWhitespace(value)) {
    return { ok: false, code: "whatsapp_controlled_smoke_edge_whitespace" };
  }

  return { ok: true, value };
}

function validateOptionalString(value: unknown): FieldCheck | { ok: true; value?: string } {
  if (value == null || value === "") {
    return { ok: true, value: undefined };
  }

  if (typeof value !== "string") {
    return { ok: false, code: "whatsapp_controlled_smoke_required_field_missing" };
  }

  if (hasEdgeWhitespace(value)) {
    return { ok: false, code: "whatsapp_controlled_smoke_edge_whitespace" };
  }

  return { ok: true, value };
}

function normalizeMode(value: string | undefined): ControlledSmokeMode {
  if (
    value === "dry-run-local" ||
    value === "fixture-checker-plan" ||
    value === "execute-controlled"
  ) {
    return value;
  }

  return "plan-only";
}

function normalizeAmount(value: string | number | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.length > 0 && !hasEdgeWhitespace(value)) {
    return Number(value);
  }
  return Number.NaN;
}

function maskValue(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value.length <= 4) return `${value.slice(0, 1)}***`;
  if (value.length <= 8) return `${value.slice(0, 2)}***${value.slice(-1)}`;
  return `${value.slice(0, 4)}...${value.slice(-2)}`;
}

function pickRequiredFields(input: ControlledSmokePlanInput): Record<RequiredStringField, string> | FieldCheck {
  const fields: RequiredStringField[] = [
    "tenantId",
    "phoneNumberId",
    "businessAccountId",
    "salesSourceId",
    "mappingId",
  ];

  const resolved = {} as Record<RequiredStringField, string>;
  for (const field of fields) {
    const checked = validateRequiredString(input[field]);
    if (!checked.ok) return checked;
    resolved[field] = checked.value;
  }

  return resolved;
}

function buildExternalOrderId(params: {
  prefix: string;
  phoneNumberId: string;
  businessAccountId: string;
  messageKey: string;
  trackingKey: string;
}): string {
  return `${params.prefix}whatsapp:${params.phoneNumberId}:${params.businessAccountId}:${params.messageKey}:${params.trackingKey}`;
}

function containsUuidShape(value: string): boolean {
  return /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(
    value
  );
}

function containsTimestampShape(value: string): boolean {
  return /\d{4}-\d{2}-\d{2}(?:t|T|\s)\d{2}:\d{2}/.test(value) || /\b\d{13}\b/.test(value);
}

function isTestPhoneNumberId(value: string): boolean {
  return /(?:test|fake|smoke|sandbox|fixture)/i.test(value);
}

function sanitizeValue(value: string): SanitizedFixtureValue {
  return {
    provided: true,
    masked: maskValue(value) as string,
  };
}

function sanitizeFilterValue(value: string): string {
  return maskValue(value) as string;
}

function pickFixtureRequiredFields(
  input: ControlledSmokePlanInput
): Record<FixtureRequiredStringField, string> | FieldCheck {
  const fields: FixtureRequiredStringField[] = [
    "tenantId",
    "authUserId",
    "authTenantId",
    "phoneNumberId",
    "businessAccountId",
    "salesSourceId",
    "salesSourceTenantId",
    "salesSourceProvider",
    "salesSourceStatus",
    "mappingId",
    "mappingTenantId",
    "mappingSalesSourceId",
    "trackingTenantId",
    "trackingLinkSlug",
  ];

  const resolved = {} as Record<FixtureRequiredStringField, string>;
  for (const field of fields) {
    const checked = validateRequiredString(input[field]);
    if (!checked.ok) return checked;
    resolved[field] = checked.value;
  }

  return resolved;
}

function buildFixtureBlock(
  fields: Record<FixtureRequiredStringField, string>,
  params: {
    tenantSlugOrLabel: string;
    trackingId?: string;
    shortRef?: string;
  }
): FixtureCheckerPlanFixture {
  return {
    tenant: {
      id: sanitizeValue(fields.tenantId),
      slugOrLabel: sanitizeValue(params.tenantSlugOrLabel),
    },
    auth: {
      userId: sanitizeValue(fields.authUserId),
      tenantId: sanitizeValue(fields.authTenantId),
      belongsToTenant: fields.authTenantId === fields.tenantId,
      serviceRoleForbidden: true,
    },
    tracking: {
      tenantId: sanitizeValue(fields.trackingTenantId),
      ...(params.trackingId ? { trackingId: sanitizeValue(params.trackingId) } : {}),
      ...(params.shortRef ? { shortRef: sanitizeValue(params.shortRef) } : {}),
      trackingLinkSlug: sanitizeValue(fields.trackingLinkSlug),
      tenantMatches: fields.trackingTenantId === fields.tenantId,
    },
    salesSource: {
      id: sanitizeValue(fields.salesSourceId),
      tenantId: sanitizeValue(fields.salesSourceTenantId),
      provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
      status: "active",
      tenantMatches: fields.salesSourceTenantId === fields.tenantId,
    },
    whatsappMapping: {
      id: sanitizeValue(fields.mappingId),
      tenantId: sanitizeValue(fields.mappingTenantId),
      salesSourceId: sanitizeValue(fields.mappingSalesSourceId),
      phoneNumberId: sanitizeValue(fields.phoneNumberId),
      businessAccountId: sanitizeValue(fields.businessAccountId),
      tenantMatches: fields.mappingTenantId === fields.tenantId,
      salesSourceMatches: fields.mappingSalesSourceId === fields.salesSourceId,
    },
  };
}

function buildPreCheckPlan(params: {
  tenantId: string;
  trackingKey: string;
  trackingLinkSlug: string;
  salesSourceId: string;
  mappingId: string;
  externalOrderId: string;
}): FixtureCheckerStep[] {
  return [
    {
      key: "confirm-target-is-not-production",
      status: "planned",
      stopOnFailure: true,
    },
    {
      key: "confirm-test-tenant-and-auth-belonging",
      status: "planned",
      target: "users_profile_or_tenant_members",
      filters: { tenant_id: sanitizeFilterValue(params.tenantId) },
      stopOnFailure: true,
    },
    {
      key: "confirm-tracking-fixture",
      status: "planned",
      target: "tracking_links_and_tracking_sessions",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
        tracking_link_slug: sanitizeFilterValue(params.trackingLinkSlug),
      },
      stopOnFailure: true,
    },
    {
      key: "confirm-sales-source-fixture",
      status: "planned",
      target: "sales_sources",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        sales_source_id: sanitizeFilterValue(params.salesSourceId),
        provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
        status: "active",
      },
      stopOnFailure: true,
    },
    {
      key: "confirm-whatsapp-mapping-fixture",
      status: "planned",
      target: "whatsapp_phone_number_mappings",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        mapping_id: sanitizeFilterValue(params.mappingId),
        sales_source_id: sanitizeFilterValue(params.salesSourceId),
      },
      stopOnFailure: true,
    },
    {
      key: "confirm-zero-residue-for-order-event-and-job",
      status: "planned",
      target: "orders_tracking_events_decision_jobs",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        external_order_id: params.externalOrderId,
        source_event_id: params.externalOrderId,
      },
      stopOnFailure: true,
    },
  ];
}

function buildPostCheckPlan(params: {
  tenantId: string;
  trackingKey: string;
  externalOrderId: string;
}): FixtureCheckerStep[] {
  return [
    {
      key: "confirm-one-tracking-event-or-idempotent-equivalent",
      status: "planned",
      target: "tracking_events",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
        unique_external_id: params.externalOrderId,
        provider: "receipt",
        event_type: "sale",
      },
      stopOnFailure: true,
    },
    {
      key: "confirm-one-order-or-idempotent-equivalent",
      status: "planned",
      target: "orders",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
        order_id: params.externalOrderId,
      },
      stopOnFailure: true,
    },
    {
      key: "confirm-decision-job-source-event-id",
      status: "planned",
      target: "internal.decision_jobs",
      operation: "rpc:smoke_cleanup_decision_jobs",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        p_tenant_id: sanitizeFilterValue(params.tenantId),
        p_source_event_id: params.externalOrderId,
      },
      note: "via smoke_cleanup_decision_jobs RPC (read result only, no direct table access)",
      stopOnFailure: true,
    },
    {
      key: "confirm-replay-does-not-duplicate-fixture-effects",
      status: "planned",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        external_order_id: params.externalOrderId,
      },
      stopOnFailure: true,
    },
  ];
}

function buildCleanupPlan(params: {
  tenantId: string;
  trackingKey: string;
  trackingLinkSlug: string;
  salesSourceId: string;
  mappingId: string;
  phoneNumberId: string;
  externalOrderId: string;
}): FixtureCheckerStep[] {
  return [
    {
      key: "read-order-id-for-attribution-cleanup",
      status: "planned",
      readOnly: true,
      capturesField: "orders.id",
      target: "orders",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        order_id: params.externalOrderId,
        prefix_guard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-attribution-results-by-captured-order-id",
      status: "planned",
      requiresCapturedField: "orders.id",
      target: "attribution_results",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        order_id: "captured-from-read-order-id-step",
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-order-by-tenant-tracking-and-external-id",
      status: "planned",
      target: "orders",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
        order_id_or_external_order_id: params.externalOrderId,
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-tracking-event-by-tenant-tracking-provider-and-external-id",
      status: "planned",
      target: "tracking_events",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
        unique_external_id_or_external_id: params.externalOrderId,
        provider: "receipt",
        event_type: "sale",
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-decision-job-by-tenant-source-event-status-and-id",
      status: "planned",
      target: "internal.decision_jobs",
      operation: "rpc:smoke_cleanup_decision_jobs",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        p_tenant_id: sanitizeFilterValue(params.tenantId),
        p_source_event_id: params.externalOrderId,
      },
      note: "via smoke_cleanup_decision_jobs RPC (SECURITY DEFINER, service_role only, prefix-guarded)",
      stopOnFailure: true,
    },
    {
      key: "cleanup-tracking-session-only-if-created-by-smoke",
      status: "planned",
      target: "tracking_sessions",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        tracking_key: sanitizeFilterValue(params.trackingKey),
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-tracking-link-only-if-exclusive-fixture",
      status: "planned",
      target: "tracking_links",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        slug: sanitizeFilterValue(params.trackingLinkSlug),
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-whatsapp-mapping-only-if-exclusive-fixture",
      status: "planned",
      target: "whatsapp_phone_number_mappings",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        mapping_id: sanitizeFilterValue(params.mappingId),
        phone_number_id: sanitizeFilterValue(params.phoneNumberId),
        sales_source_id: sanitizeFilterValue(params.salesSourceId),
      },
      stopOnFailure: true,
    },
    {
      key: "cleanup-sales-source-only-if-exclusive-fixture",
      status: "planned",
      target: "sales_sources",
      filters: {
        tenant_id: sanitizeFilterValue(params.tenantId),
        sales_source_id: sanitizeFilterValue(params.salesSourceId),
        provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
      },
      stopOnFailure: true,
    },
  ];
}

function fixtureBlockedOutput(params: {
  environment?: string;
  code: ControlledSmokeReasonCode;
  warnings?: string[];
  blockers?: string[];
}): FixtureCheckerPlanOutput {
  return {
    ...blockedOutput({
      mode: "fixture-checker-plan",
      environment: params.environment,
      code: params.code,
      warnings: params.warnings,
    }),
    mode: "fixture-checker-plan",
    executeControlledBlocked: true,
    notProofOfRealDatabase: true,
    preCheckPlan: [],
    postCheckPlan: [],
    cleanupPlan: [],
    blockers: params.blockers ?? [params.code],
  };
}

function createFixtureCheckerPlan(input: ControlledSmokePlanInput): FixtureCheckerPlanOutput {
  const warnings = [
    ...(input.warnings ?? []),
    "fixture-checker-plan-no-network",
    "fixture-checker-plan-no-database",
    "fixture-checker-plan-no-persistence",
    "fixture-checker-plan-not-proof-of-real-database",
  ];

  if (!input.environment) {
    return fixtureBlockedOutput({
      code: "whatsapp_controlled_smoke_environment_missing",
      warnings,
    });
  }

  if (input.environment === "production") {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_environment_blocked",
      warnings,
      blockers: ["production-environment-blocked"],
    });
  }

  if (input.environment !== "local" && input.environment !== "preview" && input.environment !== "homolog") {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_environment_blocked",
      warnings,
    });
  }

  const fields = pickFixtureRequiredFields(input);
  if ("ok" in fields && !fields.ok) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: fields.code,
      warnings,
    });
  }
  const resolved = fields as Record<FixtureRequiredStringField, string>;

  const tenantSlugOrLabel = validateRequiredString(input.tenantSlug ?? input.tenantLabel);
  if (!tenantSlugOrLabel.ok) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: tenantSlugOrLabel.code,
      warnings,
      blockers: ["tenant-slug-or-label-required"],
    });
  }

  const trackingId = validateOptionalString(input.trackingId);
  if (!trackingId.ok) {
    return fixtureBlockedOutput({ environment: input.environment, code: trackingId.code, warnings });
  }

  const shortRef = validateOptionalString(input.shortRef);
  if (!shortRef.ok) {
    return fixtureBlockedOutput({ environment: input.environment, code: shortRef.code, warnings });
  }

  const messageId = validateOptionalString(input.messageId);
  if (!messageId.ok) {
    return fixtureBlockedOutput({ environment: input.environment, code: messageId.code, warnings });
  }

  const providerEventId = validateOptionalString(input.providerEventId);
  if (!providerEventId.ok) {
    return fixtureBlockedOutput({ environment: input.environment, code: providerEventId.code, warnings });
  }

  if (!trackingId.value && !shortRef.value) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_tracking_missing",
      warnings,
    });
  }

  if (!messageId.value && !providerEventId.value) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_event_id_missing",
      warnings,
    });
  }

  const amount = normalizeAmount(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_invalid_amount",
      warnings,
    });
  }

  if (input.currency !== "BRL") {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_currency_unsupported",
      warnings,
    });
  }

  const prefix = input.prefix ?? input.externalOrderIdPrefix;
  if (prefix !== CONTROLLED_SMOKE_REQUIRED_PREFIX) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_prefix_invalid",
      warnings,
    });
  }

  if (resolved.salesSourceProvider !== CONTROLLED_SMOKE_REQUIRED_PROVIDER) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_provider_invalid",
      warnings,
    });
  }

  if (resolved.salesSourceStatus !== "active") {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_sales_source_status_invalid",
      warnings,
    });
  }

  if (resolved.authTenantId !== resolved.tenantId) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_tenant_auth_mismatch",
      warnings,
    });
  }

  if (resolved.trackingTenantId !== resolved.tenantId) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_tracking_tenant_mismatch",
      warnings,
    });
  }

  if (resolved.salesSourceTenantId !== resolved.tenantId) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_sales_source_tenant_mismatch",
      warnings,
    });
  }

  if (resolved.mappingTenantId !== resolved.tenantId) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mapping_tenant_mismatch",
      warnings,
    });
  }

  if (resolved.mappingSalesSourceId !== resolved.salesSourceId) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mapping_sales_source_mismatch",
      warnings,
    });
  }

  if (!isTestPhoneNumberId(resolved.phoneNumberId)) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_phone_number_not_test_fixture",
      warnings,
    });
  }

  const trackingKey = trackingId.value ?? (shortRef.value as string);
  const messageKey = messageId.value ?? (providerEventId.value as string);
  const businessAccountId = resolved.businessAccountId === "none" ? "none" : resolved.businessAccountId;
  const externalOrderId = buildExternalOrderId({
    prefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    phoneNumberId: resolved.phoneNumberId,
    businessAccountId,
    messageKey,
    trackingKey,
  });

  if (containsUuidShape(externalOrderId) || containsTimestampShape(externalOrderId)) {
    return fixtureBlockedOutput({
      environment: input.environment,
      code: "whatsapp_controlled_smoke_deterministic_identifier_invalid",
      warnings,
    });
  }

  const preCheckPlan = buildPreCheckPlan({
    tenantId: resolved.tenantId,
    trackingKey,
    trackingLinkSlug: resolved.trackingLinkSlug,
    salesSourceId: resolved.salesSourceId,
    mappingId: resolved.mappingId,
    externalOrderId,
  });
  const postCheckPlan = buildPostCheckPlan({
    tenantId: resolved.tenantId,
    trackingKey,
    externalOrderId,
  });
  const cleanupPlan = buildCleanupPlan({
    tenantId: resolved.tenantId,
    trackingKey,
    trackingLinkSlug: resolved.trackingLinkSlug,
    salesSourceId: resolved.salesSourceId,
    mappingId: resolved.mappingId,
    phoneNumberId: resolved.phoneNumberId,
    externalOrderId,
  });

  return {
    ok: true,
    mode: "fixture-checker-plan",
    environment: input.environment,
    blocked: false,
    reasonCode: "whatsapp_controlled_smoke_plan_ok",
    tenantIdMasked: maskValue(resolved.tenantId),
    phoneNumberIdMasked: maskValue(resolved.phoneNumberId),
    businessAccountIdMasked: maskValue(businessAccountId),
    salesSourceIdMasked: maskValue(resolved.salesSourceId),
    mappingIdMasked: maskValue(resolved.mappingId),
    ...(trackingId.value
      ? { trackingIdMasked: maskValue(trackingId.value) }
      : { shortRefMasked: maskValue(shortRef.value) }),
    ...(messageId.value
      ? { messageIdMasked: maskValue(messageId.value) }
      : { providerEventIdMasked: maskValue(providerEventId.value) }),
    externalOrderId,
    amount,
    currency: "BRL",
    expectedProvider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
    writePathAuthorized: false,
    receiptCallPlanned: false,
    supabasePlanned: false,
    cleanupPlanned: false,
    executeControlledBlocked: true,
    notProofOfRealDatabase: true,
    fixture: buildFixtureBlock(resolved, {
      tenantSlugOrLabel: tenantSlugOrLabel.value,
      trackingId: trackingId.value,
      shortRef: shortRef.value,
    }),
    identifiers: {
      prefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
      externalOrderId,
      expectedSourceEventId: externalOrderId,
    },
    preCheckPlan,
    postCheckPlan,
    cleanupPlan,
    blockers: [
      "no-real-fixture-read",
      "no-real-database-proof",
      "no-cleanup-executed",
      "controlled-execution-still-blocked",
    ],
    checksPlanned: [
      ...CHECKS_PLANNED,
      "plan-fixture-pre-checks",
      "plan-fixture-post-checks",
      "plan-cleanup-filters",
      "keep-execute-controlled-blocked",
    ],
    warnings,
  };
}

function validateOptionalFakeString(value: unknown): FieldCheck | { ok: true; value?: string } {
  return validateOptionalString(value);
}

function makeMaskedFakeTenantAuth(fake: FakeTenantAuth): MaskedFakeTenantAuth {
  return {
    tenantIdMasked: maskValue(fake.tenantId) as string,
    userIdMasked: maskValue(fake.userId) as string,
    authContextTenantIdMasked: maskValue(fake.authContextTenantId) as string,
    isTestTenant: true,
  };
}

function makeMaskedFakeWhatsappMapping(fake: FakeWhatsappMapping): MaskedFakeWhatsappMapping {
  return {
    tenantIdMasked: maskValue(fake.tenantId) as string,
    mappingIdMasked: maskValue(fake.mappingId) as string,
    salesSourceIdMasked: maskValue(fake.salesSourceId) as string,
    phoneNumberIdMasked: maskValue(fake.phoneNumberId) as string,
    businessAccountIdMasked: maskValue(fake.businessAccountId) as string,
    provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
    status: "active",
  };
}

function makeMaskedFakeTrackingSession(fake: FakeTrackingSession): MaskedFakeTrackingSession {
  return {
    tenantIdMasked: maskValue(fake.tenantId) as string,
    trackingIdMasked: maskValue(fake.trackingId) as string,
    shortRefMasked: maskValue(fake.shortRef) as string,
    trackingLinkIdMasked: maskValue(fake.trackingLinkId) as string,
    isTestSession: true,
  };
}

function evaluateFakeCrossTenant(params: {
  fakeAuth: FakeTenantAuth;
  fakeMapping: FakeWhatsappMapping;
  fakeTrackingSession: FakeTrackingSession;
}): FakeCrossTenantCheck {
  if (params.fakeMapping.tenantId !== params.fakeTrackingSession.tenantId) {
    return {
      status: "mapping_mismatch",
      code: "whatsapp_controlled_smoke_fake_cross_tenant_mapping_mismatch",
    };
  }

  if (params.fakeAuth.authContextTenantId !== params.fakeTrackingSession.tenantId) {
    return {
      status: "auth_mismatch",
      code: "whatsapp_controlled_smoke_fake_cross_tenant_auth_mismatch",
    };
  }

  return {
    status: "ok",
    code: "whatsapp_controlled_smoke_fake_cross_tenant_ok",
  };
}

function evaluateFakeReplay(params: {
  externalOrderId: string;
  amount: number;
  trackingKey: string;
  replayStore: FakeReplayStore;
}): FakeReplayCheck {
  const existing = params.replayStore.find(
    (item) => item.externalOrderId === params.externalOrderId
  );

  if (!existing) {
    return {
      status: "new_local",
      code: "whatsapp_controlled_smoke_fake_replay_new",
    };
  }

  if (existing.amount !== params.amount) {
    return {
      status: "amount_mismatch",
      code: "whatsapp_controlled_smoke_fake_replay_amount_mismatch",
    };
  }

  if (existing.trackingKey !== params.trackingKey) {
    return {
      status: "tracking_mismatch",
      code: "whatsapp_controlled_smoke_fake_replay_tracking_mismatch",
    };
  }

  return {
    status: "duplicate_local",
    code: "whatsapp_controlled_smoke_fake_replay_duplicate",
  };
}

function createDryRunLocalPlan(params: {
  baseOutput: ControlledSmokePlanOutput;
  input: ControlledSmokePlanInput;
  fields: Record<RequiredStringField, string>;
  businessAccountId: string;
  trackingKey: string;
  externalOrderId: string;
  amount: number;
}): ControlledSmokePlanOutput {
  const fakeKillSwitchState = params.input.fakeKillSwitchState ?? "off";
  if (fakeKillSwitchState !== "off" && fakeKillSwitchState !== "on") {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: "whatsapp_controlled_smoke_fake_kill_switch_invalid",
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeUserId = validateRequiredString(params.input.fakeUserId ?? "fake-user-local");
  if (!fakeUserId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeUserId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeAuthTenantId = validateRequiredString(
    params.input.fakeAuthTenantId ?? params.fields.tenantId
  );
  if (!fakeAuthTenantId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeAuthTenantId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeMappingTenantId = validateRequiredString(
    params.input.fakeMappingTenantId ?? params.fields.tenantId
  );
  if (!fakeMappingTenantId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeMappingTenantId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeTrackingTenantId = validateRequiredString(
    params.input.fakeTrackingTenantId ?? params.fields.tenantId
  );
  if (!fakeTrackingTenantId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeTrackingTenantId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeTrackingLinkId = validateRequiredString(
    params.input.fakeTrackingLinkId ?? "fake-tracking-link-local"
  );
  if (!fakeTrackingLinkId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeTrackingLinkId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  if (params.input.fakeMappingProvider && params.input.fakeMappingProvider !== CONTROLLED_SMOKE_REQUIRED_PROVIDER) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: "whatsapp_controlled_smoke_fake_provider_invalid",
      warnings: params.baseOutput.warnings,
    });
  }

  if (params.input.fakeMappingStatus && params.input.fakeMappingStatus !== "active") {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: "whatsapp_controlled_smoke_fake_mapping_status_invalid",
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeAuth: FakeTenantAuth = {
    tenantId: params.fields.tenantId,
    userId: fakeUserId.value,
    authContextTenantId: fakeAuthTenantId.value,
    isTestTenant: true,
  };

  if (fakeAuth.tenantId !== fakeAuth.authContextTenantId) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: "whatsapp_controlled_smoke_fake_tenant_auth_mismatch",
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeMapping: FakeWhatsappMapping = {
    tenantId: fakeMappingTenantId.value,
    mappingId: params.fields.mappingId,
    salesSourceId: params.fields.salesSourceId,
    phoneNumberId: params.fields.phoneNumberId,
    businessAccountId: params.businessAccountId,
    provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
    status: "active",
  };

  const fakeTrackingSession: FakeTrackingSession = {
    tenantId: fakeTrackingTenantId.value,
    trackingId: params.input.trackingId ?? "fake-tracking-id-from-short-ref",
    shortRef: params.input.shortRef ?? "fake-short-ref-from-tracking-id",
    trackingLinkId: fakeTrackingLinkId.value,
    isTestSession: true,
  };

  const crossTenantCheck = evaluateFakeCrossTenant({
    fakeAuth,
    fakeMapping,
    fakeTrackingSession,
  });
  if (crossTenantCheck.status !== "ok") {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: crossTenantCheck.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeExistingExternalOrderId = validateOptionalFakeString(
    params.input.fakeExistingExternalOrderId
  );
  if (!fakeExistingExternalOrderId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeExistingExternalOrderId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeExistingTrackingId = validateOptionalFakeString(params.input.fakeExistingTrackingId);
  if (!fakeExistingTrackingId.ok) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeExistingTrackingId.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeExistingAmount =
    params.input.fakeExistingAmount == null
      ? params.amount
      : normalizeAmount(params.input.fakeExistingAmount);
  if (!Number.isFinite(fakeExistingAmount) || fakeExistingAmount <= 0) {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: "whatsapp_controlled_smoke_invalid_amount",
      warnings: params.baseOutput.warnings,
    });
  }

  const replayStore: FakeReplayStore = fakeExistingExternalOrderId.value
    ? [
        {
          externalOrderId: fakeExistingExternalOrderId.value,
          amount: fakeExistingAmount,
          trackingKey: fakeExistingTrackingId.value ?? params.trackingKey,
        },
      ]
    : [];

  const fakeReplayCheck = evaluateFakeReplay({
    externalOrderId: params.externalOrderId,
    amount: params.amount,
    trackingKey: params.trackingKey,
    replayStore,
  });
  if (fakeReplayCheck.status === "amount_mismatch" || fakeReplayCheck.status === "tracking_mismatch") {
    return blockedOutput({
      mode: "dry-run-local",
      environment: params.input.environment,
      code: fakeReplayCheck.code,
      warnings: params.baseOutput.warnings,
    });
  }

  const fakeReceiptPlan: FakeReceiptPlan = {
    externalOrderId: params.externalOrderId,
    amount: params.amount,
    currency: "BRL",
    wouldCallReceipt: false,
    wouldCreateOrder: false,
    wouldCreateTrackingEvent: false,
  };

  return {
    ...params.baseOutput,
    mode: "dry-run-local",
    fakeOnly: true,
    notProofOfRealDatabase: true,
    fakeTenantAuth: makeMaskedFakeTenantAuth(fakeAuth),
    fakeWhatsappMapping: makeMaskedFakeWhatsappMapping(fakeMapping),
    fakeTrackingSession: makeMaskedFakeTrackingSession(fakeTrackingSession),
    fakeKillSwitchState,
    fakeCrossTenantCheck: crossTenantCheck,
    fakeReplayCheck,
    wouldCallReceipt: fakeReceiptPlan.wouldCallReceipt,
    wouldCreateOrder: fakeReceiptPlan.wouldCreateOrder,
    wouldCreateTrackingEvent: fakeReceiptPlan.wouldCreateTrackingEvent,
    warnings: [
      ...params.baseOutput.warnings,
      "dry-run-local-fakes-only",
      "dry-run-local-no-network",
      "dry-run-local-no-database",
      "dry-run-local-not-proof-of-real-database",
      fakeKillSwitchState === "on"
        ? "fake-kill-switch-on-does-not-authorize-write"
        : "fake-kill-switch-off-no-write",
    ],
  };
}

export function createControlledReceiptSmokePlan(
  input: ControlledSmokePlanInput
): ControlledSmokePlanOutput {
  const mode = normalizeMode(input.mode);
  const warnings = input.warnings ?? [];

  if (input.forbiddenParameter) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_forbidden_parameter",
      warnings: [...warnings, `forbidden-parameter:${input.forbiddenParameter}`],
    });
  }

  if (
    input.mode &&
    input.mode !== "plan-only" &&
    input.mode !== "dry-run-local" &&
    input.mode !== "fixture-checker-plan" &&
    input.mode !== "execute-controlled"
  ) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mode_blocked",
      warnings,
    });
  }

  if (mode === "fixture-checker-plan") {
    return createFixtureCheckerPlan(input);
  }

  if (mode === "execute-controlled") {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mode_blocked",
      warnings: [...warnings, "execute-controlled-blocked"],
    });
  }

  if (!input.environment) {
    return blockedOutput({
      mode,
      code: "whatsapp_controlled_smoke_environment_missing",
      warnings,
    });
  }

  if (
    input.environment !== "local" &&
    input.environment !== "preview" &&
    input.environment !== "homolog"
  ) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_environment_blocked",
      warnings,
    });
  }

  const requiredFields = pickRequiredFields(input);
  if ("ok" in requiredFields && !requiredFields.ok) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: requiredFields.code,
      warnings,
    });
  }

  const trackingId = validateOptionalString(input.trackingId);
  if (!trackingId.ok) {
    return blockedOutput({ mode, environment: input.environment, code: trackingId.code, warnings });
  }

  const shortRef = validateOptionalString(input.shortRef);
  if (!shortRef.ok) {
    return blockedOutput({ mode, environment: input.environment, code: shortRef.code, warnings });
  }

  const messageId = validateOptionalString(input.messageId);
  if (!messageId.ok) {
    return blockedOutput({ mode, environment: input.environment, code: messageId.code, warnings });
  }

  const providerEventId = validateOptionalString(input.providerEventId);
  if (!providerEventId.ok) {
    return blockedOutput({ mode, environment: input.environment, code: providerEventId.code, warnings });
  }

  if (!trackingId.value && !shortRef.value) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_tracking_missing",
      warnings,
    });
  }

  if (!messageId.value && !providerEventId.value) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_event_id_missing",
      warnings,
    });
  }

  const amount = normalizeAmount(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_invalid_amount",
      warnings,
    });
  }

  if (input.currency !== "BRL") {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_currency_unsupported",
      warnings,
    });
  }

  if (input.externalOrderIdPrefix !== CONTROLLED_SMOKE_REQUIRED_PREFIX) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_prefix_invalid",
      warnings,
    });
  }

  if (input.expectedProvider !== CONTROLLED_SMOKE_REQUIRED_PROVIDER) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_provider_invalid",
      warnings,
    });
  }

  if (
    mode === "plan-only" &&
    input.expectedKillSwitchState !== "off" &&
    input.expectedKillSwitchState !== "on"
  ) {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_kill_switch_state_invalid",
      warnings,
    });
  }

  const fields = requiredFields as Record<RequiredStringField, string>;
  const trackingKey = trackingId.value ?? (shortRef.value as string);
  const messageKey = messageId.value ?? (providerEventId.value as string);
  const businessAccountId = fields.businessAccountId === "none" ? "none" : fields.businessAccountId;
  const externalOrderId = buildExternalOrderId({
    prefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    phoneNumberId: fields.phoneNumberId,
    businessAccountId,
    messageKey,
    trackingKey,
  });

  const baseOutput: ControlledSmokePlanOutput = {
    ok: true,
    mode,
    environment: input.environment,
    blocked: false,
    reasonCode: "whatsapp_controlled_smoke_plan_ok",
    tenantIdMasked: maskValue(fields.tenantId),
    phoneNumberIdMasked: maskValue(fields.phoneNumberId),
    businessAccountIdMasked: maskValue(businessAccountId),
    salesSourceIdMasked: maskValue(fields.salesSourceId),
    mappingIdMasked: maskValue(fields.mappingId),
    ...(trackingId.value
      ? { trackingIdMasked: maskValue(trackingId.value) }
      : { shortRefMasked: maskValue(shortRef.value) }),
    ...(messageId.value
      ? { messageIdMasked: maskValue(messageId.value) }
      : { providerEventIdMasked: maskValue(providerEventId.value) }),
    externalOrderId,
    amount,
    currency: "BRL",
    expectedProvider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
    ...(mode === "plan-only"
      ? { expectedKillSwitchState: input.expectedKillSwitchState as ControlledSmokeKillSwitchState }
      : {}),
    writePathAuthorized: false,
    receiptCallPlanned: false,
    supabasePlanned: false,
    cleanupPlanned: false,
    checksPlanned: CHECKS_PLANNED,
    warnings: [
      ...warnings,
      "plan-only-no-network",
      "plan-only-no-database",
      "plan-only-no-persistence",
      "kill-switch-state-is-informational-in-plan-only",
    ],
  };

  if (mode === "dry-run-local") {
    return createDryRunLocalPlan({
      baseOutput: {
        ...baseOutput,
        warnings,
      },
      input,
      fields,
      businessAccountId,
      trackingKey,
      externalOrderId,
      amount,
    });
  }

  return baseOutput;
}

export function parseControlledReceiptSmokeCliArgs(argv: string[]): ControlledSmokePlanInput {
  const warnings: string[] = [];
  const input: ControlledSmokePlanInput = { warnings };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const equalsIndex = arg.indexOf("=");
    const rawName = equalsIndex >= 0 ? arg.slice(0, equalsIndex) : arg;
    const inlineValue = equalsIndex >= 0 ? arg.slice(equalsIndex + 1) : undefined;

    if (FORBIDDEN_CLI_PARAMETERS.has(rawName)) {
      return { forbiddenParameter: rawName, warnings };
    }

    if (!KNOWN_CLI_PARAMETERS.has(rawName)) {
      if (rawName.startsWith("--")) warnings.push(`unknown-parameter-ignored:${rawName}`);
      continue;
    }

    const value = inlineValue ?? argv[index + 1];
    if (inlineValue === undefined) index += 1;

    switch (rawName) {
      case "--mode":
        input.mode = value;
        break;
      case "--environment":
        input.environment = value;
        break;
      case "--tenant-id":
        input.tenantId = value;
        break;
      case "--tenant-slug":
        input.tenantSlug = value;
        break;
      case "--tenant-label":
        input.tenantLabel = value;
        break;
      case "--auth-user-id":
        input.authUserId = value;
        break;
      case "--auth-tenant-id":
        input.authTenantId = value;
        break;
      case "--phone-number-id":
        input.phoneNumberId = value;
        break;
      case "--business-account-id":
        input.businessAccountId = value;
        break;
      case "--sales-source-id":
        input.salesSourceId = value;
        break;
      case "--sales-source-tenant-id":
        input.salesSourceTenantId = value;
        break;
      case "--sales-source-provider":
        input.salesSourceProvider = value;
        break;
      case "--sales-source-status":
        input.salesSourceStatus = value;
        break;
      case "--mapping-id":
        input.mappingId = value;
        break;
      case "--mapping-tenant-id":
        input.mappingTenantId = value;
        break;
      case "--mapping-sales-source-id":
        input.mappingSalesSourceId = value;
        break;
      case "--tracking-id":
        input.trackingId = value;
        break;
      case "--short-ref":
        input.shortRef = value;
        break;
      case "--tracking-tenant-id":
        input.trackingTenantId = value;
        break;
      case "--tracking-link-slug":
        input.trackingLinkSlug = value;
        break;
      case "--message-id":
        input.messageId = value;
        break;
      case "--provider-event-id":
        input.providerEventId = value;
        break;
      case "--amount":
        input.amount = value;
        break;
      case "--currency":
        input.currency = value;
        break;
      case "--prefix":
        input.prefix = value;
        break;
      case "--external-order-id-prefix":
        input.externalOrderIdPrefix = value;
        break;
      case "--expected-provider":
        input.expectedProvider = value;
        break;
      case "--expected-kill-switch-state":
        input.expectedKillSwitchState = value;
        break;
      case "--fake-user-id":
        input.fakeUserId = value;
        break;
      case "--fake-auth-tenant-id":
        input.fakeAuthTenantId = value;
        break;
      case "--fake-tracking-tenant-id":
        input.fakeTrackingTenantId = value;
        break;
      case "--fake-mapping-tenant-id":
        input.fakeMappingTenantId = value;
        break;
      case "--fake-tracking-link-id":
        input.fakeTrackingLinkId = value;
        break;
      case "--fake-kill-switch-state":
        input.fakeKillSwitchState = value;
        break;
      case "--fake-existing-external-order-id":
        input.fakeExistingExternalOrderId = value;
        break;
      case "--fake-existing-amount":
        input.fakeExistingAmount = value;
        break;
      case "--fake-existing-tracking-id":
        input.fakeExistingTrackingId = value;
        break;
    }
  }

  return input;
}

export function buildControlledReceiptSmokePlanFromCliArgs(
  argv: string[]
): ControlledSmokePlanOutput {
  return createControlledReceiptSmokePlan(parseControlledReceiptSmokeCliArgs(argv));
}

function main(): void {
  const plan = buildControlledReceiptSmokePlanFromCliArgs(process.argv.slice(2));
  console.log(JSON.stringify(plan, null, 2));
  if (!plan.ok) process.exitCode = 1;
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("run-whatsapp-receipt-controlled-smoke.ts")) {
  main();
}
