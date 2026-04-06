import { resolvePlanCode, type PlanCode } from "@/lib/plans/planCapabilities";

type GenericRecord = Record<string, unknown>;

export type CommercialPlanSource =
  | "subscriptions"
  | "tenants"
  | "tenant_capabilities"
  | "fallback";

export type ResolveCommercialPlanInput = {
  subscriptionRows: GenericRecord[];
  tenantPlanCode?: string | null;
  tenantCapabilitiesPlanCode?: string | null;
};

export type ResolveCommercialPlanResult = {
  planCode: PlanCode;
  source: CommercialPlanSource;
};

function readObject(value: unknown): GenericRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as GenericRecord;
}

function readString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (value === 1) return true;
    if (value === 0) return false;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (["true", "1", "yes", "y", "enabled", "active", "on"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no", "n", "disabled", "inactive", "off"].includes(normalized)) {
    return false;
  }

  return null;
}

function readPlanCodeFromCandidates(candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    const value = readString(candidate);
    if (value) {
      return value;
    }
  }

  return null;
}

function extractPlanCodeFromRow(row: GenericRecord | null): string | null {
  if (!row) return null;

  const metadata = readObject(row.metadata);

  return readPlanCodeFromCandidates([
    row.plan_code,
    row.plan,
    row.subscription_plan,
    row.current_plan,
    row.profile,
    metadata?.plan_code,
    metadata?.plan,
    metadata?.subscription_plan,
    metadata?.current_plan,
    metadata?.profile,
    metadata?.value,
  ]);
}

function isSubscriptionActive(row: GenericRecord): boolean {
  const activeFlag =
    readBoolean(row.active) ??
    readBoolean(row.is_active) ??
    readBoolean(row.enabled);

  if (activeFlag === true) {
    return true;
  }

  const status = readPlanCodeFromCandidates([
    row.status,
    row.stripe_status,
    row.subscription_status,
    row.state,
  ])?.toLowerCase();

  return Boolean(status && ["active", "trialing", "trial", "paid"].includes(status));
}

function inferPlanCodeFromSubscriptionSignals(row: GenericRecord): string | null {
  const metadata = readObject(row.metadata);
  const candidates = [
    row.price_id,
    row.stripe_price_id,
    row.stripe_subscription_id,
    row.checkout_session_id,
    metadata?.price_id,
    metadata?.stripe_price_id,
    metadata?.plan_code,
    metadata?.plan,
    metadata?.profile,
    metadata?.value,
  ]
    .map((value) => readString(value))
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLowerCase());

  for (const value of candidates) {
    if (/(lucro|growth|pro|premium|plus|profit)/.test(value)) {
      return "lucro";
    }

    if (/(protecao|proteção|starter|basic|entry|start)/.test(value)) {
      return "protecao";
    }
  }

  return null;
}

function parseTimestamp(value: unknown): number {
  const raw = readString(value);
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sortByMostRecent(rows: GenericRecord[]): GenericRecord[] {
  return [...rows].sort((a, b) => {
    const aUpdated = parseTimestamp(a.updated_at);
    const bUpdated = parseTimestamp(b.updated_at);

    if (aUpdated !== bUpdated) {
      return bUpdated - aUpdated;
    }

    const aCreated = parseTimestamp(a.created_at);
    const bCreated = parseTimestamp(b.created_at);
    return bCreated - aCreated;
  });
}

export function resolveCommercialPlan(
  input: ResolveCommercialPlanInput
): ResolveCommercialPlanResult {
  const activeSubscriptions = sortByMostRecent(input.subscriptionRows).filter((row) =>
    isSubscriptionActive(row)
  );

  if (activeSubscriptions.length > 0) {
    for (const row of activeSubscriptions) {
      const explicitPlanCode = extractPlanCodeFromRow(row);
      if (explicitPlanCode) {
        return {
          planCode: resolvePlanCode(explicitPlanCode),
          source: "subscriptions",
        };
      }
    }

    for (const row of activeSubscriptions) {
      const inferredPlanCode = inferPlanCodeFromSubscriptionSignals(row);
      if (inferredPlanCode) {
        return {
          planCode: resolvePlanCode(inferredPlanCode),
          source: "subscriptions",
        };
      }
    }

    // Active subscription without explicit marker must not silently degrade.
    return {
      planCode: "lucro",
      source: "subscriptions",
    };
  }

  if (readString(input.tenantPlanCode)) {
    return {
      planCode: resolvePlanCode(input.tenantPlanCode),
      source: "tenants",
    };
  }

  if (readString(input.tenantCapabilitiesPlanCode)) {
    return {
      planCode: resolvePlanCode(input.tenantCapabilitiesPlanCode),
      source: "tenant_capabilities",
    };
  }

  return {
    planCode: "protecao",
    source: "fallback",
  };
}

