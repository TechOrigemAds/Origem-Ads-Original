import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function getVerifyToken(): string | null {
  const token = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  return token ? token : null;
}

export async function GET(request: NextRequest) {
  const configuredVerifyToken = getVerifyToken();

  if (!configuredVerifyToken) {
    return NextResponse.json(
      { error: "whatsapp_verify_token_not_configured" },
      { status: 503 }
    );
  }

  const mode = request.nextUrl.searchParams.get("hub.mode")?.trim() ?? "";
  const verifyToken =
    request.nextUrl.searchParams.get("hub.verify_token")?.trim() ?? "";
  const challenge = request.nextUrl.searchParams.get("hub.challenge") ?? "";

  if (mode !== "subscribe") {
    return NextResponse.json({ error: "invalid_webhook_mode" }, { status: 400 });
  }

  if (!challenge) {
    return NextResponse.json({ error: "missing_challenge" }, { status: 400 });
  }

  if (verifyToken !== configuredVerifyToken) {
    return NextResponse.json({ error: "invalid_verify_token" }, { status: 403 });
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });
}

export async function POST() {
  return NextResponse.json(
    { error: "whatsapp_inbound_not_implemented" },
    { status: 405 }
  );
}
