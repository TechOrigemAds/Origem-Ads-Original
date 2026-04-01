import { NextRequest, NextResponse } from "next/server";
import {
  CONTROL_ROOM_COOKIE_NAME,
  verifyControlRoomSession,
} from "@/lib/control-room-auth";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import type { IntegrationLogsPruneBreakdown } from "@/components/dev/types";

export const runtime = "nodejs";

const DEFAULT_OLDER_THAN_DAYS = 30;
const MIN_OLDER_THAN_DAYS = 7;
const MAX_OLDER_THAN_DAYS = 3650;

type RequestBody = {
  action?: "preview" | "prune";
  olderThanDays?: number;
};

function deny(message: string, status = 401) {
  return NextResponse.json({ error: message }, { status });
}

function normalizeOlderThanDays(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_OLDER_THAN_DAYS;
  }
  return Math.trunc(parsed);
}

function buildCutoffIso(olderThanDays: number): string {
  return new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000).toISOString();
}

async function countByLevel(
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  olderThanIso: string,
  level: "info" | "warn" | "error"
): Promise<number> {
  const { count, error } = await admin
    .from("integration_logs")
    .select("*", { head: true, count: "exact" })
    .lt("created_at", olderThanIso)
    .not("created_at", "is", null)
    .eq("level", level);

  if (error) {
    return 0;
  }

  return count ?? 0;
}

async function getPreviewStats(
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  olderThanDays: number
): Promise<{
  olderThanDays: number;
  candidateCount: number;
  oldestCandidateAt: string | null;
  newestCandidateAt: string | null;
  breakdown: IntegrationLogsPruneBreakdown;
}> {
  const cutoffIso = buildCutoffIso(olderThanDays);

  const [{ count: candidateCountRaw }, oldestResult, newestResult, info, warn, error] =
    await Promise.all([
      admin
        .from("integration_logs")
        .select("*", { head: true, count: "exact" })
        .lt("created_at", cutoffIso)
        .not("created_at", "is", null),
      admin
        .from("integration_logs")
        .select("created_at")
        .lt("created_at", cutoffIso)
        .not("created_at", "is", null)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      admin
        .from("integration_logs")
        .select("created_at")
        .lt("created_at", cutoffIso)
        .not("created_at", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      countByLevel(admin, cutoffIso, "info"),
      countByLevel(admin, cutoffIso, "warn"),
      countByLevel(admin, cutoffIso, "error"),
    ]);

  const candidateCount = candidateCountRaw ?? 0;
  const known = info + warn + error;
  const other = Math.max(0, candidateCount - known);

  return {
    olderThanDays,
    candidateCount,
    oldestCandidateAt: oldestResult.data?.created_at ?? null,
    newestCandidateAt: newestResult.data?.created_at ?? null,
    breakdown: {
      info,
      warn,
      error,
      other,
    },
  };
}

export async function POST(request: NextRequest) {
  const sessionCookie = request.cookies.get(CONTROL_ROOM_COOKIE_NAME)?.value ?? null;

  if (!verifyControlRoomSession(sessionCookie)) {
    return deny("Unauthorized");
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return deny("Invalid JSON body.", 400);
  }

  const action = body.action;
  const olderThanDays = normalizeOlderThanDays(body.olderThanDays);

  if (olderThanDays < MIN_OLDER_THAN_DAYS || olderThanDays > MAX_OLDER_THAN_DAYS) {
    return deny(
      `olderThanDays must be between ${MIN_OLDER_THAN_DAYS} and ${MAX_OLDER_THAN_DAYS}.`,
      400
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return deny("Supabase admin unavailable.", 500);
  }

  if (action === "preview") {
    const preview = await getPreviewStats(admin, olderThanDays);
    return NextResponse.json(
      {
        status: "preview_ready",
        ...preview,
      },
      { status: 200 }
    );
  }

  if (action === "prune") {
    const preview = await getPreviewStats(admin, olderThanDays);
    if (preview.candidateCount === 0) {
      return NextResponse.json(
        {
          status: "no-op",
          olderThanDays,
          deletedCount: 0,
          oldestDeletedAt: null,
          newestDeletedAt: null,
        },
        { status: 200 }
      );
    }

    const cutoffIso = buildCutoffIso(olderThanDays);
    const { count: deletedCountRaw, error } = await admin
      .from("integration_logs")
      .delete({ count: "exact" })
      .lt("created_at", cutoffIso)
      .not("created_at", "is", null);

    if (error) {
      return deny(error.message, 500);
    }

    const deletedCount = deletedCountRaw ?? 0;
    return NextResponse.json(
      {
        status: "pruned",
        olderThanDays,
        deletedCount,
        oldestDeletedAt: deletedCount > 0 ? preview.oldestCandidateAt : null,
        newestDeletedAt: deletedCount > 0 ? preview.newestCandidateAt : null,
      },
      { status: 200 }
    );
  }

  return deny("Unsupported action.", 400);
}
