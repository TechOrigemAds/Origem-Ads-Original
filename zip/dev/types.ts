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

export type ControlRoomSnapshot = {
  generatedAt: string;
  systemVitals: SystemVitalsData;
  apiTraffic: ApiTrafficData[];
  decisionEngine: DecisionEngineData;
  databaseMetrics: DatabaseMetricsData;
  liveEvents: LiveEventItem[];
  errors: ErrorMonitorItem[];
};
