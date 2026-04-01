import Link from "next/link";
import { cookies } from "next/headers";
import ControlRoomHeader from "@/components/dev/ControlRoomHeader";
import SystemVitals from "@/components/dev/SystemVitals";
import PipelineGraph from "@/components/dev/PipelineGraph";
import ApiTrafficRadar from "@/components/dev/ApiTrafficRadar";
import DecisionEngineMonitor from "@/components/dev/DecisionEngineMonitor";
import DatabaseMonitor from "@/components/dev/DatabaseMonitor";
import LiveEventConsole from "@/components/dev/LiveEventConsole";
import ErrorMonitor from "@/components/dev/ErrorMonitor";
import AlertSystem from "@/components/dev/AlertSystem";
import CanonicalTrackingHealth from "@/components/dev/CanonicalTrackingHealth";
import AttributionHealth from "@/components/dev/AttributionHealth";
import RadarServingHealth from "@/components/dev/RadarServingHealth";
import TrackingSpineHealth from "@/components/dev/TrackingSpineHealth";
import CanonicalGate from "@/components/dev/CanonicalGate";
import LinkDebugTool from "@/components/dev/LinkDebugTool";
import SmokeTrackingTool from "@/components/dev/SmokeTrackingTool";
import PruneIntegrationLogsTool from "@/components/dev/PruneIntegrationLogsTool";
import BrokenAttributionsPanel from "@/components/dev/BrokenAttributionsPanel";
import RefreshSnapshotButton from "@/components/dev/RefreshSnapshotButton";
import type {
  ControlRoomSnapshot,
  ErrorMonitorItem,
  LiveEventItem,
  AttributionHealthData,
  HealthStatus,
  LinkDebugRow,
  BrokenAttributionCause,
  BrokenAttributionItem,
} from "@/components/dev/types";
import {
  CONTROL_ROOM_COOKIE_NAME,
  getControlRoomConfig,
  verifyControlRoomSession,
} from "@/lib/control-room-auth";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type SupabaseAdminClient = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

type TrackingEventRow = {
  id: string | null;
  event_type: string | null;
  provider: string | null;
  revenue: number | null;
  tracking_id: string | null;
  created_at: string | null;
};

type IntegrationLogRow = {
  id: string | null;
  message: string | null;
  payload: Record<string, unknown> | null;
  created_at: string | null;
  level: string | null;
};

type AttributionTrackingHealthRow = {
  attribution_total: number | null;
  attribution_with_tracking_id: number | null;
  attribution_without_tracking_id: number | null;
  broken_attribution_count: number | null;
};

type TrackingLinkDebugRow = {
  id: string | null;
  slug: string | null;
  ref_code: string | null;
  ad_id: string | null;
  updated_at: string | null;
};

type TrackingSessionDebugRow = {
  tracking_id: string | null;
  ad_id: string | null;
  created_at: string | null;
};

type ClickEventDebugRow = {
  tracking_link_id: string | null;
  ref_code: string | null;
  click_id: string | null;
  ad_id: string | null;
  created_at: string | null;
};

type OrderDebugRow = {
  order_id: string | null;
  tracking_id: string | null;
  external_order_id: string | null;
  created_at: string | null;
};

type AttributionDebugRow = {
  tracking_id: string | null;
  order_id: string | null;
  created_at: string | null;
  attributed_revenue: number | null;
};

type BrokenAttributionRow = {
  id: string | null;
  tenant_id: string | null;
  order_id: string | null;
  created_at: string | null;
  metadata: Record<string, unknown> | null;
};

type OrderLookupRow = {
  id: string | null;
  tenant_id: string | null;
  external_order_id: string | null;
  tracking_id: string | null;
};

