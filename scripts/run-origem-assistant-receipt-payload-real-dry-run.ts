import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";
import { buildAssistantSummary } from "../lib/origem-assistant/buildAssistantSummary";
import { buildReceiptPayloadCandidate } from "../lib/origem-assistant/buildReceiptPayloadCandidate";

function parseOptionalInteger(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.floor(parsed);
}

async function main() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const tenantId = process.env.ORIGEM_ASSISTANT_SMOKE_TENANT_ID?.trim();
  const simulatedReply = process.env.ORIGEM_ASSISTANT_SIMULATED_REPLY?.trim();

  const missing: string[] = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!tenantId) missing.push("ORIGEM_ASSISTANT_SMOKE_TENANT_ID");
  if (!simulatedReply) missing.push("ORIGEM_ASSISTANT_SIMULATED_REPLY");

  if (missing.length > 0) {
    console.log(
      JSON.stringify(
        {
          status: "SKIPPED_ENV",
          missing,
        },
        null,
        2
      )
    );
    return;
  }

  const supabase = createClient(supabaseUrl as string, serviceRoleKey as string, {
    auth: { persistSession: false },
  });

  try {
    const summary = await buildAssistantSummary({
      supabase,
      tenantId: tenantId as string,
      windowHours: parseOptionalInteger(process.env.ORIGEM_ASSISTANT_WINDOW_HOURS),
      limit: parseOptionalInteger(process.env.ORIGEM_ASSISTANT_LIMIT),
    });

    const result = buildReceiptPayloadCandidate({
      tenantId: tenantId as string,
      summary: {
        status: summary.status,
        generatedAt: summary.generatedAt,
        items: summary.items,
      },
      rawReply: simulatedReply as string,
    });

    console.log(
      JSON.stringify(
        {
          status: "DRY_RUN",
          simulatedReply: simulatedReply as string,
          summaryStatus: summary.status,
          summaryItemCount: summary.items.length,
          result,
        },
        null,
        2
      )
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      JSON.stringify(
        {
          status: "FAIL",
          error: message,
        },
        null,
        2
      )
    );
    process.exit(1);
  }
}

void main();
