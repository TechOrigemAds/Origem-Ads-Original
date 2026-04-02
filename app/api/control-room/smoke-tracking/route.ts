import { NextRequest, NextResponse } from "next/server";
import {
  CONTROL_ROOM_COOKIE_NAME,
  verifyControlRoomSession,
} from "@/lib/control-room-auth";
import { runControlRoomTrackingSpineSmoke } from "@/lib/control-room/runControlRoomTrackingSpineSmoke";

export const runtime = "nodejs";

function deny(message: string, status = 401) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const sessionCookie = request.cookies.get(CONTROL_ROOM_COOKIE_NAME)?.value ?? null;

  if (!verifyControlRoomSession(sessionCookie)) {
    return deny("Unauthorized");
  }

  const run = await runControlRoomTrackingSpineSmoke({
    appUrl: request.nextUrl.origin,
  });

  if (run.status === "CRITICAL") {
    return NextResponse.json(
      {
        error: run.message,
        run,
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      status: "ok",
      run,
    },
    { status: 200 }
  );
}
