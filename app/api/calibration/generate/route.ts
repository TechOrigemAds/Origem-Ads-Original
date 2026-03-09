import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";

type Channel = "meta_ads" | "google_ads";

type GenerateCalibrationPayload = {
  tenant_id?: unknown;
  channel?: unknown;
  holdout_pct?: unknown;
};

type ChannelAccountRow = {
  id: string;
  status?: string | null;
  active?: boolean | null;
  platform?: string | null;
  provider?: string | null;
};

type SpendRow = {
  date: string;
  spend: number | string | null;
};

type ConversionRow = {
  id: string;
  identity_id: string | null;
  click_id: string | null;
  occurred_at: string;
  event_type: string;
};

type IdentityRow = {
  id: string;
  click_id: string | null;
  composite_confidence: number | string | null;
};

type ClickRow = {
  click_id: string;
  utm_source: string | null;
  utm_medium: string | null;
};

type CalibrationRow = {
  id: string;
  tenant_id: string;
  period_start: string;
  period_end: string;
  channel: Channel;
  holdout_pct: number;
  test_spend: number | null;
  control_spend: number | null;
  test_conversions: number | null;
  control_conversions: number | null;
  estimated_lift: number | null;
  statistical_significance: boolean | null;
  p_value: number | null;
  created_at: string;
};

type DateWindow = {
  start: Date;
  end: Date;
};

type HoldoutSplit = {
  test: DateWindow;
  control: DateWindow;
};

const CONVERSION_EVENT_TYPES = ["purchase_confirmed", "quote_approved"] as const;
const MIN_CONVERSIONS = 50;
const DEFAULT_HOLDOUT = 0.1;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const LANCZOS_COEFFS = [
  676.5203681218851,
  -1259.1392167224028,
  771.3234287776531,
  -176.6150291621406,
  12.507343278686905,
  -0.13857109526572012,
  0.000009984369578019572,
  0.00000015056327351493116,
];

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function asFiniteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function normalizeUtcDate(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toIsoStart(date: Date): string {
  return `${toDateOnly(date)}T00:00:00.000Z`;
}

function toIsoEndExclusive(date: Date): string {
  return `${toDateOnly(addUtcDays(date, 1))}T00:00:00.000Z`;
}

function daysBetweenInclusive(start: Date, end: Date): number {
  return Math.floor((normalizeUtcDate(end).getTime() - normalizeUtcDate(start).getTime()) / MS_PER_DAY) + 1;
}

function splitTemporalWindow(window: DateWindow, holdoutPct: number): HoldoutSplit {
  const totalDays = daysBetweenInclusive(window.start, window.end);

  let controlDays = Math.max(1, Math.round(totalDays * holdoutPct));
  if (controlDays >= totalDays) {
    controlDays = totalDays - 1;
  }

  const controlStart = normalizeUtcDate(window.start);
  const controlEnd = addUtcDays(controlStart, controlDays - 1);
  const testStart = addUtcDays(controlEnd, 1);
  const testEnd = normalizeUtcDate(window.end);

  return {
    control: { start: controlStart, end: controlEnd },
    test: { start: testStart, end: testEnd },
  };
}

function buildDateKeys(window: DateWindow): string[] {
  const keys: string[] = [];
  const totalDays = daysBetweenInclusive(window.start, window.end);

  for (let day = 0; day < totalDays; day += 1) {
    keys.push(toDateOnly(addUtcDays(window.start, day)));
  }

  return keys;
}

function sumWindowByDate(valuesByDate: Map<string, number>, window: DateWindow): number {
  return buildDateKeys(window).reduce((acc, dayKey) => acc + (valuesByDate.get(dayKey) ?? 0), 0);
}

function buildDailyRates(params: {
  spendByDate: Map<string, number>;
  conversionsByDate: Map<string, number>;
  window: DateWindow;
}): number[] {
  const { spendByDate, conversionsByDate, window } = params;

  return buildDateKeys(window).map((dayKey) => {
    const spend = spendByDate.get(dayKey) ?? 0;
    const conversions = conversionsByDate.get(dayKey) ?? 0;
    return spend > 0 ? conversions / spend : 0;
  });
}

function chunkArray<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

function roundNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function eventUtcDay(isoTimestamp: string): string {
  return toDateOnly(normalizeUtcDate(new Date(isoTimestamp)));
}

function tokenizeUtm(value: string | null | undefined): string[] {
  return normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

function isMetaToken(token: string): boolean {
  return (
    token === "meta" ||
    token === "facebook" ||
    token === "fb" ||
    token === "instagram" ||
    token === "ig" ||
    token.startsWith("meta") ||
    token.startsWith("facebook")
  );
}

function isGoogleToken(token: string): boolean {
  return (
    token === "google" ||
    token === "adwords" ||
    token === "gads" ||
    token.startsWith("google") ||
    token.startsWith("adword")
  );
}

function channelMatches(params: {
  channel: Channel;
  utmSource: string | null;
  utmMedium: string | null;
}): boolean {
  const { channel, utmSource, utmMedium } = params;
  const tokens = [...tokenizeUtm(utmSource), ...tokenizeUtm(utmMedium)];

  if (tokens.length === 0) {
    return false;
  }

  if (channel === "meta_ads") {
    return tokens.some(isMetaToken);
  }

  return tokens.some(isGoogleToken);
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((acc, value) => acc + value, 0) / values.length;
}

function sampleVariance(values: number[], meanValue: number): number {
  if (values.length < 2) {
    return 0;
  }

  const sumSquares = values.reduce((acc, value) => {
    const delta = value - meanValue;
    return acc + delta * delta;
  }, 0);

  return sumSquares / (values.length - 1);
}

function logGamma(z: number): number {
  if (z < 0.5) {
    return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  }

  const zMinusOne = z - 1;
  let x = 0.9999999999998099;

  for (let index = 0; index < LANCZOS_COEFFS.length; index += 1) {
    x += LANCZOS_COEFFS[index] / (zMinusOne + index + 1);
  }

  const t = zMinusOne + LANCZOS_COEFFS.length - 0.5;
  return 0.9189385332046727 + (zMinusOne + 0.5) * Math.log(t) - t + Math.log(x);
}

function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIterations = 200;
  const epsilon = 3e-14;
  const fpMin = 1e-300;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;

  if (Math.abs(d) < fpMin) {
    d = fpMin;
  }

  d = 1 / d;
  let h = d;

  for (let m = 1; m <= maxIterations; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) {
      d = fpMin;
    }

    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) {
      c = fpMin;
    }

    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) {
      d = fpMin;
    }

    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) {
      c = fpMin;
    }

    d = 1 / d;
    const delta = d * c;
    h *= delta;

    if (Math.abs(delta - 1) <= epsilon) {
      break;
    }
  }

  return h;
}