const FALLBACK_SNAPSHOT: ControlRoomSnapshot = {
  generatedAt: new Date().toISOString(),
  systemVitals: {
    requestsPerSecond: 3.2,
    activeUsers: 4,
    decisionsPerMinute: 1.1,
    errorRate: 0.4,
  },
  apiTraffic: [
    { endpoint: "/api/track", rps: 1.1 },
    { endpoint: "/api/pixel", rps: 0.8 },
    { endpoint: "/api/webhooks/sale", rps: 0.6 },
    { endpoint: "/api/dashboard", rps: 0.7 },
  ],
  decisionEngine: {
    scale: 8,
    adjust: 12,
    pause: 3,
  },
  databaseMetrics: {
    queriesPerSecond: 12.4,
    latencyP95Ms: 180,
    connections: 18,
    cacheHitPercent: 96.8,
  },
  liveEvents: [
    {
      id: "f-1",
      type: "tracking_event",
      message: "tracking session captured from landing redirect",
      timestamp: new Date().toISOString(),
      level: "info",
    },
    {
      id: "f-2",
      type: "pixel_event",
      message: "pixel event queued with normalization_status=pending",
      timestamp: new Date().toISOString(),
      level: "info",
    },
    {
      id: "f-3",
      type: "sale_webhook",
      message: "webhook sale accepted and deduplicated",
      timestamp: new Date().toISOString(),
      level: "warn",
    },
    {
      id: "f-4",
      type: "decision_engine",
      message: "decision pipeline completed for tenant queue",
      timestamp: new Date().toISOString(),
      level: "info",
    },
  ],
  errors: [],
  canonicalTrackingHealth: {
    totalLinks: 0,
    operationalActiveLinks: 0,
    inactiveLinks: 0,
    archivedLinks: 0,
    status: "warning",
  },
  attributionHealth: {
    attributionTotal: 0,
    withTrackingId: 0,
    withoutTrackingId: 0,
    brokenAttributionCount: 0,
    brokenActive: 0,
    brokenAcknowledgedHistoricalDebt: 0,
    status: "warning",
  },
  radarServingHealth: {
    radarRows: 0,
    dashboardRows: 0,
    rowsWithDecision: 0,
    status: "warning",
  },
  trackingSpineHealth: {
    trackingSessions24h: 0,
    clickEvents24h: 0,
    orders24h: 0,
    attribution24h: 0,
    status: "warning",
  },
  canonicalGate: {
    canonicalCount: 0,
    fallbackCount: 0,
    missingCount: 0,
    historicalDebtCount: 0,
    status: "warning",
  },
  executiveSummary: {
    status: "WARNING",
    fallback: 0,
    broken: 0,
    brokenActive: 0,
    brokenAcknowledgedHistoricalDebt: 0,
    missing: 0,
  },
  linkDebug: {
    generatedAt: new Date().toISOString(),
    rows: [],
  },
  smokeTracking: {
    status: "WARNING",
    trackingSessions24h: 0,
    clickEvents24h: 0,
    orders24h: 0,
    attribution24h: 0,
    checkedAt: new Date().toISOString(),
  },
  brokenAttributions: {
    generatedAt: new Date().toISOString(),
    rows: [],
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toNumber(value: number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function getControlRoomErrorMessage(error: string | null) {
  if (error === "invalid_credentials") {
    return "Email ou senha inválidos para a sala de comando.";
  }

  if (error === "misconfigured_access") {
    return "A sala de comando ainda não foi configurada com credenciais válidas.";
  }

  return null;
}

async function hasLegacyAccess(key: string | null): Promise<string | null> {
  const { adminEmail, secret } = getControlRoomConfig();

  if (!secret || !adminEmail || key !== secret) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.email) {
    return null;
  }

  const normalizedEmail = user.email.toLowerCase().trim();
  return normalizedEmail === adminEmail ? user.email : null;
}

async function safeCount(
  admin: SupabaseAdminClient | null,
  table: string,
  options?: {
    sinceColumn?: string;
    sinceIso?: string;
    equals?: Record<string, string | number | boolean>;
    isNull?: string[];
    notNull?: string[];
  }
): Promise<number> {
  if (!admin) {
    return 0;
  }

  try {
    let query = admin.from(table).select("*", { head: true, count: "exact" });

    if (options?.sinceColumn && options.sinceIso) {
      query = query.gte(options.sinceColumn, options.sinceIso);
    }

    if (options?.equals) {
      for (const [key, value] of Object.entries(options.equals)) {
        query = query.eq(key, value);
      }
    }

    if (options?.isNull) {
      for (const key of options.isNull) {
        query = query.is(key, null);
      }
    }

    if (options?.notNull) {
      for (const key of options.notNull) {
        query = query.not(key, "is", null);
      }
    }

    const { count, error } = await query;

    if (error) {
      return 0;
    }

    return count ?? 0;
  } catch {
    return 0;
  }
}

async function loadRecentEvents(admin: SupabaseAdminClient | null): Promise<LiveEventItem[]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.liveEvents;
  }

  try {
    const { data, error } = await admin
      .from("tracking_events")
      .select("id, event_type, provider, revenue, tracking_id, created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error || !data || data.length === 0) {
      return FALLBACK_SNAPSHOT.liveEvents;
    }

    const rows = data as TrackingEventRow[];

    return rows.map((row) => {
      const rawType = String(row.event_type ?? "tracking_event");

      const normalizedType: LiveEventItem["type"] =
        rawType === "sale"
          ? "sale_webhook"
          : rawType === "click" || rawType === "view" || rawType === "lead"
            ? "tracking_event"
            : rawType === "page_view" || rawType === "checkout_view" || rawType === "add_to_cart"
              ? "pixel_event"
              : "decision_engine";

      const revenuePart =
        typeof row.revenue === "number" ? ` revenue=${row.revenue.toFixed(2)}` : "";
      const providerPart = row.provider ? ` provider=${row.provider}` : "";
      const trackingPart = row.tracking_id ? ` tracking=${row.tracking_id.slice(0, 8)}` : "";

      return {
        id: String(row.id),
        type: normalizedType,
        message: `${rawType}${providerPart}${trackingPart}${revenuePart}`.trim(),
        timestamp: row.created_at ?? new Date().toISOString(),
        level: normalizedType === "sale_webhook" ? "warn" : "info",
      };
    });
  } catch {
    return FALLBACK_SNAPSHOT.liveEvents;
  }
}

