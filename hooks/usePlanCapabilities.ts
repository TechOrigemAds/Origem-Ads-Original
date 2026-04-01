"use client";

import { useMemo } from "react";
import {
  type CapabilityKey,
  type CapabilityOverrides,
  type PlanCode,
  type PlanDefinition,
  type TenantCapabilities,
  getPlanDefinition,
  listEnabledCapabilities,
  normalizeTenantCapabilities,
  resolvePlanCode,
} from "@/lib/plans/planCapabilities";

export type UsePlanCapabilitiesOptions = {
  planCode?: string | null;
  capabilities?: CapabilityOverrides | null;
};

export type UsePlanCapabilitiesResult = {
  planCode: PlanCode;
  definition: PlanDefinition;
  capabilities: TenantCapabilities;
  enabledCapabilities: CapabilityKey[];
  maxTrackedLinksActive: number;
  isProtecao: boolean;
  isLucro: boolean;
  can: (capability: CapabilityKey) => boolean;
};

export function usePlanCapabilities(
  options?: UsePlanCapabilitiesOptions
): UsePlanCapabilitiesResult {
  const resolvedPlanCode = useMemo(
    () => resolvePlanCode(options?.planCode),
    [options?.planCode]
  );

  const definition = useMemo(
    () => getPlanDefinition(resolvedPlanCode),
    [resolvedPlanCode]
  );

  const capabilities = useMemo(
    () => normalizeTenantCapabilities(resolvedPlanCode, options?.capabilities),
    [resolvedPlanCode, options?.capabilities]
  );

  const enabledCapabilities = useMemo(
    () => listEnabledCapabilities(capabilities),
    [capabilities]
  );

  const maxTrackedLinksActive = capabilities.max_tracked_links_active;

  const can = (capability: CapabilityKey) => capabilities[capability] === true;

  return {
    planCode: resolvedPlanCode,
    definition,
    capabilities,
    enabledCapabilities,
    maxTrackedLinksActive,
    isProtecao: resolvedPlanCode === "protecao",
    isLucro: resolvedPlanCode === "lucro",
    can,
  };
}