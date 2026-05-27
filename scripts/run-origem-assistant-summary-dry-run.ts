import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";
import { buildAssistantSummary } from "../lib/origem-assistant/buildAssistantSummary";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const tenantId = process.env.ORIGEM_ASSISTANT_SMOKE_TENANT_ID?.trim();

function parseOptionalInteger(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.floor(parsed);
}

async function main() {
  const missing: string[] = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!tenantId) missing.push("ORIGEM_ASSISTANT_SMOKE_TENANT_ID");

  if (missing.length > 0) {
    console.log(JSON.stringify({ status: "SKIPPED_ENV", missing }, null, 2));
    return;
  }

  const checkedSupabaseUrl = supabaseUrl as string;
  const checkedServiceRoleKey = serviceRoleKey as string;
  const checkedTenantId = tenantId as string;

  const supabase = createClient(checkedSupabaseUrl, checkedServiceRoleKey, {
    auth: { persistSession: false },
  });

  try {
    const result = await buildAssistantSummary({
      supabase,
      tenantId: checkedTenantId,
      windowHours: parseOptionalInteger(process.env.ORIGEM_ASSISTANT_WINDOW_HOURS),
      limit: parseOptionalInteger(process.env.ORIGEM_ASSISTANT_LIMIT),
    });

    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({ status: "FAIL", error: message }, null, 2));
    process.exit(1);
  }
}

void main();
