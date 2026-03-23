import { NextResponse } from "next/server";

function redirectToMetaOAuth(request: Request) {
  return NextResponse.redirect(new URL("/api/connect/meta/auth", request.url), 303);
}

export async function GET(request: Request) {
  return redirectToMetaOAuth(request);
}

export async function POST(request: Request) {
  return redirectToMetaOAuth(request);
}