function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) {
    return 0;
  }

  if (x >= 1) {
    return 1;
  }

  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );

  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(a, b, x)) / a;
  }

  return 1 - (bt * betaContinuedFraction(b, a, 1 - x)) / b;
}

function studentTCdf(t: number, degreesOfFreedom: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(degreesOfFreedom) || degreesOfFreedom <= 0) {
    return Number.NaN;
  }

  if (t === 0) {
    return 0.5;
  }

  const x = degreesOfFreedom / (degreesOfFreedom + t * t);
  const ib = regularizedIncompleteBeta(x, degreesOfFreedom / 2, 0.5);

  if (t > 0) {
    return 1 - 0.5 * ib;
  }

  return 0.5 * ib;
}

function welchTTest(sampleA: number[], sampleB: number[]): { pValue: number; tStatistic: number; dof: number } | null {
  if (sampleA.length < 2 || sampleB.length < 2) {
    return null;
  }

  const meanA = average(sampleA);
  const meanB = average(sampleB);
  const varianceA = sampleVariance(sampleA, meanA);
  const varianceB = sampleVariance(sampleB, meanB);

  const numerator = meanA - meanB;
  const varianceTermA = varianceA / sampleA.length;
  const varianceTermB = varianceB / sampleB.length;
  const denominator = Math.sqrt(varianceTermA + varianceTermB);

  if (denominator === 0) {
    const identical = meanA === meanB;
    return {
      pValue: identical ? 1 : 0,
      tStatistic: identical ? 0 : Number.POSITIVE_INFINITY,
      dof: Number.POSITIVE_INFINITY,
    };
  }

  const tStatistic = numerator / denominator;

  const dofNumerator = (varianceTermA + varianceTermB) ** 2;
  const dofDenominator =
    (varianceTermA ** 2) / (sampleA.length - 1) +
    (varianceTermB ** 2) / (sampleB.length - 1);

  if (dofDenominator <= 0) {
    return null;
  }

  const dof = dofNumerator / dofDenominator;
  const cdf = studentTCdf(Math.abs(tStatistic), dof);

  if (!Number.isFinite(cdf)) {
    return null;
  }

  const pValue = Math.max(0, Math.min(1, 2 * (1 - cdf)));

  return { pValue, tStatistic, dof };
}

