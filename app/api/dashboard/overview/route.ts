import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { buildDashboardOverview } from "@/lib/dashboard/overview";
import { fetchServingRadarRows } from "@/lib/radar-serving";

export const runtime = "nodejs";

type CollectionState = "collecting_now" | "historical_no_active_link" | "unknown";

function collectionPriority(state: CollectionState): number {
  if (state === "collecting_now") {
    return 0;
  }

  if (state === "historical_no_active_link") {
    return 1;
  }

  return 2;
}

function enrichInsightReason(params: {
  reason: string;
  collectionState: CollectionState;
}): string {
  if (params.collectionState !== "historical_no_active_link") {
    return params.reason;
  }

  return `Histórico (sem origem ativa agora): ${params.reason}`;
}

type TrackingLinkCandidate = {
  id: string;
  name: string | null;
  ad_id: string | null;
  campaign_id: string | null;
};

function readText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function uniqueTrackingLinkBy(
  rows: TrackingLinkCandidate[],
  key: "ad_id" | "campaign_id"
) {
  const map = new Map<string, TrackingLinkCandidate | null>();

  for (const row of rows) {
    const value = readText(row[key]);
    if (!value) {
      continue;
    }

    const current = map.get(value);
    if (!current) {
      map.set(value, row);
      continue;
    }

    if (current.id !== row.id) {
      map.set(value, null);
    }
  }

  return map;
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const radar = await fetchServingRadarRows({
    supabase,
    tenantId,
    limit: 100,
  });

  if (radar.error) {
    return NextResponse.json({ error: radar.error }, { status: 500 });
  }

  const orderedRows = radar.rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const priorityDiff =
        collectionPriority(a.row.collectionState) -
        collectionPriority(b.row.collectionState);

      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return a.index - b.index;
    })
    .map((entry) => entry.row);

  const collectingRows = orderedRows.filter(
    (row) => row.collectionState === "collecting_now"
  );
  const historicalRows = orderedRows.filter(
    (row) => row.collectionState === "historical_no_active_link"
  );
  const unknownRows = orderedRows.filter(
    (row) => row.collectionState === "unknown"
  );

  const overviewRows =
    collectingRows.length > 0
      ? collectingRows
      : unknownRows.length > 0
        ? unknownRows
        : [];

  const adIds = Array.from(new Set(overviewRows.map((row) => row.adId).filter(Boolean)));
  const campaignIds = Array.from(
    new Set(
      overviewRows
        .map((row) => row.campaignId)
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0
        )
    )
  );

  let trackingLinkRows: TrackingLinkCandidate[] = [];

  if (adIds.length > 0 || campaignIds.length > 0) {
    const filters = [
      adIds.length > 0 ? `ad_id.in.(${adIds.join(",")})` : null,
      campaignIds.length > 0 ? `campaign_id.in.(${campaignIds.join(",")})` : null,
    ]
      .filter(Boolean)
      .join(",");

    if (filters) {
      const { data: linksData, error: linksError } = await supabase
        .from("tracking_links")
        .select("id,name,ad_id,campaign_id")
        .eq("tenant_id", tenantId)
        .or(filters);

      if (linksError) {
        return NextResponse.json({ error: linksError.message }, { status: 500 });
      }

      trackingLinkRows = ((linksData ?? []) as Array<Record<string, unknown>>)
        .map((row) => ({
          id: readText(row.id) ?? "",
          name: readText(row.name),
          ad_id: readText(row.ad_id),
          campaign_id: readText(row.campaign_id),
        }))
        .filter((row) => row.id.length > 0);
    }
  }

  const uniqueByAdId = uniqueTrackingLinkBy(trackingLinkRows, "ad_id");
  const uniqueByCampaignId = uniqueTrackingLinkBy(
    trackingLinkRows,
    "campaign_id"
  );

  const enrichedRows = overviewRows.map((row) => {
    const adMatch = uniqueByAdId.get(row.adId) ?? null;
    const campaignMatch = row.campaignId
      ? uniqueByCampaignId.get(row.campaignId) ?? null
      : null;

    const hasConflict =
      adMatch && campaignMatch && adMatch.id !== campaignMatch.id;
    const safeMatch = hasConflict ? null : adMatch ?? campaignMatch;

    return {
      ...row,
      tracking_link_id: safeMatch?.id ?? null,
      origin_name: safeMatch?.name ?? null,
      origin_short_id: safeMatch?.id ? safeMatch.id.slice(0, 8) : null,
    };
  });

  const ads = enrichedRows.map((row) => ({
    external_ad_id: row.adId,
    campaign_id: row.campaignId,
    spend: row.spend,
    revenue: row.revenue,
    profit: row.profit,
    roas: row.roas,
    tracking_link_id: row.tracking_link_id,
    origin_name: row.origin_name,
    origin_short_id: row.origin_short_id,
  }));

  const insights = overviewRows.map((row) => ({
    external_ad_id: row.adId,
    radar_zone: row.radarZone,
    decision: row.decision.toUpperCase(),
    reason: enrichInsightReason({
      reason: row.reason,
      collectionState: row.collectionState,
    }),
  }));

  const collection = {
    collecting_rows_count: collectingRows.length,
    historical_rows_count: historicalRows.length,
    unknown_rows_count: unknownRows.length,
  };

  const overview = buildDashboardOverview({ ads, insights });
  const enrichedAds = overview.ads.map((ad) => {
    const source = ads.find((item) => item.external_ad_id === ad.ad_id);
    return {
      ...ad,
      tracking_link_id: source?.tracking_link_id ?? null,
      origin_name: source?.origin_name ?? null,
      origin_short_id: source?.origin_short_id ?? null,
    };
  });

  return NextResponse.json({
    ...overview,
    ads: enrichedAds,
    serving: {
      mode: radar.mode,
      warning: radar.warning,
    },
    collection,
  });
}