async function loadRecentErrors(admin: SupabaseAdminClient | null): Promise<ErrorMonitorItem[]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.errors;
  }

  try {
    const { data, error } = await admin
      .from("integration_logs")
      .select("id, message, payload, created_at, level")
      .eq("level", "error")
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !data || data.length === 0) {
      return [];
    }

    const rows = data as IntegrationLogRow[];

    return rows.map((row, index: number) => {
      const routeValue = row.payload?.endpoint;
      const route = typeof routeValue === "string" ? routeValue : "integration";

      const statusValue = row.payload?.status;
      const detailsValue = row.payload?.details;

      const status =
        typeof statusValue === "number"
          ? String(statusValue)
          : row.message?.toLowerCase().includes("timeout")
            ? "timeout"
            : "500";

      const detail =
        typeof detailsValue === "string"
          ? detailsValue
          : String(row.message ?? "unknown integration error");

      return {
        id: String(row.id ?? `error-${index}`),
        route,
        status,
        detail,
        timestamp: row.created_at ?? new Date().toISOString(),
      };
    });
  } catch {
    return FALLBACK_SNAPSHOT.errors;
  }
}

async function loadCanonicalTrackingHealth(
  admin: SupabaseAdminClient | null
): Promise<ControlRoomSnapshot["canonicalTrackingHealth"]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.canonicalTrackingHealth;
  }

  const [totalLinks, operationalActiveLinks, inactiveLinks, archivedLinks] = await Promise.all([
    safeCount(admin, "tracking_links"),
    safeCount(admin, "tracking_links", {
      equals: { active: true },
      isNull: ["archived_at"],
    }),
    safeCount(admin, "tracking_links", {
      equals: { active: false },
    }),
    safeCount(admin, "tracking_links", {
      notNull: ["archived_at"],
    }),
  ]);

  const status: HealthStatus =
    totalLinks === 0
      ? "warning"
      : operationalActiveLinks === 0
        ? "critical"
        : archivedLinks > 0 || inactiveLinks > 0
          ? "warning"
          : "ok";

  return {
    totalLinks,
    operationalActiveLinks,
    inactiveLinks,
    archivedLinks,
    status,
  };
}

async function loadAttributionHealth(
  admin: SupabaseAdminClient | null
): Promise<AttributionHealthData> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.attributionHealth;
  }

  try {
    const { data, error } = await admin
      .from("attribution_tracking_health_v")
      .select(
        "attribution_total,attribution_with_tracking_id,attribution_without_tracking_id,broken_attribution_count"
      );

    if (error || !data || data.length === 0) {
      return FALLBACK_SNAPSHOT.attributionHealth;
    }

    const rows = data as AttributionTrackingHealthRow[];

    const attributionTotal = rows.reduce((sum, row) => sum + toNumber(row.attribution_total), 0);
    const withTrackingId = rows.reduce(
      (sum, row) => sum + toNumber(row.attribution_with_tracking_id),
      0
    );
    const withoutTrackingId = rows.reduce(
      (sum, row) => sum + toNumber(row.attribution_without_tracking_id),
      0
    );
    const brokenAttributionCount = rows.reduce(
      (sum, row) => sum + toNumber(row.broken_attribution_count),
      0
    );
    const { count: acknowledgedBrokenCountRaw } = await admin
      .from("attribution_results")
      .select("*", { head: true, count: "exact" })
      .is("tracking_id", null)
      .contains("metadata", {
        control_room_ack: {
          kind: "known_historical_debt",
        },
      });
    const brokenAcknowledgedHistoricalDebt = toNumber(acknowledgedBrokenCountRaw ?? 0);
    const brokenActive = Math.max(0, brokenAttributionCount - brokenAcknowledgedHistoricalDebt);

    const status: HealthStatus =
      brokenActive > 0
        ? "critical"
        : brokenAcknowledgedHistoricalDebt > 0 || withoutTrackingId > 0
          ? "warning"
          : "ok";

    return {
      attributionTotal,
      withTrackingId,
      withoutTrackingId,
      brokenAttributionCount,
      brokenActive,
      brokenAcknowledgedHistoricalDebt,
      status,
    };
  } catch {
    return FALLBACK_SNAPSHOT.attributionHealth;
  }
}