type ChannelPlatformConfig = {
  accountPlatformAliases: string[];
  accountProviderAliases: string[];
  spendPlatformAliases: string[];
};

function getChannelPlatformConfig(channel: Channel): ChannelPlatformConfig {
  if (channel === "meta_ads") {
    return {
      accountPlatformAliases: ["meta_ads", "meta"],
      accountProviderAliases: ["meta_ads", "meta"],
      spendPlatformAliases: ["meta_ads", "meta"],
    };
  }

  return {
    accountPlatformAliases: ["google_ads", "google"],
    accountProviderAliases: ["google_ads", "google"],
    spendPlatformAliases: ["google_ads", "google"],
  };
}

async function loadChannelAccounts(params: {
  supabase: SupabaseClient;
  tenantId: string;
  platformAliases: string[];
  providerAliases: string[];
}): Promise<ChannelAccountRow[]> {
  const { supabase, tenantId, platformAliases, providerAliases } = params;

  const attempts: Array<{ select: string; filterMode: "both" | "platform" | "provider" | "none" }> = [
    { select: "id,status,active,platform,provider", filterMode: "both" },
    { select: "id,status,active,platform", filterMode: "platform" },
    { select: "id,status,active,provider", filterMode: "provider" },
    { select: "id,status,active", filterMode: "none" },
  ];

  let lastError: Error | null = null;

  for (const attempt of attempts) {
    let query = supabase.from("ad_accounts").select(attempt.select).eq("tenant_id", tenantId).limit(200);

    if (attempt.filterMode === "both") {
      const orFilters = [
        ...platformAliases.map((alias) => `platform.eq.${alias}`),
        ...providerAliases.map((alias) => `provider.eq.${alias}`),
      ].join(",");
      query = query.or(orFilters);
    } else if (attempt.filterMode === "platform") {
      query = query.in("platform", platformAliases);
    } else if (attempt.filterMode === "provider") {
      query = query.in("provider", providerAliases);
    }

    const { data, error } = await query;

    if (!error) {
      return (data ?? []) as unknown as ChannelAccountRow[];
    }

    if (error.code !== "42703" && error.code !== "42P01") {
      throw new Error(error.message);
    }

    lastError = new Error(error.message);
  }

  if (lastError) {
    throw lastError;
  }

  return [];
}

function isUsableAccount(account: ChannelAccountRow): boolean {
  const status = normalize(account.status);
  const accountActive = account.active ?? true;

  if (!accountActive) {
    return false;
  }

  return status !== "error" && status !== "expired";
}

async function parsePayload(request: NextRequest): Promise<GenerateCalibrationPayload | null> {
  const rawBody = await request.text();

  if (rawBody.trim().length === 0) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawBody) as unknown;
    return asObject(parsed) as GenerateCalibrationPayload | null;
  } catch {
    return null;
  }
}

async function fetchIdentityRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  identityIds: string[];
}): Promise<IdentityRow[]> {
  const { supabase, tenantId, identityIds } = params;

  if (identityIds.length === 0) {
    return [];
  }

  const rows: IdentityRow[] = [];

  for (const chunk of chunkArray(identityIds, 200)) {
    const { data, error } = await supabase
      .from("identity_map")
      .select("id,click_id,composite_confidence")
      .eq("tenant_id", tenantId)
      .in("id", chunk);

    if (error) {
      throw new Error(error.message);
    }

    rows.push(...((data ?? []) as unknown as IdentityRow[]));
  }

  return rows;
}

async function fetchClickRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  clickIds: string[];
}): Promise<ClickRow[]> {
  const { supabase, tenantId, clickIds } = params;

  if (clickIds.length === 0) {
    return [];
  }

  const rows: ClickRow[] = [];

  for (const chunk of chunkArray(clickIds, 200)) {
    const { data, error } = await supabase
      .from("click_events")
      .select("click_id,utm_source,utm_medium")
      .eq("tenant_id", tenantId)
      .in("click_id", chunk);

    if (error) {
      throw new Error(error.message);
    }

    rows.push(...((data ?? []) as unknown as ClickRow[]));
  }

  return rows;
}

