import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

function verifyShopifyHmac(rawBody: string, hmac: string, secret: string) {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") || "shopify";
  const token = url.searchParams.get("token");

  // Caminho enterprise: Shopify com HMAC
  if (provider === "shopify") {
    const rawBody = await req.text();
    const hmac = req.headers.get("x-shopify-hmac-sha256");
    const shopDomain = req.headers.get("x-shopify-shop-domain");

    if (!hmac || !shopDomain) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("*")
      .eq("store_domain", shopDomain)
      .single();

    if (tenantError || !tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const valid = verifyShopifyHmac(rawBody, hmac, tenant.webhook_secret);

    if (!valid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const revenue = parseFloat(body.total_price || "0");
    const externalId = body.id ? String(body.id) : null;

    // Registrar no event store
    await supabase.from("tracking_events").insert({
      tenant_id: tenant.id,
      event_type: "sale",
      revenue,
      external_id: externalId,
      provider: "shopify",
      raw_payload: body,
    });

    // Registrar na tabela de vendas reforçada
    if (externalId) {
      await supabase.from("sales").insert({
        tenant_id: tenant.id,
        value: revenue,
        refund_amount: 0,
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        revenue,
        external_id: externalId,
        provider: "shopify",
        raw_payload: body,
      });
    }

    // Enfileirar job de decisão por tenant
    await supabase.rpc("enqueue_decision_job", {
      p_tenant_id: tenant.id,
    });

    return NextResponse.json({ ok: true });
  }

  // Módulos multiplataforma usando token de tenant (Nuvemshop, Loja Integrada, Hotmart, etc.)
  if (provider === "nuvemshop" || provider === "lojaintegrada" || provider === "hotmart") {
    if (!token) {
      return NextResponse.json({ error: "Token de tenant ausente." }, { status: 401 });
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("*")
      .eq("webhook_secret", token)
      .single();

    if (tenantError || !tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    let revenue = 0;
    let externalId: string | null = null;

    if (provider === "nuvemshop") {
      externalId = body.id ? String(body.id) : null;
      revenue = parseFloat(body.total || body.total_price || "0");
    } else if (provider === "lojaintegrada") {
      externalId = body.id ? String(body.id) : null;
      revenue = parseFloat(body.total || body.valor_total || "0");
    } else if (provider === "hotmart") {
      const purchase = body.purchase || body.data?.purchase || body;
      externalId =
        (body.transaction || body.transaction_id || purchase?.transaction || purchase?.id) ?? null;
      revenue = parseFloat(
        purchase?.price || purchase?.full_price || purchase?.value || "0"
      );
    }

    await supabase.from("tracking_events").insert({
      tenant_id: tenant.id,
      event_type: "sale",
      revenue,
      external_id: externalId,
      provider,
      raw_payload: body,
    });

    if (externalId) {
      await supabase.from("sales").insert({
        tenant_id: tenant.id,
        value: revenue,
        refund_amount: 0,
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        revenue,
        external_id: externalId,
        provider,
        raw_payload: body,
      });
    }

    await supabase.rpc("enqueue_decision_job", {
      p_tenant_id: tenant.id,
    });

    return NextResponse.json({ ok: true });
  }

  // Fallback genérico: modo antigo baseado em tracking_id + attribute_sale
  try {
    const json = await req.json();
    const { tracking_id, revenue, unique_external_id, metadata } = json as {
      tracking_id?: string;
      revenue: number;
      unique_external_id?: string;
      metadata?: Record<string, any>;
    };

    if (!tracking_id) {
      return NextResponse.json(
        { error: "tracking_id é obrigatório para atribuir venda." },
        { status: 400 }
      );
    }

    if (revenue == null || Number.isNaN(Number(revenue))) {
      return NextResponse.json(
        { error: "revenue numérico é obrigatório." },
        { status: 400 }
      );
    }

    const { error: fnError } = await supabase.rpc("attribute_sale", {
      p_tracking_id: tracking_id,
      p_revenue: Number(revenue),
      p_unique_external_id: unique_external_id ?? null,
      p_metadata: metadata ?? null,
    });

    if (fnError) {
      return NextResponse.json(
        { error: "Falha ao atribuir venda.", details: fnError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
}