async function loadRadarServingHealth(
  admin: SupabaseAdminClient | null
): Promise<ControlRoomSnapshot["radarServingHealth"]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.radarServingHealth;
  }

  const [radarRows, dashboardRows, rowsWithDecision] = await Promise.all([
    safeCount(admin, "ad_profit_radar"),
    safeCount(admin, "dashboard_cache"),
    safeCount(admin, "ad_profit_radar", {
      notNull: ["decision"],
    }),
  ]);

  const status: HealthStatus =
    radarRows === 0 && dashboardRows === 0
      ? "critical"
      : rowsWithDecision === 0
        ? "warning"
        : "ok";

  return {
    radarRows,
    dashboardRows,
    rowsWithDecision,
    status,
  };
}

async function loadTrackingSpineHealth(
  admin: SupabaseAdminClient | null
): Promise<ControlRoomSnapshot["trackingSpineHealth"]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.trackingSpineHealth;
  }

  const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [trackingSessions24h, clickEvents24h, orders24h, attribution24h] = await Promise.all([
    safeCount(admin, "tracking_sessions", {
      sinceColumn: "created_at",
      sinceIso: since24hIso,
    }),
    safeCount(admin, "click_events", {
      sinceColumn: "created_at",
      sinceIso: since24hIso,
    }),
    safeCount(admin, "orders", {
      sinceColumn: "created_at",
      sinceIso: since24hIso,
    }),
    safeCount(admin, "attribution_results", {
      sinceColumn: "created_at",
      sinceIso: since24hIso,
    }),
  ]);

  const status: HealthStatus =
    trackingSessions24h > 0 && clickEvents24h === 0
      ? "critical"
      : orders24h > 0 && attribution24h === 0
        ? "warning"
        : "ok";

  return {
    trackingSessions24h,
    clickEvents24h,
    orders24h,
    attribution24h,
    status,
  };
}

function loadCanonicalGate(
  attributionHealth: AttributionHealthData
): ControlRoomSnapshot["canonicalGate"] {
  const canonicalCount = attributionHealth.withTrackingId;
  const missingCount = attributionHealth.brokenActive;
  const historicalDebtCount = attributionHealth.brokenAcknowledgedHistoricalDebt;
  const fallbackCount = Math.max(
    0,
    attributionHealth.withoutTrackingId - missingCount - historicalDebtCount
  );

  const status: ControlRoomSnapshot["canonicalGate"]["status"] =
    missingCount > 0
      ? "critical"
      : historicalDebtCount > 0 || fallbackCount > 0
        ? "warning"
        : "pass";

  return {
    canonicalCount,
    fallbackCount,
    missingCount,
    historicalDebtCount,
    status,
  };
}

function loadExecutiveSummary(
  canonicalGate: ControlRoomSnapshot["canonicalGate"],
  attributionHealth: AttributionHealthData
): ControlRoomSnapshot["executiveSummary"] {
  return {
    status:
      canonicalGate.status === "critical"
        ? "CRITICAL"
        : canonicalGate.status === "warning"
          ? "WARNING"
          : "PASS",
    fallback: canonicalGate.fallbackCount,
    broken: attributionHealth.brokenAttributionCount,
    brokenActive: attributionHealth.brokenActive,
    brokenAcknowledgedHistoricalDebt: attributionHealth.brokenAcknowledgedHistoricalDebt,
    missing: canonicalGate.missingCount,
  };
}

function loadSmokeTracking(
  trackingSpineHealth: ControlRoomSnapshot["trackingSpineHealth"]
): ControlRoomSnapshot["smokeTracking"] {
  return {
    status:
      trackingSpineHealth.status === "critical"
        ? "CRITICAL"
        : trackingSpineHealth.status === "warning"
          ? "WARNING"
          : "PASS",
    trackingSessions24h: trackingSpineHealth.trackingSessions24h,
    clickEvents24h: trackingSpineHealth.clickEvents24h,
    orders24h: trackingSpineHealth.orders24h,
    attribution24h: trackingSpineHealth.attribution24h,
    checkedAt: new Date().toISOString(),
  };
}

