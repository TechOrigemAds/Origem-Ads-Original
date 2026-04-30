import http from "k6/http";
import { check, sleep } from "k6";

const rawBaseUrl = __ENV.BASE_URL || "";

if (!rawBaseUrl) {
  throw new Error("BASE_URL is required. Refusing to run k6 smoke without an explicit target.");
}

const BASE_URL = rawBaseUrl.replace(/\/$/, "");
const IS_LOCAL_TARGET = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(BASE_URL);
const ALLOW_REMOTE_LOAD = __ENV.ALLOW_REMOTE_LOAD === "1";

if (!IS_LOCAL_TARGET && !ALLOW_REMOTE_LOAD) {
  throw new Error(
    "Remote k6 smoke requires ALLOW_REMOTE_LOAD=1. Refusing to hit a remote target by accident."
  );
}

const PUBLIC_READONLY_ROUTES = (__ENV.PUBLIC_READONLY_ROUTES || "/legal/privacy,/legal/terms")
  .split(",")
  .map((route) => route.trim())
  .filter(Boolean);

if (PUBLIC_READONLY_ROUTES.length === 0) {
  throw new Error("PUBLIC_READONLY_ROUTES must include at least one route.");
}

export const options = {
  vus: Number(__ENV.VUS || 1),
  iterations: Number(__ENV.ITERATIONS || PUBLIC_READONLY_ROUTES.length),
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
    checks: ["rate>0.99"],
  },
};

const expectedStatuses = http.expectedStatuses({ min: 200, max: 399 });

function pickRoute() {
  return PUBLIC_READONLY_ROUTES[__ITER % PUBLIC_READONLY_ROUTES.length];
}

export default function k6PublicReadonlySmoke() {
  const route = pickRoute();
  const response = http.get(`${BASE_URL}${route}`, {
    responseCallback: expectedStatuses,
    tags: { name: route, surface: "public-readonly" },
  });

  check(response, {
    "public readonly status 200-399": (r) => r.status >= 200 && r.status < 400,
  });

  sleep(1);
}
