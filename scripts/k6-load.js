import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "https://dashboard-e1c8dp9zm-decarliornitologia-7621s-projects.vercel.app").replace(/\/$/, "");
const TENANT_ID = __ENV.TENANT_ID || "";
const BEARER_TOKEN = __ENV.BEARER_TOKEN || "";
const TEST_RADAR = (__ENV.TEST_RADAR || "1") === "1";

const targetVus = Number(__ENV.TARGET_VUS || 20);
const rampUpDuration = __ENV.RAMP_UP_DURATION || "30s";
const holdDuration = __ENV.HOLD_DURATION || "1m";
const rampDownDuration = __ENV.RAMP_DOWN_DURATION || "30s";

export const options = {
  stages: [
    { duration: rampUpDuration, target: targetVus },
    { duration: holdDuration, target: targetVus },
    { duration: rampDownDuration, target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.10"],
    http_req_duration: ["p(95)<2500"],
    checks: ["rate>0.95"],
  },
};

const routes = ["/", "/login", "/pricing", "/dashboard"];
const radarExpectedStatuses = http.expectedStatuses({ min: 200, max: 399 }, 400, 401, 403);

function pickRoute() {
  return routes[Math.floor(Math.random() * routes.length)];
}

function buildRadarHeaders() {
  const headers = { Accept: "application/json" };

  if (BEARER_TOKEN) {
    headers.Authorization = `Bearer ${BEARER_TOKEN}`;
  }

  if (TENANT_ID) {
    headers["x-tenant-id"] = TENANT_ID;
  }

  return headers;
}

export default function () {
  const route = pickRoute();
  const pageRes = http.get(`${BASE_URL}${route}`, { tags: { name: route } });

  check(pageRes, {
    "page status 200-399": (r) => r.status >= 200 && r.status < 400,
  });

  if (TEST_RADAR) {
    const radarQuery = TENANT_ID ? `?tenant_id=${encodeURIComponent(TENANT_ID)}` : "";
    const radarRes = http.get(`${BASE_URL}/api/radar${radarQuery}`, {
      headers: buildRadarHeaders(),
      responseCallback: radarExpectedStatuses,
      tags: { name: "radar" },
    });

    const expectedRadarStatus = BEARER_TOKEN && TENANT_ID
      ? radarRes.status === 200
      : [400, 401, 403].includes(radarRes.status);

    check(radarRes, {
      "radar expected status": () => expectedRadarStatus,
    });
  }

  sleep(Math.random() * 1.5 + 0.5);
}
