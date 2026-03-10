import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "https://dashboard-e1c8dp9zm-decarliornitologia-7621s-projects.vercel.app").replace(/\/$/, "");
const TENANT_ID = __ENV.TENANT_ID || "";
const BEARER_TOKEN = __ENV.BEARER_TOKEN || "";

export const options = {
  vus: Number(__ENV.VUS || 1),
  iterations: Number(__ENV.ITERATIONS || 3),
  thresholds: {
    http_req_failed: ["rate<0.10"],
    http_req_duration: ["p(95)<2000"],
    checks: ["rate>0.95"],
  },
};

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

const radarExpectedStatuses = http.expectedStatuses({ min: 200, max: 399 }, 400, 401, 403);

export default function () {
  const homeRes = http.get(`${BASE_URL}/`, { tags: { name: "home" } });
  check(homeRes, {
    "home status 200-399": (r) => r.status >= 200 && r.status < 400,
  });

  const loginRes = http.get(`${BASE_URL}/login`, { tags: { name: "login" } });
  check(loginRes, {
    "login status 200-399": (r) => r.status >= 200 && r.status < 400,
  });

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

  sleep(1);
}
