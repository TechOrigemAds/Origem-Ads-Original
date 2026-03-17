import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type CliOptions = {
  apply: boolean;
  limit: number;
  userId: string | null;
  email: string | null;
};

function loadDotEnvLocal() {
  const envPath = path.resolve(".env.local");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const content = fs.readFileSync(envPath, "utf8");

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");

    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    apply: false,
    limit: 100,
    userId: null,
    email: null,
  };

  for (const arg of argv) {
    if (arg === "--apply") {
      options.apply = true;
      continue;
    }

    if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        options.limit = parsed;
      }
      continue;
    }

    if (arg.startsWith("--user-id=")) {
      options.userId = arg.slice("--user-id=".length).trim() || null;
      continue;
    }

    if (arg.startsWith("--email=")) {
      options.email = arg.slice("--email=".length).trim().toLowerCase() || null;
    }
  }

  return options;
}

async function listUsers(limit: number) {
  const admin = getAdminClient();

  const users = [];
  const perPage = Math.min(limit, 200);
  let page = 1;

  while (users.length < limit) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error(error.message);
    }

    const batch = data.users ?? [];

    if (batch.length === 0) {
      break;
    }

    users.push(...batch);

    if (batch.length < perPage) {
      break;
    }

    page += 1;
  }

  return users.slice(0, limit);
}

async function main() {
  loadDotEnvLocal();

  const options = parseArgs(process.argv.slice(2));
  const admin = getAdminClient();
  const accountBootstrap = await import("../lib/account-bootstrap.ts");
  const inspectUserAccountBootstrap =
    accountBootstrap.inspectUserAccountBootstrap ?? accountBootstrap.default?.inspectUserAccountBootstrap;
  const ensureUserAccountBootstrap =
    accountBootstrap.ensureUserAccountBootstrap ?? accountBootstrap.default?.ensureUserAccountBootstrap;

  if (typeof inspectUserAccountBootstrap !== "function" || typeof ensureUserAccountBootstrap !== "function") {
    throw new Error("Account bootstrap helper is not available.");
  }

  const users = await listUsers(options.limit);
  const filteredUsers = users.filter((user) => {
    if (options.userId && user.id !== options.userId) {
      return false;
    }

    if (options.email && (user.email ?? "").toLowerCase() !== options.email) {
      return false;
    }

    return true;
  });

  const inspected = [];
  const repaired = [];
  const pending = [];

  for (const user of filteredUsers) {
    const before = await inspectUserAccountBootstrap(user, admin);

    if (!before.isOrphaned) {
      inspected.push(before);
      continue;
    }

    if (!options.apply) {
      inspected.push(before);
      pending.push({
        userId: before.userId,
        email: before.email,
        issues: before.issues,
      });
      continue;
    }

    try {
      const repair = await ensureUserAccountBootstrap(user, admin);
      const after = await inspectUserAccountBootstrap(user, admin);

      inspected.push(after);
      repaired.push({
        userId: user.id,
        email: user.email ?? null,
        tenantId: repair.tenantId,
        repaired: repair.repaired,
        issuesBefore: before.issues,
        issuesAfter: after.issues,
      });
    } catch (error) {
      pending.push({
        userId: before.userId,
        email: before.email,
        issues: before.issues,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const orphaned = inspected.filter((entry) => entry.isOrphaned);

  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: options.apply ? "apply" : "dry-run",
        filters: {
          limit: options.limit,
          userId: options.userId,
          email: options.email,
        },
        summary: {
          scannedUsers: filteredUsers.length,
          orphanedUsers: options.apply ? repaired.length + pending.length : orphaned.length,
          repairedUsers: repaired.length,
          pendingUsers: pending.length,
        },
        orphaned: options.apply ? repaired.map((entry) => ({ userId: entry.userId, email: entry.email, issuesBefore: entry.issuesBefore })) : orphaned,
        repaired,
        pending,
      },
      null,
      2,
    ),
  );
}

let cachedAdminClient: SupabaseClient | null = null;

function getAdminClient() {
  if (cachedAdminClient) {
    return cachedAdminClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase admin client is not configured.");
  }

  cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedAdminClient;
}

main().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      null,
      2,
    ),
  );
  process.exit(1);
});
