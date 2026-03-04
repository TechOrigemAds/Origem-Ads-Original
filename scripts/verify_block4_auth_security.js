const fs = require("fs");
const { createClient } = require("@supabase/supabase-js");

function loadEnv(filePath) {
  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .reduce((acc, line) => {
      const idx = line.indexOf("=");
      if (idx > 0) {
        acc[line.slice(0, idx)] = line.slice(idx + 1);
      }
      return acc;
    }, {});
}

async function signup(url, anonKey, email, password) {
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const body = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body };
}

(async () => {
  const env = loadEnv(".env.local");

  const baseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  const admin = createClient(baseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const now = Date.now();
  const weakEmail = `probe-weak-${now}@example.com`;
  const leakedEmail = `probe-leaked-${now}@example.com`;

  const weakPassword = "123456";
  const leakedPassword = "Password123!";

  const weakAttempt = await signup(baseUrl, anonKey, weakEmail, weakPassword);
  const leakedAttempt = await signup(baseUrl, anonKey, leakedEmail, leakedPassword);

  const createdIds = [];
  if (weakAttempt.body?.user?.id) createdIds.push(weakAttempt.body.user.id);
  if (leakedAttempt.body?.user?.id) createdIds.push(leakedAttempt.body.user.id);

  for (const id of createdIds) {
    const del = await admin.auth.admin.deleteUser(id);
    if (del.error) {
      console.error("CLEANUP_ERROR", id, del.error.message);
    }
  }

  // Email confirmation check from settings endpoint
  const settingsResp = await fetch(`${baseUrl}/auth/v1/settings`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
  });
  const settings = await settingsResp.json().catch(() => ({}));

  console.log(
    JSON.stringify(
      {
        email_confirmation_enabled: settings.mailer_autoconfirm === false,
        weak_password_attempt: {
          status: weakAttempt.status,
          ok: weakAttempt.ok,
          error: weakAttempt.body?.error ?? null,
          message: weakAttempt.body?.msg ?? weakAttempt.body?.message ?? null,
          user_created: Boolean(weakAttempt.body?.user?.id),
        },
        leaked_password_attempt: {
          status: leakedAttempt.status,
          ok: leakedAttempt.ok,
          error: leakedAttempt.body?.error ?? null,
          message: leakedAttempt.body?.msg ?? leakedAttempt.body?.message ?? null,
          user_created: Boolean(leakedAttempt.body?.user?.id),
        },
      },
      null,
      2
    )
  );
})();
