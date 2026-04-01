"use client";

import type { ReactNode } from "react";
import { usePlanCapabilities } from "@/hooks/usePlanCapabilities";
import type {
  CapabilityKey,
  CapabilityOverrides,
} from "@/lib/plans/planCapabilities";

type FeatureGateProps = {
  planCode?: string | null;
  capabilities?: CapabilityOverrides | null;
  require: CapabilityKey | CapabilityKey[];
  match?: "all" | "any";
  fallback?: ReactNode;
  children: ReactNode;
};

export default function FeatureGate({
  planCode,
  capabilities,
  require,
  match = "all",
  fallback = null,
  children,
}: FeatureGateProps) {
  const { can } = usePlanCapabilities({ planCode, capabilities });

  const required = Array.isArray(require) ? require : [require];

  const isAllowed =
    match === "any"
      ? required.some((capability) => can(capability))
      : required.every((capability) => can(capability));

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}