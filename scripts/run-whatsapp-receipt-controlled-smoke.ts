export const CONTROLLED_SMOKE_REQUIRED_PREFIX =
  "origem_smoke_whatsapp_receipt_" as const;

export const CONTROLLED_SMOKE_REQUIRED_PROVIDER = "whatsapp_assistant" as const;

export type ControlledSmokeMode =
  | "plan-only"
  | "dry-run-local"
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
  | "whatsapp_controlled_smoke_kill_switch_state_invalid";

export type ControlledSmokePlanInput = {
  mode?: string;
  environment?: string;
  tenantId?: string;
  phoneNumberId?: string;
  businessAccountId?: string;
  salesSourceId?: string;
  mappingId?: string;
  trackingId?: string;
  shortRef?: string;
  messageId?: string;
  providerEventId?: string;
  amount?: string | number;
  currency?: string;
  externalOrderIdPrefix?: string;
  expectedProvider?: string;
  expectedKillSwitchState?: string;
  forbiddenParameter?: string;
  warnings?: string[];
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
  checksPlanned: string[];
  warnings: string[];
};

type RequiredStringField =
  | "tenantId"
  | "phoneNumberId"
  | "businessAccountId"
  | "salesSourceId"
  | "mappingId";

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
  "--receipt-url",
  "--api-receipt-url",
  "--supabase-url",
  "--service-role-key",
]);

const KNOWN_CLI_PARAMETERS = new Set([
  "--mode",
  "--environment",
  "--tenant-id",
  "--phone-number-id",
  "--business-account-id",
  "--sales-source-id",
  "--mapping-id",
  "--tracking-id",
  "--short-ref",
  "--message-id",
  "--provider-event-id",
  "--amount",
  "--currency",
  "--external-order-id-prefix",
  "--expected-provider",
  "--expected-kill-switch-state",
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
  if (value === "dry-run-local" || value === "execute-controlled") {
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

  if (input.mode && input.mode !== "plan-only" && input.mode !== "dry-run-local" && input.mode !== "execute-controlled") {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mode_blocked",
      warnings,
    });
  }

  if (mode !== "plan-only") {
    return blockedOutput({
      mode,
      environment: input.environment,
      code: "whatsapp_controlled_smoke_mode_blocked",
      warnings: [...warnings, "stage-e4d4-allows-plan-only"],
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

  if (input.expectedKillSwitchState !== "off" && input.expectedKillSwitchState !== "on") {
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

  return {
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
    externalOrderId: buildExternalOrderId({
      prefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
      phoneNumberId: fields.phoneNumberId,
      businessAccountId,
      messageKey,
      trackingKey,
    }),
    amount,
    currency: "BRL",
    expectedProvider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
    expectedKillSwitchState: input.expectedKillSwitchState,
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
      case "--phone-number-id":
        input.phoneNumberId = value;
        break;
      case "--business-account-id":
        input.businessAccountId = value;
        break;
      case "--sales-source-id":
        input.salesSourceId = value;
        break;
      case "--mapping-id":
        input.mappingId = value;
        break;
      case "--tracking-id":
        input.trackingId = value;
        break;
      case "--short-ref":
        input.shortRef = value;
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
      case "--external-order-id-prefix":
        input.externalOrderIdPrefix = value;
        break;
      case "--expected-provider":
        input.expectedProvider = value;
        break;
      case "--expected-kill-switch-state":
        input.expectedKillSwitchState = value;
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