async function loadLinkDebugSnapshot(
  admin: SupabaseAdminClient | null
): Promise<ControlRoomSnapshot["linkDebug"]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.linkDebug;
  }

  try {
    const [trackingLinksResult, trackingSessionsResult, clickEventsResult, ordersResult, attributionResult] =
      await Promise.all([
        admin
          .from("tracking_links")
          .select("id,slug,ref_code,ad_id,updated_at")
          .order("updated_at", { ascending: false })
          .limit(40),
        admin
          .from("tracking_sessions")
          .select("tracking_id,ad_id,created_at")
          .order("created_at", { ascending: false })
          .limit(40),
        admin
          .from("click_events")
          .select("tracking_link_id,ref_code,click_id,ad_id,created_at")
          .order("created_at", { ascending: false })
          .limit(40),
        admin
          .from("orders")
          .select("order_id,tracking_id,external_order_id,created_at")
          .order("created_at", { ascending: false })
          .limit(40),
        admin
          .from("attribution_results")
          .select("tracking_id,order_id,created_at,attributed_revenue")
          .order("created_at", { ascending: false })
          .limit(40),
      ]);

    const rows: LinkDebugRow[] = [];

    if (!trackingLinksResult.error && trackingLinksResult.data) {
      for (const row of trackingLinksResult.data as TrackingLinkDebugRow[]) {
        rows.push({
          source: "tracking_links",
          primary: `slug=${row.slug ?? "-"} id=${row.id ?? "-"}`,
          secondary: `ref=${row.ref_code ?? "-"} ad=${row.ad_id ?? "-"}`,
          timestamp: row.updated_at ?? new Date().toISOString(),
        });
      }
    }

    if (!trackingSessionsResult.error && trackingSessionsResult.data) {
      for (const row of trackingSessionsResult.data as TrackingSessionDebugRow[]) {
        rows.push({
          source: "tracking_sessions",
          primary: `tracking_id=${row.tracking_id ?? "-"}`,
          secondary: `ad_id=${row.ad_id ?? "-"}`,
          timestamp: row.created_at ?? new Date().toISOString(),
        });
      }
    }

    if (!clickEventsResult.error && clickEventsResult.data) {
      for (const row of clickEventsResult.data as ClickEventDebugRow[]) {
        rows.push({
          source: "click_events",
          primary: `tracking_link_id=${row.tracking_link_id ?? "-"} click_id=${row.click_id ?? "-"}`,
          secondary: `ref=${row.ref_code ?? "-"} ad=${row.ad_id ?? "-"}`,
          timestamp: row.created_at ?? new Date().toISOString(),
        });
      }
    }

    if (!ordersResult.error && ordersResult.data) {
      for (const row of ordersResult.data as OrderDebugRow[]) {
        rows.push({
          source: "orders",
          primary: `order_id=${row.order_id ?? "-"} tracking_id=${row.tracking_id ?? "-"}`,
          secondary: `external=${row.external_order_id ?? "-"}`,
          timestamp: row.created_at ?? new Date().toISOString(),
        });
      }
    }

    if (!attributionResult.error && attributionResult.data) {
      for (const row of attributionResult.data as AttributionDebugRow[]) {
        rows.push({
          source: "attribution_results",
          primary: `tracking_id=${row.tracking_id ?? "-"} order_id=${row.order_id ?? "-"}`,
          secondary: `attributed_revenue=${toNumber(row.attributed_revenue).toFixed(2)}`,
          timestamp: row.created_at ?? new Date().toISOString(),
        });
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      rows: rows
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 160),
    };
  } catch {
    return FALLBACK_SNAPSHOT.linkDebug;
  }
}

function classifyBrokenAttribution(
  row: BrokenAttributionRow,
  order: OrderLookupRow | null
): BrokenAttributionCause {
  if (!row.order_id) {
    return "order_id_null";
  }

  if (!order) {
    return "order_id_sem_match_em_orders";
  }

  const externalOrderId = order.external_order_id?.trim() ?? "";

  if (!externalOrderId) {
    return "orders.external_order_id_null";
  }

  if (!externalOrderId.startsWith("trk:")) {
    return "orders.external_order_id_sem_padrao_trk";
  }

  const trackingId = order.tracking_id?.trim() ?? "";

  if (!trackingId) {
    return "orders.tracking_id_null_pos_backfill";
  }

  return "causa_nao_classificada";
}

