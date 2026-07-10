import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { buildWhatsappSaleCandidateDryRunInput } from "../lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput";
import {
  buildWhatsappSaleCandidateDryRun,
  type WhatsappSaleCandidateDryRunInput,
  type WhatsappSaleCandidateDryRunResult,
} from "../lib/origem-assistant/buildWhatsappSaleCandidateDryRun";

type Check = {
  name: string;
  run: () => string[];
};

const NO_WRITE_FLAGS = {
  acceptedForWrite: false,
  touchedPersistence: false,
  touchedOrder: false,
  touchedAttribution: false,
  touchedRadar: false,
  touchedReceiptCore: false,
} as const;

const DECISION_NO_WRITE_FLAGS = {
  saleConfirmed: false,
  canWriteOrder: false,
  canWriteAttribution: false,
  canEnterRadar: false,
  canAutoReceipt: false,
} as const;

const OFFICIAL_RESULT_KEYS = [
  "ok",
  "mode",
  "decision",
  "acceptedForWrite",
  "touchedPersistence",
  "touchedOrder",
  "touchedAttribution",
  "touchedRadar",
  "touchedReceiptCore",
  "warnings",
] as const;

const EXTRA_WRITE_AUTHORITY_KEYS = [
  "writeEnabled",
  "shouldWrite",
  "persist",
  "persistEnabled",
  "orderId",
  "attributionId",
  "radarId",
  "receiptId",
  "autoReceipt",
  "checkout",
  "supabase",
  "endpoint",
] as const;

const CONTRACT_DOCUMENT_PATH = "docs/whatsapp-sale-candidate-dry-run-contract.md";
const DRY_RUN_ADAPTER_PATH = "lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts";
const DRY_RUN_INPUT_MAPPER_PATH = "lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts";
const WHATSAPP_ROUTE_PATH = "app/api/webhooks/whatsapp/route.ts";

function baseInput(): WhatsappSaleCandidateDryRunInput {
  return {
    tenantContext: {
      tenantId: "tenant-123",
      mappingId: "mapping-123",
      salesSourceId: "source-123",
      phoneNumberId: "phone-number-id-123",
      businessAccountId: "waba-123",
    },
    inboundMessage: {
      providerMessageId: "wamid.provider.1",
      messageId: "wamid.provider.1",
      messageType: "text",
      receivedAt: "2026-06-27T12:00:00.000Z",
      messageText: "OA-7F3KM venda R$ 197 pedido aprovado sem dados sensiveis extras",
      payloadDigest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      fromPhoneHash: "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    },
    parsedSignal: {
      parserStatus: "parsed",
      parserAction: "sale",
      parserReason: "structured_sale",
      shortRef: "OA-7F3KM",
      trackingId: "tracking-123",
      amount: 197,
      currency: "BRL",
    },
    safety: {
      isDuplicate: false,
    },
  };
}

function runDryRun(overrides: Partial<WhatsappSaleCandidateDryRunInput> = {}): WhatsappSaleCandidateDryRunResult {
  return buildWhatsappSaleCandidateDryRun({
    ...baseInput(),
    ...overrides,
    tenantContext: {
      ...baseInput().tenantContext,
      ...overrides.tenantContext,
    },
    inboundMessage: {
      ...baseInput().inboundMessage,
      ...overrides.inboundMessage,
    },
    parsedSignal: {
      ...baseInput().parsedSignal,
      ...overrides.parsedSignal,
    },
    safety: {
      ...baseInput().safety,
      ...overrides.safety,
    },
  });
}

function assertResultNoWrite(result: WhatsappSaleCandidateDryRunResult): string[] {
  const failures: string[] = [];

  for (const [key, expected] of Object.entries(NO_WRITE_FLAGS)) {
    if (result[key as keyof typeof NO_WRITE_FLAGS] !== expected) {
      failures.push(`${key} must be ${expected}`);
    }
  }

  for (const [key, expected] of Object.entries(DECISION_NO_WRITE_FLAGS)) {
    if (result.decision[key as keyof typeof DECISION_NO_WRITE_FLAGS] !== expected) {
      failures.push(`decision.${key} must be ${expected}`);
    }
  }

  return failures;
}

function assertSourceDoesNotContain(source: string, fragments: string[]): string[] {
  return fragments.flatMap((fragment) =>
    source.includes(fragment) ? [`source must not contain forbidden fragment: ${fragment}`] : []
  );
}

function runtimeSource(path: string): string {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("import "))
    .join("\n");
}

