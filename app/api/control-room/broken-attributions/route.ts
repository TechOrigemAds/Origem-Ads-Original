import { NextRequest, NextResponse } from "next/server";
import { run_attribution_pipeline } from "@/workers/attribution/worker";
import {
  CONTROL_ROOM_COOKIE_NAME,
  getControlRoomConfig,
  verifyControlRoomSession,
} from "@/lib/control-room-auth";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

type RequestBody = {
  action?: "rerun" | "acknowledge";
  tenantId?: string;
  orderId?: string;
  attributionId?: string;
  note?: string;
};

function normalize(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function deny(message: string, status = 401) {
  return NextResponse.json({ error: message }, { status });
}

function parseMetadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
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
  const tenantId = normalize(body.tenantId);
  const orderId = normalize(body.orderId);
  const attributionId = normalize(body.attributionId);
  const note = normalize(body.note).slice(0, 280);

  if (!tenantId || !isUuid(tenantId)) {
    return deny("tenantId must be a valid UUID.", 400);
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return deny("Supabase admin unavailable.", 500);
  }

  if (action === "rerun") {
    if (!orderId) {
      return deny("orderId is required for rerun.", 400);
    }

    try {
      const pipelineResult = await run_attribution_pipeline({
        tenantId,
      });

      const { data: row, error: rowError } = await admin
        .from("attribution_results")
        .select("id,tracking_id")
        .eq("tenant_id", tenantId)
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (rowError) {
        return NextResponse.json(
          {
            status: "failed",
            inserted: pipelineResult.inserted,
            skipped: pipelineResult.skipped,
            reason: rowError.message,
          },
          { status: 200 }
        );
      }

      if (!row) {
        return NextResponse.json(
          {
            status: "no-op",
            inserted: pipelineResult.inserted,
            skipped: pipelineResult.skipped,
            reason: "order_id_sem_attribution_result",
          },
          { status: 200 }
        );
      }

      if (!row.tracking_id) {
        return NextResponse.json(
          {
            status: "no-op",
            inserted: pipelineResult.inserted,
            skipped: pipelineResult.skipped,
            reason: "tracking_id_permanece_nulo",
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        {
          status: "success",
          inserted: pipelineResult.inserted,
          skipped: pipelineResult.skipped,
          reason: "tracking_id_preenchido",
        },
        { status: 200 }
      );
    } catch (error) {
      return NextResponse.json(
        {
          status: "failed",
          inserted: 0,
          skipped: 0,
          reason: error instanceof Error ? error.message : "rerun_failed",
        },
        { status: 200 }
      );
    }
  }

  if (action === "acknowledge") {
    if (!isUuid(attributionId)) {
      return deny("attributionId must be a valid UUID.", 400);
    }

    const { data: current, error: currentError } = await admin
      .from("attribution_results")
      .select("id,metadata")
      .eq("id", attributionId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (currentError || !current) {
      return deny("Attribution row not found for tenant.", 404);
    }

    const metadata = parseMetadata(current.metadata);
    const ackBy = getControlRoomConfig().adminEmail || "control-room-admin";

    metadata.control_room_ack = {
      kind: "known_historical_debt",
      acknowledged_at: new Date().toISOString(),
      acknowledged_by: ackBy,
      note: note || null,
    };

    const { error: updateError } = await admin
      .from("attribution_results")
      .update({ metadata })
      .eq("id", attributionId)
      .eq("tenant_id", tenantId);

    if (updateError) {
      return deny(updateError.message, 500);
    }

    return NextResponse.json(
      {
        status: "acknowledged",
      },
      { status: 200 }
    );
  }

  return deny("Unsupported action.", 400);
}