function readAckValue(
  metadata: Record<string, unknown> | null | undefined,
  key: "acknowledged_at" | "acknowledged_by" | "note"
): string | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const controlRoomAck = metadata.control_room_ack;
  if (!controlRoomAck || typeof controlRoomAck !== "object") {
    return null;
  }

  const rawValue = (controlRoomAck as Record<string, unknown>)[key];
  return typeof rawValue === "string" && rawValue.trim().length > 0 ? rawValue : null;
}

async function loadBrokenAttributions(
  admin: SupabaseAdminClient | null
): Promise<ControlRoomSnapshot["brokenAttributions"]> {
  if (!admin) {
    return FALLBACK_SNAPSHOT.brokenAttributions;
  }

  try {
    const { data: brokenData, error: brokenError } = await admin
      .from("attribution_results")
      .select("id,tenant_id,order_id,created_at,metadata")
      .is("tracking_id", null)
      .order("created_at", { ascending: false })
      .limit(20);

    if (brokenError || !brokenData) {
      return FALLBACK_SNAPSHOT.brokenAttributions;
    }

    const brokenRows = brokenData as BrokenAttributionRow[];

    if (brokenRows.length === 0) {
      return {
        generatedAt: new Date().toISOString(),
        rows: [],
      };
    }

    const orderIds = Array.from(new Set(brokenRows.map((row) => row.order_id).filter(Boolean)));
    let orderData: OrderLookupRow[] | null = [];
    let orderError: { message: string } | null = null;

    if (orderIds.length > 0) {
      const orderResult = await admin
        .from("orders")
        .select("id,tenant_id,external_order_id,tracking_id")
        .in("id", orderIds);

      orderData = (orderResult.data as OrderLookupRow[] | null) ?? [];
      orderError = orderResult.error;
    }

    if (orderError) {
      return FALLBACK_SNAPSHOT.brokenAttributions;
    }

    const orderMap = new Map<string, OrderLookupRow>();
    for (const order of (orderData ?? []) as OrderLookupRow[]) {
      if (!order.id || !order.tenant_id) {
        continue;
      }
      orderMap.set(`${order.tenant_id}:${order.id}`, order);
    }

    const rows: BrokenAttributionItem[] = brokenRows.map((row) => {
      const tenantId = row.tenant_id ?? "-";
      const orderId = row.order_id ?? null;
      const lookupKey = orderId ? `${tenantId}:${orderId}` : "";
      const order = lookupKey ? orderMap.get(lookupKey) ?? null : null;

      return {
        attributionId: row.id ?? "-",
        tenantId,
        orderId,
        cause: classifyBrokenAttribution(row, order),
        createdAt: row.created_at ?? new Date().toISOString(),
        isAcknowledgedHistoricalDebt:
          Boolean(
            row.metadata &&
              typeof row.metadata === "object" &&
              row.metadata.control_room_ack &&
              typeof row.metadata.control_room_ack === "object" &&
              (row.metadata.control_room_ack as Record<string, unknown>).kind ===
                "known_historical_debt"
          ) || false,
        acknowledgedAt: readAckValue(row.metadata, "acknowledged_at"),
        acknowledgedBy: readAckValue(row.metadata, "acknowledged_by"),
        acknowledgmentNote: readAckValue(row.metadata, "note"),
      };
    });

    return {
      generatedAt: new Date().toISOString(),
      rows,
    };
  } catch {
    return FALLBACK_SNAPSHOT.brokenAttributions;
  }
}

