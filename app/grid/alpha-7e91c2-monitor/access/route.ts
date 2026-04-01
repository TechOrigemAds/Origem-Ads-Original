import { NextResponse, type NextRequest } from "next/server";
import {
  createControlRoomSession,
  getControlRoomCookieOptions,
  matchesControlRoomCredentials,
} from "@/lib/control-room-auth";

const CONTROL_ROOM_PATH = "/grid/alpha-7e91c2-monitor";

export async function GET(request: NextRequest) {
  const target = new URL(CONTROL_ROOM_PATH, request.nextUrl.origin);
  return NextResponse.redirect(target, { status: 303 });
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "login").trim().toLowerCase();
  const origin = request.nextUrl.origin;
  const target = new URL(CONTROL_ROOM_PATH, origin);

  if (intent === "logout") {
    const response = NextResponse.redirect(target, { status: 303 });
    response.cookies.set({
      ...getControlRoomCookieOptions(),
      value: "",
      maxAge: 0,
    });
    return response;
  }

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!matchesControlRoomCredentials({ email, password })) {
    target.searchParams.set("error", "invalid_credentials");
    return NextResponse.redirect(target, { status: 303 });
  }

  const session = createControlRoomSession(email);

  if (!session) {
    target.searchParams.set("error", "misconfigured_access");
    return NextResponse.redirect(target, { status: 303 });
  }

  const response = NextResponse.redirect(target, { status: 303 });
  response.cookies.set({
    ...getControlRoomCookieOptions(),
    value: session,
  });

  return response;
}