import { randomUUID } from "node:crypto";
import {
  CONTROLLED_SMOKE_REQUIRED_PREFIX,
  CONTROLLED_SMOKE_REQUIRED_PROVIDER,
} from "./run-whatsapp-receipt-controlled-smoke";

// Canonical values — docs/whatsapp-receipt-smoke-fixtures-contract.md
export const SMOKE_TENANT_NAME = "Origem Smoke WhatsApp Receipt";
export const SMOKE_TENANT_SLUG = "origem-smoke-whatsapp-receipt-tenant";
export const SMOKE_EMAIL = "smoke+whatsapp-receipt@origemads.local";
export const SMOKE_PHONE_NUMBER_ID = "phone-test-smoke-receipt";
export const SMOKE_BUSINESS_ACCOUNT_ID = "business-test-smoke-receipt";
export const SMOKE_TRACKING_LINK_SLUG_PREFIX = "oa-smoke-whatsapp-receipt-";
export const SMOKE_SHORT_REF = "OA-SMKWB";
export const SMOKE_MESSAGE_KEY = "message-smoke-receipt";

const SHORT_REF_RE = /^OA-[A-Z2-9]{5}$/;

function isTestPhoneNumberId(value: string): boolean {
  return /(?:test|fake|smoke|sandbox|fixture)/i.test(value);
}

function containsUuidShape(value: string): boolean {
  return /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(
    value
  );
}

function containsTimestampShape(value: string): boolean {
  return (
    /\d{4}-\d{2}-\d{2}(?:t|T|\s)\d{2}:\d{2}/.test(value) ||
    /\b\d{13}\b/.test(value)
  );
}

function buildExternalOrderId(
  phoneNumberId: string,
  businessAccountId: string,
  messageKey: string,
  trackingKey: string
): string {
  return `${CONTROLLED_SMOKE_REQUIRED_PREFIX}whatsapp:${phoneNumberId}:${businessAccountId}:${messageKey}:${trackingKey}`;
}

export type FixtureSetupStep = {
  step: number;
  target: string;
  operation: "create";
  fields: Record<string, string | boolean | null>;
  dependsOn: string[];
  prefixGuard?: string;
};

export type FixtureTeardownStep = {
  step: number;
  target: string;
  operation: "delete" | "read" | "preserve" | "rpc";
  filters: Record<string, string>;
  prefixGuard?: string;
  note?: string;
};

export type SmokeTenantGeneratedIds = {
  authUserId: string;
  tenantId: string;
  salesSourceId: string;
  mappingId: string;
  adId: string;
  trackingLinkId: string;
  trackingSessionId: string;
  trackingLinkSlug: string;
};

export type FixturesPlan = {
  planType: "dry-run";
  blockedRuntimeExecution: true;
  canonical: {
    tenantName: string;
    tenantSlug: string;
    email: string;
    phoneNumberId: string;
    businessAccountId: string;
    shortRef: string;
    externalOrderId: string;
    provider: string;
    salesSourceStatus: "active";
    externalOrderIdPrefix: string;
  };
  generatedIds: SmokeTenantGeneratedIds;
  guards: {
    phoneNumberIdPassesGuard: boolean;
    shortRefValid: boolean;
    externalOrderIdHasPrefix: boolean;
    externalOrderIdNoUuidShape: boolean;
    externalOrderIdNoTimestampShape: boolean;
    noGeneratedIdInExternalOrderId: boolean;
    noWhatsappInboundEventsInTeardown: boolean;
    allPublicTeardownDeletesHaveTenantId: boolean;
    allPublicTeardownDeletesHaveSpecificKey: boolean;
    teardownAttributionBeforeOrders: boolean;
    teardownOrdersBeforeTrackingEvents: boolean;
    teardownSessionsBeforeLinks: boolean;
    teardownMappingsBeforeSources: boolean;
    teardownMembersProfileBeforeTenant: boolean;
    blockedRuntimeExecution: true;
  };
  warnings: string[];
  setupSteps: FixtureSetupStep[];
  teardownSteps: FixtureTeardownStep[];
};