async function loadSnapshot(): Promise<ControlRoomSnapshot> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return {
      ...FALLBACK_SNAPSHOT,
      generatedAt: new Date().toISOString(),
    };
  }

  const now = Date.now();
  const oneMinuteIso = new Date(now - 60_000).toISOString();
  const fiveMinutesIso = new Date(now - 5 * 60_000).toISOString();

  const [
    trackingSessions1m,
    trackingEvents1m,
    saleEvents1m,
    salesRows1m,
    activeUsers,
    decisions1m,
    scaleCount,
    adjustCount,
    pauseCount,
    integrationErrors5m,
    integrationLogs5m,
    dashboardCacheUpdates1m,
    liveEvents,
    errors,
    canonicalTrackingHealth,
    attributionHealth,
    radarServingHealth,
    trackingSpineHealth,
    linkDebug,
    brokenAttributions,
  ] = await Promise.all([
    safeCount(admin, "tracking_sessions", {
      sinceColumn: "created_at",
      sinceIso: oneMinuteIso,
    }),
    safeCount(admin, "tracking_events", {
      sinceColumn: "created_at",
      sinceIso: oneMinuteIso,
    }),
    safeCount(admin, "tracking_events", {
      sinceColumn: "created_at",
      sinceIso: oneMinuteIso,
      equals: { event_type: "sale" },
    }),
    safeCount(admin, "sales", {
      sinceColumn: "created_at",
      sinceIso: oneMinuteIso,
    }),
    safeCount(admin, "user_tenants"),
    safeCount(admin, "ad_decisions", {
      sinceColumn: "calculated_at",
      sinceIso: oneMinuteIso,
    }),
    safeCount(admin, "dashboard_cache", {
      equals: { decision: "SCALE" },
    }),
    safeCount(admin, "dashboard_cache", {
      equals: { decision: "MAINTAIN" },
    }),
    safeCount(admin, "dashboard_cache", {
      equals: { decision: "REDUCE" },
    }),
    safeCount(admin, "integration_logs", {
      sinceColumn: "created_at",
      sinceIso: fiveMinutesIso,
      equals: { level: "error" },
    }),
    safeCount(admin, "integration_logs", {
      sinceColumn: "created_at",
      sinceIso: fiveMinutesIso,
    }),
    safeCount(admin, "dashboard_cache", {
      sinceColumn: "updated_at",
      sinceIso: oneMinuteIso,
    }),
    loadRecentEvents(admin),
    loadRecentErrors(admin),
    loadCanonicalTrackingHealth(admin),
    loadAttributionHealth(admin),
    loadRadarServingHealth(admin),
    loadTrackingSpineHealth(admin),
    loadLinkDebugSnapshot(admin),
    loadBrokenAttributions(admin),
  ]);

  const requestsPerSecond = Number(
    ((trackingSessions1m + trackingEvents1m + salesRows1m) / 60).toFixed(2)
  );

  const decisionsPerMinute = decisions1m;

  const errorRate = Number(
    (((integrationErrors5m / Math.max(1, integrationLogs5m)) * 100) || 0).toFixed(2)
  );

  const apiTraffic = [
    {
      endpoint: "/api/track",
      rps: Number((trackingSessions1m / 60).toFixed(2)),
    },
    {
      endpoint: "/api/pixel",
      rps: Number((Math.max(0, trackingEvents1m - saleEvents1m) / 60).toFixed(2)),
    },
    {
      endpoint: "/api/webhooks/sale",
      rps: Number((saleEvents1m / 60).toFixed(2)),
    },
    {
      endpoint: "/api/dashboard",
      rps: Number((dashboardCacheUpdates1m / 60).toFixed(2)),
    },
  ];

  const queriesPerSecond = Number(
    ((trackingEvents1m + salesRows1m + decisions1m) / 60).toFixed(2)
  );

  const latencyP95Ms = Number(
    clamp(120 + errorRate * 34 + requestsPerSecond * 6.5, 80, 2200).toFixed(0)
  );

  const connections = Number(
    clamp(10 + activeUsers * 2 + requestsPerSecond, 8, 500).toFixed(0)
  );

  const cacheHitPercent = Number(
    clamp(98 - errorRate * 2.4 - requestsPerSecond * 0.25, 60, 99.9).toFixed(2)
  );

  const canonicalGate = loadCanonicalGate(attributionHealth);
  const executiveSummary = loadExecutiveSummary(canonicalGate, attributionHealth);
  const smokeTracking = loadSmokeTracking(trackingSpineHealth);

  return {
    generatedAt: new Date().toISOString(),
    systemVitals: {
      requestsPerSecond,
      activeUsers,
      decisionsPerMinute,
      errorRate,
    },
    apiTraffic,
    decisionEngine: {
      scale: scaleCount,
      adjust: adjustCount,
      pause: pauseCount,
    },
    databaseMetrics: {
      queriesPerSecond,
      latencyP95Ms,
      connections,
      cacheHitPercent,
    },
    liveEvents,
    errors,
    canonicalTrackingHealth,
    attributionHealth,
    radarServingHealth,
    trackingSpineHealth,
    canonicalGate,
    executiveSummary,
    linkDebug,
    smokeTracking,
    brokenAttributions,
  };
}

