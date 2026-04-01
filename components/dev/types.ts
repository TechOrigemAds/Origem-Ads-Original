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
  status: "pass" | "warning" | "critical";
};

export type HeaderExecutiveStatus = "PASS" | "WARNING" | "CRITICAL";

export type ControlRoomExecutiveSummary = {
  status: HeaderExecutiveStatus;
  fallback: number;
  broken: number;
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
};
