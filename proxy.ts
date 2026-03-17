import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { ensureUserAccountBootstrap } from "@/lib/account-bootstrap";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";

const RATE_LIMIT_PREFIX = "origem-ads-";
const RATE_LIMIT_MAX_REQUESTS = 1000;
const RATE_LIMIT_WINDOW = "15 m";
const CONTROL_ROOM_PATH = "/grid/alpha-7e91c2-monitor";
const AUTH_ENTRY_PATHS = new Set(["/login", "/signup"]);
const PUBLIC_SITE_PATHS = new Set(["/", "/help", "/pricing", ...AUTH_ENTRY_PATHS]);

const ratelimit =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW),
        prefix: RATE_LIMIT_PREFIX,
      })
    : null;

function isControlRoomPath(pathname: string): boolean {
  return pathname === CONTROL_ROOM_PATH || pathname.startsWith(`${CONTROL_ROOM_PATH}/`);
}

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_SITE_PATHS.has(pathname)) {
    return true;
  }

  // The control room owns its own credential gate and cannot be intercepted by the global auth proxy.
  if (isControlRoomPath(pathname)) {
    return true;
  }

  if (pathname.startsWith("/_next") || pathname.startsWith("/api") || pathname.startsWith("/auth/callback")) {
    return true;
  }

  if (pathname === "/favicon.ico" || pathname === "/pixel.js") {
    return true;
  }

  return /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml)$/.test(pathname);
}

function getSafeNextValue(request: NextRequest): string {
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  return next.startsWith("/") ? next : DEFAULT_POST_AUTH_REDIRECT;
}

function getRateLimitKey(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();

    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();

  if (realIp) {
    return realIp;
  }

  return "anonymous";
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/api/")) {
    if (!ratelimit) {
      return NextResponse.next();
    }

    const rateLimitKey = getRateLimitKey(request);
    const { success, reset } = await ratelimit.limit(rateLimitKey);

    if (!success) {
      const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));

      return NextResponse.json(
        { error: "Rate limit (1k/15min)" },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSeconds),
          },
        }
      );
    }

    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublic = isPublicPath(pathname);

  if (!user && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", getSafeNextValue(request));
    return NextResponse.redirect(loginUrl);
  }

  if (user && AUTH_ENTRY_PATHS.has(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = DEFAULT_POST_AUTH_REDIRECT;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (user && !isPublic) {
    try {
      await ensureUserAccountBootstrap(user);
    } catch {
      const fallbackUrl = request.nextUrl.clone();
      fallbackUrl.pathname = "/login";
      fallbackUrl.search = "";
      fallbackUrl.searchParams.set("error", "account_bootstrap_failed");
      return NextResponse.redirect(fallbackUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/:path*"],
};