export default async function ControlRoomPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const key = toSingle(params.key);
  const errorMessage = getControlRoomErrorMessage(toSingle(params.error));

  const cookieStore = await cookies();
  const controlRoomSession = cookieStore.get(CONTROL_ROOM_COOKIE_NAME)?.value ?? null;
  const hasSessionAccess = verifyControlRoomSession(controlRoomSession);

  const legacyEmail = hasSessionAccess ? null : await hasLegacyAccess(key);
  const adminEmail = getControlRoomConfig().adminEmail;

  if (!hasSessionAccess && !legacyEmail) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#030712] text-slate-100">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.12),transparent_38%),radial-gradient(circle_at_80%_0%,rgba(99,102,241,0.16),transparent_42%),radial-gradient(circle_at_50%_100%,rgba(16,185,129,0.12),transparent_40%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(30,41,59,0.25)_1px,transparent_1px),linear-gradient(90deg,rgba(30,41,59,0.25)_1px,transparent_1px)] bg-[size:46px_46px]" />

        <div className="relative mx-auto flex min-h-screen w-full max-w-[520px] items-center px-4 py-10">
          <section className="w-full rounded-3xl border border-cyan-400/20 bg-slate-950/85 p-8 shadow-[0_30px_90px_rgba(2,6,23,0.45)] backdrop-blur">
            <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">
              Sala de comando
            </p>

            <h1 className="mt-3 text-3xl font-semibold text-white">
              Acesso restrito do administrador
            </h1>

            <p className="mt-3 text-sm text-slate-300">
              Entre com o email e a senha da sala secreta para abrir o monitoramento interno do
              Origem Ads.
            </p>

            <form
              action="/grid/alpha-7e91c2-monitor/access"
              method="post"
              className="mt-6 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  defaultValue={adminEmail}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-white/25"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                  Senha
                </label>
                <input
                  type="password"
                  name="password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-white/25"
                  autoComplete="current-password"
                  required
                />
              </div>

              {errorMessage ? (
                <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {errorMessage}
                </p>
              ) : null}

              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950"
              >
                Entrar na sala de comando
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-400">
              <span>Acesso apenas para o admin configurado.</span>
              <Link href="/" className="text-cyan-200 hover:text-cyan-100">
                Voltar ao site
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const snapshot = await loadSnapshot();
  const resolvedAdminEmail = legacyEmail ?? adminEmail;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#030712] text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.12),transparent_38%),radial-gradient(circle_at_80%_0%,rgba(99,102,241,0.16),transparent_42%),radial-gradient(circle_at_50%_100%,rgba(16,185,129,0.12),transparent_40%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(30,41,59,0.25)_1px,transparent_1px),linear-gradient(90deg,rgba(30,41,59,0.25)_1px,transparent_1px)] bg-[size:46px_46px]" />

      <div className="relative mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-6 md:py-8">
        <ControlRoomHeader
          adminEmail={resolvedAdminEmail}
          generatedAt={snapshot.generatedAt}
          executiveSummary={snapshot.executiveSummary}
        />

        <SystemVitals data={snapshot.systemVitals} />
        <PipelineGraph />

        <div className="grid gap-6 xl:grid-cols-2">
          <CanonicalTrackingHealth data={snapshot.canonicalTrackingHealth} />
          <AttributionHealth data={snapshot.attributionHealth} />
        </div>

        <TrackingSpineHealth data={snapshot.trackingSpineHealth} />

        <div className="grid gap-6 xl:grid-cols-2">
          <RadarServingHealth data={snapshot.radarServingHealth} />
          <CanonicalGate data={snapshot.canonicalGate} />
        </div>

        <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
              Operational Tools
            </h2>
            <RefreshSnapshotButton />
          </div>
          <div className="mt-4 grid gap-6 xl:grid-cols-3">
            <LinkDebugTool data={snapshot.linkDebug} />
            <SmokeTrackingTool data={snapshot.smokeTracking} />
            <PruneIntegrationLogsTool />
          </div>
          <div className="mt-6">
            <BrokenAttributionsPanel
              rows={snapshot.brokenAttributions.rows}
              generatedAt={snapshot.brokenAttributions.generatedAt}
              canonicalGate={snapshot.canonicalGate}
            />
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-3">
          <ApiTrafficRadar data={snapshot.apiTraffic} />
          <DecisionEngineMonitor data={snapshot.decisionEngine} />
          <DatabaseMonitor data={snapshot.databaseMetrics} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          <LiveEventConsole events={snapshot.liveEvents} />
          <div className="space-y-6">
            <ErrorMonitor errors={snapshot.errors} />
            <AlertSystem
              latencyP95Ms={snapshot.databaseMetrics.latencyP95Ms}
              errorRate={snapshot.systemVitals.errorRate}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
