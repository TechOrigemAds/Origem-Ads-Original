import { NextResponse } from "next/server";

// Legacy compatibility route. Canonical path is /api/connect/google/auth.
function redirectToGoogleOAuth(request: Request) {
  return NextResponse.redirect(new URL("/api/connect/google/auth", request.url), 303);
}

export async function GET(request: Request) {
  return redirectToGoogleOAuth(request);
}

export async function POST(request: Request) {
  return redirectToGoogleOAuth(request);
}