export function buildFixturesPlan(): FixturesPlan {
  const authUserId = randomUUID();
  const tenantId = randomUUID();
  const salesSourceId = randomUUID();
  const mappingId = randomUUID();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const trackingSessionId = randomUUID();
  // 8 hex chars without dashes — no UUID shape; prefix already contains "smoke"
  const slugSuffix = randomUUID().replace(/-/g, "").slice(0, 8);
  const trackingLinkSlug = `${SMOKE_TRACKING_LINK_SLUG_PREFIX}${slugSuffix}`;

  const generatedIds: SmokeTenantGeneratedIds = {
    authUserId,
    tenantId,
    salesSourceId,
    mappingId,
    adId,
    trackingLinkId,
    trackingSessionId,
    trackingLinkSlug,
  };

  const externalOrderId = buildExternalOrderId(
    SMOKE_PHONE_NUMBER_ID,
    SMOKE_BUSINESS_ACCOUNT_ID,
    SMOKE_MESSAGE_KEY,
    SMOKE_SHORT_REF
  );

  const phoneNumberIdPassesGuard = isTestPhoneNumberId(SMOKE_PHONE_NUMBER_ID);
  const shortRefValid = SHORT_REF_RE.test(SMOKE_SHORT_REF);
  const externalOrderIdHasPrefix = externalOrderId.startsWith(
    CONTROLLED_SMOKE_REQUIRED_PREFIX
  );
  const externalOrderIdNoUuidShape = !containsUuidShape(externalOrderId);
  const externalOrderIdNoTimestampShape = !containsTimestampShape(externalOrderId);
  const noGeneratedIdInExternalOrderId = !Object.values(generatedIds).some(
    (v) => typeof v === "string" && v.length > 8 && externalOrderId.includes(v)
  );

  const warnings: string[] = [];
  if (!phoneNumberIdPassesGuard)
    warnings.push("CRITICAL: phone_number_id fails guard");
  if (!shortRefValid)
    warnings.push("CRITICAL: short_ref does not match ^OA-[A-Z2-9]{5}$");
  if (!externalOrderIdHasPrefix)
    warnings.push("CRITICAL: externalOrderId missing required prefix");
  if (!externalOrderIdNoUuidShape)
    warnings.push("CRITICAL: externalOrderId contains UUID shape");
  if (!externalOrderIdNoTimestampShape)
    warnings.push("CRITICAL: externalOrderId contains timestamp shape");
  if (!noGeneratedIdInExternalOrderId)
    warnings.push("CRITICAL: a generated UUID leaked into externalOrderId");

  // ── Setup steps (FK-safe order) ───────────────────────────────────────────

  const setupSteps: FixtureSetupStep[] = [
    {
      step: 1,
      target: "auth.users",
      operation: "create",
      fields: {
        id: authUserId,
        email: SMOKE_EMAIL,
        email_confirm: true,
      },
      dependsOn: [],
    },
    {
      step: 2,
      target: "public.tenants",
      operation: "create",
      fields: {
        id: tenantId,
        name: SMOKE_TENANT_NAME,
        email: SMOKE_EMAIL,
        owner_id: authUserId,
      },
      dependsOn: ["auth.users"],
    },
    {
      step: 3,
      target: "public.users_profile",
      operation: "create",
      fields: {
        user_id: authUserId,
        email: SMOKE_EMAIL,
        full_name: "Smoke WhatsApp Receipt User",
        tenant_id: tenantId,
      },
      dependsOn: ["public.tenants"],
    },
    {
      step: 4,
      target: "public.tenant_members",
      operation: "create",
      fields: {
        tenant_id: tenantId,
        user_id: authUserId,
        role: "owner",
        is_default: true,
      },
      dependsOn: ["public.users_profile"],
    },
    {
      step: 5,
      target: "public.sales_sources",
      operation: "create",
      fields: {
        id: salesSourceId,
        tenant_id: tenantId,
        name: "Smoke WhatsApp Receipt Source",
        provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
        status: "active",
      },
      dependsOn: ["public.tenant_members"],
      prefixGuard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    },
    {
      step: 6,
      target: "public.whatsapp_phone_number_mappings",
      operation: "create",
      fields: {
        id: mappingId,
        tenant_id: tenantId,
        sales_source_id: salesSourceId,
        phone_number_id: SMOKE_PHONE_NUMBER_ID,
        business_account_id: SMOKE_BUSINESS_ACCOUNT_ID,
        status: "active",
      },
      dependsOn: ["public.sales_sources"],
      prefixGuard: "phone-test-smoke-",
    },
    {
      step: 7,
      target: "public.ads",
      operation: "create",
      fields: {
        id: adId,
        tenant_id: tenantId,
        name: "Smoke WhatsApp Receipt Ad",
        platform: "meta",
        destination_url: "https://example.com/smoke-placeholder",
      },
      dependsOn: ["public.tenant_members"],
    },
    {
      step: 8,
      target: "public.tracking_links",
      operation: "create",
      fields: {
        id: trackingLinkId,
        tenant_id: tenantId,
        name: "Smoke WhatsApp Receipt Link",
        slug: trackingLinkSlug,
        destination_type: "whatsapp",
        active: true,
      },
      dependsOn: ["public.ads"],
      prefixGuard: SMOKE_TRACKING_LINK_SLUG_PREFIX,
    },
    {
      step: 9,
      target: "public.tracking_sessions",
      operation: "create",
      fields: {
        id: trackingSessionId,
        tenant_id: tenantId,
        ad_id: adId,
        tracking_id: trackingSessionId,
        short_ref: SMOKE_SHORT_REF,
        expires_at: "[now() + interval '7 days']",
      },
      dependsOn: ["public.ads"],
      prefixGuard: "OA-",
    },
  ];

  // ── Teardown steps (FK-safe order) ────────────────────────────────────────

  const teardownSteps: FixtureTeardownStep[] = [
    {
      step: 1,
      target: "public.orders",
      operation: "read",
      filters: {
        tenant_id: tenantId,
        order_id: externalOrderId,
      },
      note: "captures order.id by order_id (writeCanonicalOrder contract); fallback by external_order_id in runtime",
    },
    {
      step: 2,
      target: "public.attribution_results",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        order_id: "[captured from step 1]",
      },
      prefixGuard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
      note: "must precede orders delete (FK: attribution_results.order_id -> orders.id)",
    },
    {
      step: 3,
      target: "public.orders",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        order_id: externalOrderId,
      },
      prefixGuard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
      note: "primary by order_id (writeCanonicalOrder contract); fallback by external_order_id in runtime",
    },
    {
      step: 4,
      target: "public.tracking_events",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        unique_external_id: externalOrderId,
      },
      prefixGuard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    },
    {
      step: 5,
      target: "internal.decision_jobs",
      operation: "rpc",
      filters: {
        p_tenant_id: tenantId,
        p_source_event_id: externalOrderId,
      },
      note: "via smoke_cleanup_decision_jobs RPC (SECURITY DEFINER, service_role only, prefix-guarded)",
      prefixGuard: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    },
    {
      step: 6,
      target: "public.tracking_sessions",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        id: trackingSessionId,
      },
    },
    {
      step: 7,
      target: "public.tracking_links",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        id: trackingLinkId,
      },
      prefixGuard: SMOKE_TRACKING_LINK_SLUG_PREFIX,
    },
    {
      step: 8,
      target: "public.whatsapp_phone_number_mappings",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        id: mappingId,
      },
      prefixGuard: "phone-test-smoke-",
    },
    {
      step: 9,
      target: "public.sales_sources",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        id: salesSourceId,
      },
    },
    {
      step: 10,
      target: "public.tenant_members",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        user_id: authUserId,
      },
    },
    {
      step: 11,
      target: "public.users_profile",
      operation: "delete",
      filters: {
        tenant_id: tenantId,
        user_id: authUserId,
      },
    },
    {
      step: 12,
      target: "public.tenants",
      operation: "delete",
      filters: {
        id: tenantId,
      },
      note: "tenants table uses id as isolation (PK — no tenant_id column on this table)",
    },
    {
      step: 13,
      target: "auth.users",
      operation: "delete",
      filters: {
        id: authUserId,
      },
      note: "via admin.auth.admin.deleteUser — last step",
    },
    {
      step: 14,
      target: "public.whatsapp_inbound_events",
      operation: "preserve",
      filters: {},
      note: "NEVER DELETE — permanent audit trail",
    },
  ];

  // ── Guard evaluations ─────────────────────────────────────────────────────

  const publicOrInternalDeleteSteps = teardownSteps.filter(
    (s) =>
      s.operation === "delete" &&
      (s.target.startsWith("public.") || s.target.startsWith("internal."))
  );

  const noWhatsappInboundEventsInTeardown = !teardownSteps.some(
    (s) =>
      s.operation === "delete" && s.target.includes("whatsapp_inbound_events")
  );

  const allPublicTeardownDeletesHaveTenantId = publicOrInternalDeleteSteps.every(
    (s) => {
      if (s.target === "public.tenants") return "id" in s.filters;
      return "tenant_id" in s.filters;
    }
  );

  const allPublicTeardownDeletesHaveSpecificKey = publicOrInternalDeleteSteps.every(
    (s) => Object.keys(s.filters).filter((k) => k !== "tenant_id").length > 0
  );

  const idx = (target: string, op: "delete" | "read" | "preserve" = "delete") =>
    teardownSteps.findIndex((s) => s.target === target && s.operation === op);

  const attrIdx = idx("public.attribution_results");
  const ordersDelIdx = idx("public.orders");
  const eventsIdx = idx("public.tracking_events");
  const sessionsIdx = idx("public.tracking_sessions");
  const linksIdx = idx("public.tracking_links");
  const mappingsIdx = idx("public.whatsapp_phone_number_mappings");
  const sourcesIdx = idx("public.sales_sources");
  const membersIdx = idx("public.tenant_members");
  const profileIdx = idx("public.users_profile");
  const tenantsIdx = idx("public.tenants");

  const teardownAttributionBeforeOrders = attrIdx !== -1 && ordersDelIdx !== -1 && attrIdx < ordersDelIdx;
  const teardownOrdersBeforeTrackingEvents = ordersDelIdx !== -1 && eventsIdx !== -1 && ordersDelIdx < eventsIdx;
  const teardownSessionsBeforeLinks = sessionsIdx !== -1 && linksIdx !== -1 && sessionsIdx < linksIdx;
  const teardownMappingsBeforeSources = mappingsIdx !== -1 && sourcesIdx !== -1 && mappingsIdx < sourcesIdx;
  const teardownMembersProfileBeforeTenant =
    membersIdx !== -1 && tenantsIdx !== -1 && membersIdx < tenantsIdx &&
    profileIdx !== -1 && profileIdx < tenantsIdx;

  if (!noWhatsappInboundEventsInTeardown)
    warnings.push("CRITICAL: whatsapp_inbound_events in teardown deletes");
  if (!allPublicTeardownDeletesHaveTenantId)
    warnings.push("CRITICAL: teardown step missing tenant isolation filter");
  if (!allPublicTeardownDeletesHaveSpecificKey)
    warnings.push("CRITICAL: teardown has broad delete (tenant_id only)");
  if (!teardownAttributionBeforeOrders)
    warnings.push("CRITICAL: attribution_results must precede orders");
  if (!teardownOrdersBeforeTrackingEvents)
    warnings.push("CRITICAL: orders must precede tracking_events");
  if (!teardownSessionsBeforeLinks)
    warnings.push("CRITICAL: tracking_sessions must precede tracking_links");
  if (!teardownMappingsBeforeSources)
    warnings.push("CRITICAL: mappings must precede sales_sources");
  if (!teardownMembersProfileBeforeTenant)
    warnings.push("CRITICAL: members/profile must precede tenants");

  return {
    planType: "dry-run",
    blockedRuntimeExecution: true,
    canonical: {
      tenantName: SMOKE_TENANT_NAME,
      tenantSlug: SMOKE_TENANT_SLUG,
      email: SMOKE_EMAIL,
      phoneNumberId: SMOKE_PHONE_NUMBER_ID,
      businessAccountId: SMOKE_BUSINESS_ACCOUNT_ID,
      shortRef: SMOKE_SHORT_REF,
      externalOrderId,
      provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
      salesSourceStatus: "active",
      externalOrderIdPrefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    },
    generatedIds,
    guards: {
      phoneNumberIdPassesGuard,
      shortRefValid,
      externalOrderIdHasPrefix,
      externalOrderIdNoUuidShape,
      externalOrderIdNoTimestampShape,
      noGeneratedIdInExternalOrderId,
      noWhatsappInboundEventsInTeardown,
      allPublicTeardownDeletesHaveTenantId,
      allPublicTeardownDeletesHaveSpecificKey,
      teardownAttributionBeforeOrders,
      teardownOrdersBeforeTrackingEvents,
      teardownSessionsBeforeLinks,
      teardownMappingsBeforeSources,
      teardownMembersProfileBeforeTenant,
      blockedRuntimeExecution: true,
    },
    warnings,
    setupSteps,
    teardownSteps,
  };
}

// Run when invoked directly via tsx
const scriptFile = process.argv[1] ?? "";
if (
  scriptFile.endsWith("plan-whatsapp-receipt-smoke-fixtures.ts") ||
  scriptFile.endsWith("plan-whatsapp-receipt-smoke-fixtures.js")
) {
  process.stdout.write(JSON.stringify(buildFixturesPlan(), null, 2) + "\n");
}
