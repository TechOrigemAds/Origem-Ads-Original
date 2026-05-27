import { NextRequest } from "next/server";
import { GET, POST } from "../app/api/webhooks/whatsapp/route";

type CheckResult = {
  name: string;
  ok: boolean;
  detail?: string;
};

const checks: CheckResult[] = [];

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  const prefix = ok ? "PASS" : "FAIL";
  const suffix = detail ? ` - ${detail}` : "";
  console.log(`${prefix} ${name}${suffix}`);
}

function assertNoSensitiveContent(text: string, tokenValue: string) {
  if (text.includes(tokenValue)) return "response leaked token";
  if (text.includes("tenant_id")) return "response leaked tenant_id";
  if (text.includes("raw body")) return "response leaked raw body marker";
  return null;
}

async function run() {
  const originalToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const token = "test-verify-token";

  try {
    process.env.WHATSAPP_VERIFY_TOKEN = token;
    const validReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=challenge-123"
    );
    const validRes = await GET(validReq);
    const validBody = await validRes.text();
    addCheck("get_valid_status_200", validRes.status === 200, `status=${validRes.status}`);
    addCheck("get_valid_body_challenge", validBody === "challenge-123", `body=${validBody}`);

    delete process.env.WHATSAPP_VERIFY_TOKEN;
    const noEnvReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=challenge-123"
    );
    const noEnvRes = await GET(noEnvReq);
    const noEnvBody = await noEnvRes.text();
    addCheck("get_without_env_503", noEnvRes.status === 503, `status=${noEnvRes.status}`);
    addCheck(
      "get_without_env_error_shape",
      noEnvBody.includes("whatsapp_verify_token_not_configured"),
      noEnvBody
    );

    process.env.WHATSAPP_VERIFY_TOKEN = token;
    const badTokenReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=challenge-123"
    );
    const badTokenRes = await GET(badTokenReq);
    const badTokenBody = await badTokenRes.text();
    addCheck("get_invalid_token_403", badTokenRes.status === 403, `status=${badTokenRes.status}`);

    const badModeReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=invalid&hub.verify_token=test-verify-token&hub.challenge=challenge-123"
    );
    const badModeRes = await GET(badModeReq);
    addCheck("get_invalid_mode_400", badModeRes.status === 400, `status=${badModeRes.status}`);

    const noChallengeReq = new NextRequest(
      "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token"
    );
    const noChallengeRes = await GET(noChallengeReq);
    addCheck(
      "get_missing_challenge_400",
      noChallengeRes.status === 400,
      `status=${noChallengeRes.status}`
    );

    const postRes = await POST();
    const postBody = await postRes.text();
    addCheck("post_blocked_405", postRes.status === 405, `status=${postRes.status}`);
    addCheck(
      "post_not_implemented_error",
      postBody.includes("whatsapp_inbound_not_implemented"),
      postBody
    );

    const safetyBodies = [noEnvBody, badTokenBody, await badModeRes.text(), await noChallengeRes.text(), postBody];
    const safetyError = safetyBodies
      .map((body) => assertNoSensitiveContent(body, token))
      .find((value) => value !== null);
    addCheck("security_text_no_leak", !safetyError, safetyError ?? "ok");
  } finally {
    if (originalToken === undefined) {
      delete process.env.WHATSAPP_VERIFY_TOKEN;
    } else {
      process.env.WHATSAPP_VERIFY_TOKEN = originalToken;
    }
  }

  const passed = checks.filter((check) => check.ok).length;
  const total = checks.length;
  const failed = total - passed;

  if (failed > 0) {
    console.log(`SUMMARY FAIL ${passed}/${total}`);
    process.exit(1);
  }

  console.log(`SUMMARY PASS ${passed}/${total}`);
}

void run();
