import { createHmac, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

type SalesSourceLookupRow = {
  id: string;
  tenant_id: string;
  source_type: string;
  provider: string;
  status: string;
  health_status: string;
  secret_hash: string | null;
};

export type VerifiedSalesSource = {
  id: string;
  tenant_id: string;
  source_type: string;
  provider: string;
  status: string;
  health_status: string;
};

export type VerifySalesSourceTokenErrorCode =
  | "missing_token"
  | "invalid_format"
  | "configuration_error"
  | "source_not_found"
  | "source_inactive"
  | "source_revoked"
  | "token_invalid"
  | "lookup_failed";

export type VerifySalesSourceTokenResult =
  | { ok: true; source: VerifiedSalesSource }
  | { ok: false; code: VerifySalesSourceTokenErrorCode };

type VerifySalesSourceTokenParams = {
  supabase: SupabaseClient;
  token: string | null | undefined;
  pepper?: string | null | undefined;
};

function parseSourceToken(token: string): { lookupKey: string; secret: string } | null {
  const normalized = token.trim();
  if (!normalized.startsWith("oa_src_")) {
    return null;
  }

  const rest = normalized.slice("oa_src_".length);
  const separatorIndex = rest.indexOf("_");
  if (separatorIndex <= 0) {
    return null;
  }

  const lookupKey = rest.slice(0, separatorIndex).trim();
  const secret = rest.slice(separatorIndex + 1).trim();

  if (!lookupKey || !secret) {
    return null;
  }

  return { lookupKey, secret };
}

function constantTimeHashEquals(secretHash: string, expectedHash: string): boolean {
  const left = Buffer.from(secretHash, "utf8");
  const right = Buffer.from(expectedHash, "utf8");
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

export async function verifySalesSourceToken(
  params: VerifySalesSourceTokenParams
): Promise<VerifySalesSourceTokenResult> {
  const token = typeof params.token === "string" ? params.token : "";
  if (!token.trim()) {
    return { ok: false, code: "missing_token" };
  }

  const parsed = parseSourceToken(token);
  if (!parsed) {
    return { ok: false, code: "invalid_format" };
  }

  const pepper =
    typeof params.pepper === "string" ? params.pepper.trim() : process.env.SALES_SOURCE_SECRET_PEPPER?.trim() || "";
  if (!pepper) {
    return { ok: false, code: "configuration_error" };
  }

  const lookup = await params.supabase
    .from("sales_sources")
    .select("id, tenant_id, source_type, provider, status, health_status, secret_hash")
    .eq("token_lookup_key", parsed.lookupKey)
    .maybeSingle<SalesSourceLookupRow>();

  if (lookup.error) {
    return { ok: false, code: "lookup_failed" };
  }

  if (!lookup.data) {
    return { ok: false, code: "source_not_found" };
  }

  if (lookup.data.status === "inactive") {
    return { ok: false, code: "source_inactive" };
  }

  if (lookup.data.status === "revoked") {
    return { ok: false, code: "source_revoked" };
  }

  if (lookup.data.status !== "active" || !lookup.data.secret_hash) {
    return { ok: false, code: "token_invalid" };
  }

  const expectedHash = createHmac("sha256", pepper).update(parsed.secret).digest("hex");
  if (!constantTimeHashEquals(lookup.data.secret_hash, expectedHash)) {
    return { ok: false, code: "token_invalid" };
  }

  return {
    ok: true,
    source: {
      id: lookup.data.id,
      tenant_id: lookup.data.tenant_id,
      source_type: lookup.data.source_type,
      provider: lookup.data.provider,
      status: lookup.data.status,
      health_status: lookup.data.health_status,
    },
  };
}
