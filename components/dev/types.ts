export type SystemVitalsData = {
  requestsPerSecond: number;
  activeUsers: number;
  decisionsPerMinute: number;
  errorRate: number;
};

export type ApiTrafficData = {
  endpoint: string;
  rps: number;
};

export type DecisionEngineData = {
  scale: number;
  adjust: number;
  pause: number;
};

export type DatabaseMetricsData = {
  queriesPerSecond: number;
  latencyP95Ms: number;
  connections: number;
  cacheHitPercent: number;
};

export type LiveEventItem = {
  id: string;
  type: "tracking_event" | "pixel_event" | "sale_webhook" | "decision_engine";
  message: string;
  timestamp: string;
  level: "info" | "warn" | "error";
};

export type ErrorMonitorItem = {
  id: string;
  route: string;
  status: string;
  detail: string;
  timestamp: string;
};

export type HealthStatus = "ok" | "warning" | "critical";

export type CanonicalTrackingHealthData = {
  totalLinks: number;
  operationalActiveLinks: number;
  inactiveLinks: number;
  archivedLinks: number;
  status: HealthStatus;
};

export type AttributionHealthData = {
  attributionTotal: number;
  withTrackingId: number;
  withoutTrackingId: number;
  brokenAttributionCount: number;
  brokenActive: number;
  brokenAcknowledgedHistoricalDebt: number;
  status: HealthStatus;
};

export type RadarServingHealthData = {
  radarRows: number;
  dashboardRows: number;
  rowsWithDecision: number;
  status: HealthStatus;
};

export type TrackingSpineHealthData = {
  trackingSessions24h: number;
  clickEvents24h: number;
  orders24h: number;
  attribution24h: number;
  status: HealthStatus;
};

export type CanonicalGateData = {
  canonicalCount: number;
  fallbackCount: number;
  missingCount: number;
  historicalDebtCount: number;
  status: "pass" | "warning" | "critical";
};

export type HeaderExecutiveStatus = "PASS" | "WARNING" | "CRITICAL";

export type ControlRoomExecutiveSummary = {
  status: HeaderExecutiveStatus;
  fallback: number;
  broken: number;
  brokenActive: number;
  brokenAcknowledgedHistoricalDebt: number;
  missing: number;
};

export type LinkDebugRow = {
  source: "tracking_links" | "tracking_sessions" | "click_events" | "orders" | "attribution_results";
  primary: string;
  secondary: string;
  timestamp: string;
};

export type LinkDebugSnapshot = {
  generatedAt: string;
  rows: LinkDebugRow[];
};

export type SmokeTrackingState = {
  status: "PASS" | "WARNING" | "CRITICAL";
  trackingSessions24h: number;
  clickEvents24h: number;
  orders24h: number;
  attribution24h: number;
  checkedAt: string;
};

export type SmokeTrackingRunCheck = {
  name: string;
  ok: boolean;
  details?: Record<string, unknown> | null;
};

export type SmokeTrackingRunResult = {
  status: "PASS" | "CRITICAL";
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  appUrl: string;
  message: string;
  checks: SmokeTrackingRunCheck[];
};

export type BrokenAttributionCause =
  | "order_id_null"
  | "order_id_sem_match_em_orders"
  | "orders.external_order_id_null"
  | "orders.external_order_id_sem_padrao_trk"
  | "orders.tracking_id_null_pos_backfill"
  | "causa_nao_classificada";

export type BrokenAttributionItem = {
  attributionId: string;
  tenantId: string;
  orderId: string | null;
  cause: BrokenAttributionCause;
  createdAt: string;
  isAcknowledgedHistoricalDebt: boolean;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  acknowledgmentNote: string | null;
};

export type BrokenAttributionsSnapshot = {
  generatedAt: string;
  rows: BrokenAttributionItem[];
};

export type IntegrationLogsPruneBreakdown = {
  info: number;
  warn: number;
  error: number;
  other: number;
};

export type IntegrationLogsPrunePreview = {
  olderThanDays: number;
  candidateCount: number;
  oldestCandidateAt: string | null;
  newestCandidateAt: string | null;
  breakdown: IntegrationLogsPruneBreakdown;
};

export type IntegrationLogsPruneResult = {
  olderThanDays: number;
  deletedCount: number;
  oldestDeletedAt: string | null;
  newestDeletedAt: string | null;
};

export type ControlRoomSnapshot = {
  generatedAt: string;
  systemVitals: SystemVitalsData;
  apiTraffic: ApiTrafficData[];
  decisionEngine: DecisionEngineData;
  databaseMetrics: DatabaseMetricsData;
  liveEvents: LiveEventItem[];
  errors: ErrorMonitorItem[];
  canonicalTrackingHealth: CanonicalTrackingHealthData;
  attributionHealth: AttributionHealthData;
  radarServingHealth: RadarServingHealthData;
  trackingSpineHealth: TrackingSpineHealthData;
  canonicalGate: CanonicalGateData;
  executiveSummary: ControlRoomExecutiveSummary;
  linkDebug: LinkDebugSnapshot;
  smokeTracking: SmokeTrackingState;
  brokenAttributions: BrokenAttributionsSnapshot;
};
