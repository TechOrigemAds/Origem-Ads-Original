import { NextResponse } from "next/server";

function buildUnavailableRedirect(request: Request) {
  const requestUrl = new URL(request.url);
  const connectUrl = new URL("/connect-ads", requestUrl.origin);
  connectUrl.searchParams.set("error", "google_unavailable");
  return NextResponse.redirect(connectUrl);
}

export async function GET(request: Request) {
  return buildUnavailableRedirect(request);
}

export async function POST(request: Request) {
  return buildUnavailableRedirect(request);
}
