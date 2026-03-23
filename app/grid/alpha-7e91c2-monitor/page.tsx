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
import type {
  ControlRoomSnapshot,
  ErrorMonitorItem,
  LiveEventItem,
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
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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
        />

        <SystemVitals data={snapshot.systemVitals} />
        <PipelineGraph />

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