function routeShadowSource(): string {
  const source = runtimeSource(WHATSAPP_ROUTE_PATH);
  const start = source.indexOf("const shadowInboundMessage");
  const end = source.indexOf("const receiptWriteGate = evaluateWhatsappReceiptWriteGate()");

  if (start < 0 || end < 0 || end <= start) {
    return "";
  }

  return source.slice(start, end);
}

function expectState(
  result: WhatsappSaleCandidateDryRunResult,
  state: WhatsappSaleCandidateDryRunResult["decision"]["state"]
): string[] {
  return result.decision.state === state ? [] : [`expected state=${state}, got ${result.decision.state}`];
}

function expectStateOneOf(
  result: WhatsappSaleCandidateDryRunResult,
  states: Array<WhatsappSaleCandidateDryRunResult["decision"]["state"]>
): string[] {
  return states.includes(result.decision.state)
    ? []
    : [`expected state one of ${states.join(",")}, got ${result.decision.state}`];
}

const checks: Check[] = [
  {
    name: "dry_run_result_shape_contract_locked",
    run: () => {
      const result = runDryRun();
      const resultKeys = new Set(Object.keys(result));

      return [
        ...OFFICIAL_RESULT_KEYS.flatMap((key) =>
          resultKeys.has(key) ? [] : [`result missing official key: ${key}`]
        ),
        ...(result.mode === "dry_run" ? [] : [`expected mode=dry_run, got ${result.mode}`]),
        ...(Array.isArray(result.warnings) ? [] : ["warnings must be an array"]),
      ];
    },
  },
  {
    name: "dry_run_result_has_no_extra_write_authority",
    run: () => {
      const result = runDryRun();
      const resultKeys = new Set(Object.keys(result));

      return EXTRA_WRITE_AUTHORITY_KEYS.flatMap((key) =>
        resultKeys.has(key) ? [`result must not expose extra write authority key: ${key}`] : []
      );
    },
  },
  {
    name: "dry_run_documented_flags_are_false",
    run: () => assertResultNoWrite(runDryRun()),
  },
  {
    name: "dry_run_prohibited_keys_are_signal_not_dynamic_properties",
    run: () => {
      const source = readFileSync(DRY_RUN_ADAPTER_PATH, "utf8");

      return [
        ...assertSourceDoesNotContain(source, [
          "decisionInput[key]",
          "for (const key of prohibitedKeys)",
          "publicTenantId",
        ]),
        ...(source.includes("prohibitedPayloadKeys: prohibitedKeys")
          ? []
          : ["adapter must pass prohibitedPayloadKeys as a security signal"]),
      ];
    },
  },
  {
    name: "dry_run_input_mapper_preserves_trusted_tenant_context",
    run: () => {
      const input = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {
          tenantId: "trusted-tenant-123",
          mappingId: "trusted-mapping-123",
          salesSourceId: "trusted-source-123",
          phoneNumberId: "trusted-phone-123",
          businessAccountId: "trusted-waba-123",
        },
        inboundMessage: {},
        safety: {
          prohibitedPayloadKeys: ["tenant_id", "tenantId", "x-tenant-id"],
        },
      });

      const failures: string[] = [];
      const expected = {
        tenantId: "trusted-tenant-123",
        mappingId: "trusted-mapping-123",
        salesSourceId: "trusted-source-123",
        phoneNumberId: "trusted-phone-123",
        businessAccountId: "trusted-waba-123",
      };

      for (const [key, value] of Object.entries(expected)) {
        if (input.tenantContext[key as keyof typeof expected] !== value) {
          failures.push(`tenantContext.${key} was not preserved`);
        }
      }

      return failures;
    },
  },
  {
    name: "dry_run_input_mapper_maps_inbound_message_without_inventing_fields",
    run: () => {
      const input = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {},
        inboundMessage: {
          providerMessageId: "wamid.provider.1",
          messageType: "text",
          messageText: "OA-7F3KM venda R$ 197",
        },
      });

      const failures: string[] = [];
      if (input.inboundMessage.providerMessageId !== "wamid.provider.1") {
        failures.push("providerMessageId was not mapped");
      }
      if (input.inboundMessage.messageType !== "text") {
        failures.push("messageType was not mapped");
      }
      if (input.inboundMessage.messageText !== "OA-7F3KM venda R$ 197") {
        failures.push("messageText was not mapped");
      }
      if (input.inboundMessage.payloadDigest !== undefined) {
        failures.push("payloadDigest must remain undefined when absent");
      }
      if (input.inboundMessage.fromPhoneHash !== undefined) {
        failures.push("fromPhoneHash must remain undefined when absent");
      }
      if (input.inboundMessage.receivedAt !== undefined) {
        failures.push("receivedAt must remain undefined when absent");
      }

      const serialized = JSON.stringify(input);
      if (serialized.includes("T") && serialized.includes("Z") && serialized.includes("receivedAt")) {
        failures.push("mapper appears to invent a timestamp");
      }

      return failures;
    },
  },
  {
    name: "dry_run_input_mapper_maps_parser_signal_as_advisory_only",
    run: () => {
      const input = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {},
        inboundMessage: {},
        parsedSignal: {
          parserStatus: "parsed",
          parserAction: "sale",
          parserReason: "structured_sale",
          shortRef: "OA-7F3KM",
          trackingId: "tracking-123",
          amount: 197,
          currency: "BRL",
        },
      });
      const serialized = JSON.stringify(input);
      const forbiddenKeys = [
        "saleConfirmed",
        "canWriteOrder",
        "canWriteAttribution",
        "canEnterRadar",
        "canAutoReceipt",
      ];

      return [
        ...(input.parsedSignal?.parserStatus === "parsed" ? [] : ["parserStatus was not mapped"]),
        ...(input.parsedSignal?.parserAction === "sale" ? [] : ["parserAction was not mapped"]),
        ...(input.parsedSignal?.parserReason === "structured_sale" ? [] : ["parserReason was not mapped"]),
        ...(input.parsedSignal?.shortRef === "OA-7F3KM" ? [] : ["shortRef was not mapped"]),
        ...(input.parsedSignal?.trackingId === "tracking-123" ? [] : ["trackingId was not mapped"]),
        ...(input.parsedSignal?.amount === 197 ? [] : ["amount was not mapped"]),
        ...(input.parsedSignal?.currency === "BRL" ? [] : ["currency was not mapped"]),
        ...forbiddenKeys.flatMap((key) =>
          serialized.includes(key) ? [`mapper output must not create ${key}`] : []
        ),
      ];
    },
  },
  {
    name: "dry_run_input_mapper_maps_duplicate_signal_only_when_provided",
    run: () => {
      const duplicateInput = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {},
        inboundMessage: {},
        persistResult: {
          isDuplicate: true,
        },
      });
      const absentInput = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {},
        inboundMessage: {},
      });

      return [
        ...(duplicateInput.safety?.isDuplicate === true ? [] : ["isDuplicate=true was not mapped"]),
        ...(absentInput.safety?.isDuplicate === undefined
          ? []
          : ["isDuplicate must not be forced to false when persistResult is absent"]),
      ];
    },
  },
  {
    name: "dry_run_input_mapper_prohibited_keys_are_security_signal_only",
    run: () => {
      const input = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {
          tenantId: "trusted-tenant-123",
          mappingId: "trusted-mapping-123",
        },
        inboundMessage: {},
        safety: {
          prohibitedPayloadKeys: ["tenant_id", "tenantId", "x-tenant-id"],
        },
      });
      const output = input as unknown as Record<string, unknown>;
      const serialized = JSON.stringify(input);

      return [
        ...(input.safety?.prohibitedPayloadKeys?.join(",") === "tenant_id,tenantId,x-tenant-id"
          ? []
          : ["prohibitedPayloadKeys were not preserved as safety signal"]),
        ...(input.tenantContext.tenantId === "trusted-tenant-123"
          ? []
          : ["trusted tenantId was overwritten"]),
        ...["tenant_id", "tenantId", "x-tenant-id", "publicTenantId"].flatMap((key) =>
          Object.prototype.hasOwnProperty.call(output, key)
            ? [`mapper output must not create top-level ${key}`]
            : []
        ),
        ...(serialized.includes("\"publicTenantId\"")
          ? ["mapper output must not create publicTenantId"]
          : []),
      ];
    },
  },
  {
    name: "dry_run_input_mapper_output_runs_through_dry_run_no_write",
    run: () => {
      const input = buildWhatsappSaleCandidateDryRunInput({
        tenantContext: {
          tenantId: "tenant-123",
          mappingId: "mapping-123",
          salesSourceId: "source-123",
          phoneNumberId: "phone-number-id-123",
          businessAccountId: "waba-123",
        },
        inboundMessage: {
          providerMessageId: "wamid.provider.1",
          messageId: "wamid.provider.1",
          messageType: "text",
          messageText: "OA-7F3KM venda R$ 197 pedido aprovado sem dados sensiveis extras",
        },
        parsedSignal: {
          parserStatus: "parsed",
          parserAction: "sale",
          parserReason: "structured_sale",
          shortRef: "OA-7F3KM",
          trackingId: "tracking-123",
          amount: 197,
          currency: "BRL",
        },
        persistResult: {
          isDuplicate: false,
        },
      });
      const result = buildWhatsappSaleCandidateDryRun(input);

      return [
        ...(result.mode === "dry_run" ? [] : [`expected mode=dry_run, got ${result.mode}`]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_input_mapper_has_no_runtime_side_effect_source",
    run: () => {
      const source = readFileSync(DRY_RUN_INPUT_MAPPER_PATH, "utf8");

      return assertSourceDoesNotContain(source, [
        "Date.now",
        "createHash",
        "crypto",
        "fetch(",
        "createClient",
        "getSupabase",
        ".insert(",
        ".update(",
        ".delete(",
        ".upsert(",
        "decisionInput[key]",
        "for (const key of prohibitedKeys)",
        "publicTenantId",
      ]);
    },
  },
  {
    name: "whatsapp_route_integrates_shadow_dry_run_only_in_memory",
    run: () => {
      const source = readFileSync(WHATSAPP_ROUTE_PATH, "utf8");

      return [
        ...(source.includes("buildWhatsappSaleCandidateDryRunInput")
          ? []
          : ["route must import/use buildWhatsappSaleCandidateDryRunInput"]),
        ...(source.includes("buildWhatsappSaleCandidateDryRun(")
          ? []
          : ["route must call buildWhatsappSaleCandidateDryRun"]),
        ...assertSourceDoesNotContain(source, [
          "buildWhatsappSaleCandidateDecision",
          "writeCanonicalOrder",
          "enqueue_decision_job",
        ]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_uses_single_inbound_message_source",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const shadowSource = routeShadowSource();

      return [
        ...(source.includes("const shadowInboundMessage = firstInboundMessage")
          ? []
          : ["route must define shadowInboundMessage from the selected inbound message"]),
        ...(source.includes("const shadowMessageText = shadowInboundMessage?.messageText")
          ? []
          : ["route must define shadowMessageText from shadowInboundMessage"]),
        ...(shadowSource ? [] : ["shadow source block not found"]),
        ...(shadowSource.includes("providerMessageId: shadowInboundMessage?.providerMessageId")
          ? []
          : ["shadow providerMessageId must come from shadowInboundMessage"]),
        ...(shadowSource.includes("messageType: shadowInboundMessage?.messageType")
          ? []
          : ["shadow messageType must come from shadowInboundMessage"]),
        ...(shadowSource.includes("messageText: shadowMessageText")
          ? []
          : ["shadow messageText must come from shadowMessageText"]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_does_not_use_payload_wide_message_id",
    run: () => {
      const shadowSource = routeShadowSource();

      return [
        ...(shadowSource ? [] : ["shadow source block not found"]),
        ...assertSourceDoesNotContain(shadowSource, [
          "getFirstMessageId(payload)",
          "messageId: getFirstMessageId",
          "messageId:",
        ]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_parsed_signal_requires_text_match",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const shadowSource = routeShadowSource();

      return [
        ...(source.includes("const parsedBelongsToShadowMessage =")
          ? []
          : ["route must define parsedBelongsToShadowMessage"]),
        ...(source.includes("msgText === shadowMessageText")
          ? []
          : ["parsedBelongsToShadowMessage must compare msgText to shadowMessageText"]),
        ...(shadowSource.includes("parsed && parsedBelongsToShadowMessage")
          ? []
          : ["parsedSignal must be conditioned on parsedBelongsToShadowMessage"]),
        ...(shadowSource.includes("parsedSignal:") ? [] : ["shadow parsedSignal block not found"]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_maps_duplicate_only_for_single_message",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);

      return [
        ...(source.includes("let shadowSingleMessageDuplicate: true | undefined")
          ? []
          : ["route must define shadowSingleMessageDuplicate as true | undefined"]),
        ...(source.includes('inboundMessages.length === 1 && persistResult.status === "duplicate"')
          ? []
          : ["shadow duplicate signal must require a single inbound message and duplicate persist status"]),
        ...(source.includes("shadowSingleMessageDuplicate = true")
          ? []
          : ["route must set shadowSingleMessageDuplicate only to true"]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_never_maps_is_duplicate_false",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);

      return assertSourceDoesNotContain(source, [
        "isDuplicate: false",
        "isDuplicate = false",
        "shadowSingleMessageDuplicate = false",
        'persistResult.status !== "duplicate"',
        "persistResult.ok === false",
      ]);
    },
  },
  {
    name: "whatsapp_route_shadow_omits_persist_result_unless_duplicate_true",
    run: () => {
      const shadowSource = routeShadowSource();

      return [
        ...(shadowSource ? [] : ["shadow source block not found"]),
        ...(shadowSource.includes("shadowSingleMessageDuplicate === true")
          ? []
          : ["shadow persistResult must be gated by shadowSingleMessageDuplicate === true"]),
        ...(shadowSource.includes("persistResult: { isDuplicate: true }")
          ? []
          : ["shadow must pass only persistResult: { isDuplicate: true }"]),
        ...assertSourceDoesNotContain(shadowSource.replace("persistResult: { isDuplicate: true }", ""), [
          "persistResult:",
          "isDuplicate:",
          "safety:",
          "prohibitedPayloadKeys",
        ]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_does_not_use_multi_message_persist_result",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const conditionIndex = source.indexOf('inboundMessages.length === 1 && persistResult.status === "duplicate"');
      const assignmentIndex = source.indexOf("shadowSingleMessageDuplicate = true");
      const shadowSource = routeShadowSource();

      return [
        ...(conditionIndex >= 0 ? [] : ["single-message duplicate condition not found"]),
        ...(assignmentIndex > conditionIndex
          ? []
          : ["shadowSingleMessageDuplicate assignment must follow the single-message duplicate condition"]),
        ...(shadowSource.includes("persistResult: { isDuplicate: true }")
          ? []
          : ["shadow persistResult mapping not found"]),
      ];
    },
  },
  {
    name: "whatsapp_route_parser_runs_before_write_gate_source_contract",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const parserIndex = source.indexOf("parseMerchantReply(");
      const gateIndex = source.indexOf("evaluateWhatsappReceiptWriteGate(");

      return [
        ...(parserIndex >= 0 ? [] : ["parseMerchantReply runtime call not found"]),
        ...(gateIndex >= 0 ? [] : ["evaluateWhatsappReceiptWriteGate runtime call not found"]),
        ...(parserIndex >= 0 && gateIndex >= 0 && parserIndex < gateIndex
          ? []
          : ["parseMerchantReply must run before evaluateWhatsappReceiptWriteGate"]),
      ];
    },
  },
  {
    name: "whatsapp_route_reuses_single_parser_call_source_contract",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const calls = source.match(/\bparseMerchantReply\s*\(/g) ?? [];

      return calls.length === 1
        ? []
        : [`expected exactly one runtime parseMerchantReply call, got ${calls.length}`];
    },
  },
  {
    name: "whatsapp_route_write_core_still_after_write_gate_source_contract",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const gateIndex = source.indexOf("evaluateWhatsappReceiptWriteGate(");
      const branchIndex = source.indexOf("if (receiptWriteGate.enabled)");
      const coreIndex = source.indexOf("writeReceiptCore(");

      return [
        ...(gateIndex >= 0 ? [] : ["evaluateWhatsappReceiptWriteGate runtime call not found"]),
        ...(branchIndex >= 0 ? [] : ["receiptWriteGate.enabled branch not found"]),
        ...(coreIndex >= 0 ? [] : ["writeReceiptCore runtime call not found"]),
        ...(gateIndex >= 0 && coreIndex > gateIndex ? [] : ["writeReceiptCore must remain after write gate"]),
        ...(branchIndex >= 0 && coreIndex > branchIndex
          ? []
          : ["writeReceiptCore must remain inside the receiptWriteGate.enabled branch"]),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_result_is_discarded",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const resultMatches = source.match(/\bshadowDryRunResult\b/g) ?? [];
      const resultIndex = source.indexOf("const shadowDryRunResult = buildWhatsappSaleCandidateDryRun(");
      const voidIndex = source.indexOf("void shadowDryRunResult");
      const forbiddenSinks = [
        "saleConfirmed",
        "receiptWriteAttempted",
        "receiptWriteCode",
        "receiptCandidateCode",
        "receiptWriteGate",
        "NextResponse",
        "buildWhatsappReceiptPayload",
        "writeReceiptCore",
      ];
      const afterResult = resultIndex >= 0 ? source.slice(resultIndex) : source;

      return [
        ...(resultIndex >= 0 ? [] : ["shadow dry-run result assignment not found"]),
        ...(voidIndex > resultIndex ? [] : ["shadow dry-run result must be explicitly discarded with void"]),
        ...(resultMatches.length === 2
          ? []
          : [`shadowDryRunResult must only appear in assignment and void discard, got ${resultMatches.length}`]),
        ...forbiddenSinks.flatMap((sink) => {
          const sinkIndex = afterResult.indexOf(sink);
          return sinkIndex >= 0 && sinkIndex < voidIndex - resultIndex
            ? [`shadow result must not feed ${sink}`]
            : [];
        }),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_runs_outside_receipt_write_gate",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const shadowIndex = source.indexOf("buildWhatsappSaleCandidateDryRun(");
      const branchIndex = source.indexOf("if (receiptWriteGate.enabled)");

      return [
        ...(shadowIndex >= 0 ? [] : ["shadow dry-run call not found"]),
        ...(branchIndex >= 0 ? [] : ["receiptWriteGate.enabled branch not found"]),
        ...(shadowIndex >= 0 && branchIndex >= 0 && shadowIndex < branchIndex
          ? []
          : ["shadow dry-run must run before and outside receiptWriteGate.enabled branch"]),
      ];
    },
  },
  {
    name: "whatsapp_route_no_new_response_contract_terms",
    run: () => {
      const source = readFileSync(WHATSAPP_ROUTE_PATH, "utf8");

      return assertSourceDoesNotContain(source, [
        "dry_run",
        "saleCandidate",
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
        "parserSignal",
      ]);
    },
  },
  {
    name: "whatsapp_route_parser_pre_gate_does_not_invent_sensitive_fields",
    run: () => {
      const routeSource = readFileSync(WHATSAPP_ROUTE_PATH, "utf8");
      const parserSource = readFileSync("lib/origem-assistant/parseMerchantReply.ts", "utf8");

      return [
        ...assertSourceDoesNotContain(routeSource, [
          "payloadDigest",
          "fromPhoneHash",
          "receivedAt",
          "Date.now",
          "new Date",
          "createHash",
          "randomUUID",
        ]),
        ...(parserSource.includes("Date.now") ? ["parser must not use Date.now"] : []),
        ...(parserSource.includes("new Date") ? ["parser must not use new Date"] : []),
        ...(parserSource.includes("createHash") ? ["parser must not use createHash"] : []),
        ...(parserSource.includes("fetch(") ? ["parser must not use fetch"] : []),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_does_not_create_new_write_paths",
    run: () => {
      const source = readFileSync(WHATSAPP_ROUTE_PATH, "utf8");
      const routeDiff = execSync(`git diff -- ${WHATSAPP_ROUTE_PATH}`, { encoding: "utf8" });

      return [
        ...assertSourceDoesNotContain(source, [
          "writeCanonicalOrder",
          "enqueue_decision_job",
          "/api/radar",
          "attribution_results",
          "fetch(",
        ]),
        ...[".insert(", ".update(", ".delete(", ".upsert("].flatMap((fragment) =>
          routeDiff.includes(`+${fragment}`) || routeDiff.includes(`+    ${fragment}`)
            ? [`route diff must not introduce ${fragment}`]
            : []
        ),
      ];
    },
  },
  {
    name: "whatsapp_route_shadow_preserves_receipt_payload_gate",
    run: () => {
      const source = runtimeSource(WHATSAPP_ROUTE_PATH);
      const branchIndex = source.indexOf("if (receiptWriteGate.enabled)");
      const payloadIndex = source.indexOf("buildWhatsappReceiptPayload(");
      const coreIndex = source.indexOf("writeReceiptCore(");

      return [
        ...(branchIndex >= 0 ? [] : ["receiptWriteGate.enabled branch not found"]),
        ...(payloadIndex > branchIndex
          ? []
          : ["buildWhatsappReceiptPayload must remain inside receiptWriteGate.enabled branch"]),
        ...(coreIndex > branchIndex
          ? []
          : ["writeReceiptCore must remain inside receiptWriteGate.enabled branch"]),
      ];
    },
  },
  {
    name: "dry_run_contract_document_exists",
    run: () => {
      const contract = readFileSync(CONTRACT_DOCUMENT_PATH, "utf8");
      const requiredTerms = [
        "no-write",
        "pre-runtime",
        "pre-persistence",
        "tenantContext",
        "prohibitedPayloadKeys",
        "acceptedForWrite=false",
        "touchedPersistence=false",
        "saleConfirmed=false",
        "tracking_links → tracking_sessions/click_events → orders → attribution_results → radar",
      ];

      return requiredTerms.flatMap((term) =>
        contract.includes(term) ? [] : [`contract document missing required term: ${term}`]
      );
    },
  },
  {
    name: "dry_run_structured_message_candidate_created",
    run: () => {
      const result = runDryRun();
      return [
        ...(result.mode === "dry_run" ? [] : [`expected mode=dry_run, got ${result.mode}`]),
        ...expectState(result, "candidate_created"),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_duplicate_message_candidate_duplicate",
    run: () => {
      const result = runDryRun({ safety: { isDuplicate: true } });
      return [...expectState(result, "candidate_duplicate"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_missing_mapping_blocked_or_rejected",
    run: () => {
      const result = runDryRun({ tenantContext: { mappingId: undefined } });
      return [
        ...expectStateOneOf(result, ["candidate_blocked", "candidate_rejected"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_missing_provider_message_rejected",
    run: () => {
      const result = runDryRun({
        inboundMessage: { providerMessageId: undefined, messageId: undefined },
      });
      return [...expectState(result, "candidate_rejected"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_invalid_amount_rejected",
    run: () => {
      const result = runDryRun({ parsedSignal: { amount: -1 } });
      return [...expectState(result, "candidate_rejected"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_unsupported_currency_rejected",
    run: () => {
      const result = runDryRun({ parsedSignal: { currency: "USD" } });
      return [
        ...expectStateOneOf(result, ["candidate_rejected", "candidate_blocked"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_free_text_false_positive_no_write",
    run: () => {
      const result = runDryRun({
        inboundMessage: {
          messageText: "cliente falou que talvez volte depois sem codigo nem valor valido confirmado",
        },
        parsedSignal: {
          parserStatus: "ambiguous",
          parserAction: "unknown",
          parserReason: "unknown_action",
          shortRef: undefined,
          trackingId: undefined,
          amount: undefined,
        },
      });
      return [
        ...expectStateOneOf(result, ["candidate_review_required", "candidate_rejected"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_public_tenant_payload_blocked",
    run: () => {
      const result = runDryRun({
        safety: {
          prohibitedPayloadKeys: ["tenant_id", "tenantId", "x-tenant-id"],
        },
      });
      return [...expectState(result, "candidate_blocked"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_prohibited_keys_do_not_override_trusted_context",
    run: () => {
      const result = runDryRun({
        tenantContext: {
          tenantId: "trusted-tenant-123",
          mappingId: "trusted-mapping-123",
          salesSourceId: "trusted-source-123",
          phoneNumberId: "trusted-phone-123",
        },
        safety: {
          prohibitedPayloadKeys: ["tenantId"],
        },
      });

      return [
        ...expectState(result, "candidate_blocked"),
        ...(result.decision.safeEvidence.tenantId === "trusted-tenant-123"
          ? []
          : [`trusted tenantId was not preserved, got ${result.decision.safeEvidence.tenantId ?? "missing"}`]),
        ...(result.decision.safeEvidence.mappingId === "trusted-mapping-123"
          ? []
          : [`trusted mappingId was not preserved, got ${result.decision.safeEvidence.mappingId ?? "missing"}`]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_no_pii_in_output",
    run: () => {
      const forbiddenConversation =
        "cliente 5511999999999 enviou token=access-token-secret secret=app-secret-value e conversa integral sensivel";
      const result = runDryRun({
        inboundMessage: {
          messageText: forbiddenConversation,
          fromPhoneHash: "sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
        },
      });
      const serialized = JSON.stringify(result);
      const forbiddenFragments = [
        "5511999999999",
        "access-token-secret",
        "app-secret-value",
        forbiddenConversation,
        "rawPayload",
        "raw_payload",
      ];

      return [
        ...forbiddenFragments.flatMap((fragment) =>
          serialized.includes(fragment) ? [`output leaked forbidden fragment: ${fragment}`] : []
        ),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_boundary_flags_always_false",
    run: () => {
      const results = [
        runDryRun(),
        runDryRun({ safety: { isDuplicate: true } }),
        runDryRun({ tenantContext: { mappingId: undefined } }),
        runDryRun({ inboundMessage: { providerMessageId: undefined, messageId: undefined } }),
        runDryRun({ parsedSignal: { amount: 0 } }),
        runDryRun({ parsedSignal: { currency: "USD" } }),
        runDryRun({
          safety: {
            prohibitedPayloadKeys: ["tenant_id"],
          },
        }),
      ];

      return results.flatMap(assertResultNoWrite);
    },
  },
];

let passed = 0;
let failed = 0;
const blockers: string[] = [];

for (const check of checks) {
  const failures = check.run();

  if (failures.length === 0) {
    passed += 1;
    console.log(`PASS ${check.name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${check.name}`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
      blockers.push(`${check.name}: ${failure}`);
    }
  }
}

console.log(`TOTAL PASS ${passed}`);
console.log(`TOTAL FAIL ${failed}`);

if (blockers.length > 0) {
  console.error("BLOCKERS");
  for (const blocker of blockers) {
    console.error(`- ${blocker}`);
  }
  console.error("ESTADO FINAL FAIL");
  process.exit(1);
}

console.log("BLOCKERS none");
console.log("ESTADO FINAL PASS");