function incrementMapCount(target: Map<string, number>, key: string, delta: number): void {
  target.set(key, (target.get(key) ?? 0) + delta);
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const payload = await parsePayload(request);

  if (!payload) {
    return NextResponse.json({ error: "Body JSON invalido." }, { status: 400 });
  }

  const { supabase, tenantId } = auth.context;

  const bodyTenantId = asString(payload.tenant_id);
  if (bodyTenantId && bodyTenantId !== tenantId) {
    return NextResponse.json(
      { error: "tenant_id deve ser resolvido pela sessao autenticada." },
      { status: 403 }
    );
  }

  const parsedChannel = asString(payload.channel) ?? "meta_ads";
  if (parsedChannel !== "meta_ads" && parsedChannel !== "google_ads") {
    return NextResponse.json(
      { error: "channel deve ser 'meta_ads' ou 'google_ads'." },
      { status: 400 }
    );
  }

  const holdoutPct = asFiniteNumber(payload.holdout_pct) ?? DEFAULT_HOLDOUT;
  if (holdoutPct <= 0 || holdoutPct >= 0.5) {
    return NextResponse.json(
      { error: "holdout_pct deve estar entre 0 e 0.5 (exclusive)." },
      { status: 400 }
    );
  }

  const channel = parsedChannel as Channel;
  const platformConfig = getChannelPlatformConfig(channel);

  const nowUtc = normalizeUtcDate(new Date());
  const periodEnd = addUtcDays(nowUtc, -1);
  const periodStart = addUtcDays(periodEnd, -29);
  const baselineEnd = addUtcDays(periodStart, -1);
  const baselineStart = addUtcDays(baselineEnd, -6);

  const mainWindow: DateWindow = { start: periodStart, end: periodEnd };
  const baselineWindow: DateWindow = { start: baselineStart, end: baselineEnd };
  const split = splitTemporalWindow(mainWindow, holdoutPct);
  const baselineSplit = splitTemporalWindow(baselineWindow, holdoutPct);

  const periodStartStr = toDateOnly(periodStart);
  const periodEndStr = toDateOnly(periodEnd);

  const { data: existingRow, error: existingError } = await supabase
    .from("attribution_calibration")
    .select(
      "id,tenant_id,period_start,period_end,channel,holdout_pct,test_spend,control_spend,test_conversions,control_conversions,estimated_lift,statistical_significance,p_value,created_at"
    )
    .eq("tenant_id", tenantId)
    .eq("channel", channel)
    .eq("period_start", periodStartStr)
    .eq("period_end", periodEndStr)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json({ error: existingError.message }, { status: 500 });
  }

  if (existingRow) {
    const existing = existingRow as CalibrationRow;
    const liftPct = roundNumber((existing.estimated_lift ?? 0) * 100, 2);

    return NextResponse.json({
      ok: true,
      idempotent: true,
      report: `Lift real: ${liftPct}%`,
      calibration: existing,
    });
  }

  let channelAccounts: ChannelAccountRow[];

  try {
    channelAccounts = await loadChannelAccounts({
      supabase,
      tenantId,
      platformAliases: platformConfig.accountPlatformAliases,
      providerAliases: platformConfig.accountProviderAliases,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao validar ad_accounts." },
      { status: 500 }
    );
  }

  const usableAccounts = channelAccounts.filter(isUsableAccount);

  if (usableAccounts.length === 0) {
    return NextResponse.json(
      {
        error: "Nenhuma conta de ads ativa/conectada para o canal informado.",
        channel,
      },
      { status: 412 }
    );
  }

  const spendRangeStart = toDateOnly(baselineStart);
  const spendRangeEnd = toDateOnly(periodEnd);

  const { data: spendRowsRaw, error: spendError } = await supabase
    .from("ad_metrics_daily")
    .select("date,spend")
    .eq("tenant_id", tenantId)
    .in("platform", platformConfig.spendPlatformAliases)
    .gte("date", spendRangeStart)
    .lte("date", spendRangeEnd);

  if (spendError) {
    return NextResponse.json({ error: spendError.message }, { status: 500 });
  }

  const spendByDate = new Map<string, number>();

  for (const row of (spendRowsRaw ?? []) as SpendRow[]) {
    const dateKey = asString(row.date);
    if (!dateKey) {
      continue;
    }

    const spendValue = asFiniteNumber(row.spend) ?? 0;
    incrementMapCount(spendByDate, dateKey, Math.max(0, spendValue));
  }

  const conversionStartIso = toIsoStart(baselineStart);
  const conversionEndExclusiveIso = toIsoEndExclusive(periodEnd);

  const { data: conversionsRaw, error: conversionsError } = await supabase
    .from("conversation_events")
    .select("id,identity_id,click_id,occurred_at,event_type")
    .eq("tenant_id", tenantId)
    .in("event_type", [...CONVERSION_EVENT_TYPES])
    .gte("occurred_at", conversionStartIso)
    .lt("occurred_at", conversionEndExclusiveIso);

  if (conversionsError) {
    return NextResponse.json({ error: conversionsError.message }, { status: 500 });
  }

  const conversionRows = (conversionsRaw ?? []) as unknown as ConversionRow[];
  const identityIds = Array.from(
    new Set(
      conversionRows
        .map((row) => asString(row.identity_id))
        .filter((value): value is string => value !== null)
    )
  );

  let identityRows: IdentityRow[];

  try {
    identityRows = await fetchIdentityRows({ supabase, tenantId, identityIds });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao carregar identity_map." },
      { status: 500 }
    );
  }

  const identityById = new Map<string, IdentityRow>();
  for (const row of identityRows) {
    identityById.set(row.id, row);
  }

  const clickIdSet = new Set<string>();

  for (const row of conversionRows) {
    const identityId = asString(row.identity_id);
    const identity = identityId ? identityById.get(identityId) : null;

    const fallbackClickId = identity ? asString(identity.click_id) : null;
    const directClickId = asString(row.click_id);
    const clickId = directClickId ?? fallbackClickId;

    if (clickId) {
      clickIdSet.add(clickId);
    }
  }

  let clickRows: ClickRow[];

  try {
    clickRows = await fetchClickRows({ supabase, tenantId, clickIds: Array.from(clickIdSet) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao carregar click_events." },
      { status: 500 }
    );
  }

  const clickById = new Map<string, ClickRow>();
  for (const row of clickRows) {
    clickById.set(row.click_id, row);
  }

  const conversionsByDate = new Map<string, number>();

  for (const row of conversionRows) {
    const identityId = asString(row.identity_id);
    if (!identityId) {
      continue;
    }

    const identity = identityById.get(identityId);
    if (!identity) {
      continue;
    }

    const confidence = asFiniteNumber(identity.composite_confidence) ?? 0;
    if (confidence < 0.8) {
      continue;
    }

    const clickId = asString(row.click_id) ?? asString(identity.click_id);
    if (!clickId) {
      continue;
    }

    const click = clickById.get(clickId);
    if (!click) {
      continue;
    }

    if (
      !channelMatches({
        channel,
        utmSource: click.utm_source,
        utmMedium: click.utm_medium,
      })
    ) {
      continue;
    }

    const dayKey = eventUtcDay(row.occurred_at);
    incrementMapCount(conversionsByDate, dayKey, 1);
  }

  const periodConversionsTotal = sumWindowByDate(conversionsByDate, mainWindow);

  if (periodConversionsTotal < MIN_CONVERSIONS) {
    return NextResponse.json(
      {
        error: "insufficient_conversions",
        details: {
          required: MIN_CONVERSIONS,
          found: periodConversionsTotal,
          channel,
          period_start: periodStartStr,
          period_end: periodEndStr,
        },
      },
      { status: 422 }
    );
  }

  const testSpend = sumWindowByDate(spendByDate, split.test);
  const controlSpend = sumWindowByDate(spendByDate, split.control);
  const testConversions = sumWindowByDate(conversionsByDate, split.test);
  const controlConversions = sumWindowByDate(conversionsByDate, split.control);

  if (testSpend <= 0 || controlSpend <= 0) {
    return NextResponse.json(
      {
        error: "insufficient_spend_signal",
        details: {
          test_spend: testSpend,
          control_spend: controlSpend,
          channel,
        },
      },
      { status: 422 }
    );
  }

  if (controlConversions <= 0) {
    return NextResponse.json(
      {
        error: "insufficient_control_conversions",
        details: {
          control_conversions: controlConversions,
          control_spend: controlSpend,
          holdout_pct: holdoutPct,
        },
      },
      { status: 422 }
    );
  }

  const testRate = testConversions / testSpend;
  const controlRate = controlConversions / controlSpend;

  const estimatedLiftRaw = (testRate - controlRate) / controlRate;
  if (!Number.isFinite(estimatedLiftRaw)) {
    return NextResponse.json(
      {
        error: "lift_not_finite",
        details: {
          test_rate: testRate,
          control_rate: controlRate,
        },
      },
      { status: 422 }
    );
  }

  const testDailyRates = buildDailyRates({
    spendByDate,
    conversionsByDate,
    window: split.test,
  });

  const controlDailyRates = buildDailyRates({
    spendByDate,
    conversionsByDate,
    window: split.control,
  });

  const tTest = welchTTest(testDailyRates, controlDailyRates);
  const pValue = roundNumber(tTest?.pValue ?? 1, 8);
  const statisticalSignificance = pValue < 0.05;

  const baselineTestSpend = sumWindowByDate(spendByDate, baselineSplit.test);
  const baselineControlSpend = sumWindowByDate(spendByDate, baselineSplit.control);
  const baselineTestConversions = sumWindowByDate(conversionsByDate, baselineSplit.test);
  const baselineControlConversions = sumWindowByDate(conversionsByDate, baselineSplit.control);

  const rowToInsert = {
    tenant_id: tenantId,
    period_start: periodStartStr,
    period_end: periodEndStr,
    channel,
    holdout_pct: roundNumber(holdoutPct, 2),
    test_spend: roundNumber(testSpend, 2),
    control_spend: roundNumber(controlSpend, 2),
    test_conversions: roundNumber(testConversions, 4),
    control_conversions: roundNumber(controlConversions, 4),
    estimated_lift: roundNumber(estimatedLiftRaw, 4),
    statistical_significance: statisticalSignificance,
    p_value: pValue,
  };

  const { data: insertedRaw, error: insertError } = await supabase
    .from("attribution_calibration")
    .insert(rowToInsert)
    .select(
      "id,tenant_id,period_start,period_end,channel,holdout_pct,test_spend,control_spend,test_conversions,control_conversions,estimated_lift,statistical_significance,p_value,created_at"
    )
    .single();

  if (insertError?.code === "23505") {
    const { data: dedupedRow, error: dedupeError } = await supabase
      .from("attribution_calibration")
      .select(
        "id,tenant_id,period_start,period_end,channel,holdout_pct,test_spend,control_spend,test_conversions,control_conversions,estimated_lift,statistical_significance,p_value,created_at"
      )
      .eq("tenant_id", tenantId)
      .eq("channel", channel)
      .eq("period_start", periodStartStr)
      .eq("period_end", periodEndStr)
      .maybeSingle();

    if (dedupeError) {
      return NextResponse.json({ error: dedupeError.message }, { status: 500 });
    }

    const deduped = dedupedRow as CalibrationRow;
    const liftPct = roundNumber((deduped.estimated_lift ?? 0) * 100, 2);

    return NextResponse.json({
      ok: true,
      idempotent: true,
      report: `Lift real: ${liftPct}%`,
      calibration: deduped,
    });
  }

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  const inserted = insertedRaw as CalibrationRow;
  const liftPct = roundNumber((inserted.estimated_lift ?? 0) * 100, 2);

  return NextResponse.json({
    ok: true,
    idempotent: false,
    report: `Lift real: ${liftPct}%`,
    calibration: inserted,
    period: {
      start: periodStartStr,
      end: periodEndStr,
      split: {
        test_start: toDateOnly(split.test.start),
        test_end: toDateOnly(split.test.end),
        control_start: toDateOnly(split.control.start),
        control_end: toDateOnly(split.control.end),
      },
    },
    baseline_7d: {
      start: toDateOnly(baselineStart),
      end: toDateOnly(baselineEnd),
      test_spend: roundNumber(baselineTestSpend, 2),
      control_spend: roundNumber(baselineControlSpend, 2),
      test_conversions: roundNumber(baselineTestConversions, 4),
      control_conversions: roundNumber(baselineControlConversions, 4),
    },
    stats: {
      method: "welch_t_test",
      p_value: pValue,
      statistical_significance: statisticalSignificance,
      t_statistic: tTest ? roundNumber(tTest.tStatistic, 8) : null,
      degrees_of_freedom: tTest ? roundNumber(tTest.dof, 8) : null,
    },
    filters: {
      channel,
      conversion_event_types: [...CONVERSION_EVENT_TYPES],
      min_composite_confidence: 0.8,
      minimum_conversions_required: MIN_CONVERSIONS,
    },
  });
}
