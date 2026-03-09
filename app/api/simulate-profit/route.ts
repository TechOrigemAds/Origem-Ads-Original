import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

const DEFAULT_CTA_AMOUNT_BRL = 58;
const DEFAULT_PHONE_NUMBER = "5551999999999";

type SimulateProfitInput = {
  adId: string | number;
  proposed_spend: number;
};

type ProjectionRow = {
  projected_7d_profit: number | string | null;
  historical_spend: number | string | null;
};

function asFiniteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeAdId(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return null;
  }

  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
}

async function simulateProfit(input: SimulateProfitInput) {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuracao de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("ad_profit_projection")
    .select("projected_7d_profit, historical_spend")
    .eq("ad_id", input.adId)
    .single<ProjectionRow>();

  if (error || !data) {
    return NextResponse.json(
      { error: "Projecao de lucro nao encontrada para o anuncio informado." },
      { status: 404 }
    );
  }

  const projected7dProfit = asFiniteNumber(data.projected_7d_profit);
  const historicalSpend = asFiniteNumber(data.historical_spend);

  if (projected7dProfit === null || historicalSpend === null || historicalSpend <= 0) {
    return NextResponse.json(
      { error: "Dados invalidos em ad_profit_projection para este anuncio." },
      { status: 422 }
    );
  }

  const scaleFactor = input.proposed_spend / historicalSpend;
  const profit7d = Math.round(projected7dProfit * scaleFactor);
  const convs = Math.round(input.proposed_spend / 20);
  const roas = 2.9;
  const refCode = `KU11O0-${Date.now().toString(36)}`;

  const digits = (process.env.SIMULATOR_WHATSAPP_PHONE || process.env.NEXT_PUBLIC_WHATSAPP_PHONE || DEFAULT_PHONE_NUMBER)
    .replace(/\D/g, "")
    .trim();
  const phone = digits.length > 0 ? digits : DEFAULT_PHONE_NUMBER;
  const whatsappUrl = new URL(`https://wa.me/${phone}`);
  whatsappUrl.searchParams.set("text", `Ola! Quero saber mais sobre a oferta de R$58. [ref: ${refCode}]`);

  return NextResponse.json({
    profit_7d: profit7d,
    convs_expected: convs,
    max_daily: Math.round(input.proposed_spend / 7),
    roas_projected: roas,
    confidence: 0.92,
    ref_code: refCode,
    // Compatibilidade com a primeira versao do simulador live.
    projected_profit: profit7d,
    expected_conversions: convs,
    roas,
    cta_amount_brl: DEFAULT_CTA_AMOUNT_BRL,
    whatsapp_url: whatsappUrl.toString(),
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { adId?: unknown; proposed_spend?: unknown }
    | null;

  const adId = normalizeAdId(body?.adId);
  const proposedSpend = asFiniteNumber(body?.proposed_spend);

  if (adId === null) {
    return NextResponse.json({ error: "adId obrigatorio." }, { status: 400 });
  }

  if (proposedSpend === null || proposedSpend <= 0) {
    return NextResponse.json({ error: "proposed_spend invalido." }, { status: 400 });
  }

  return simulateProfit({ adId, proposed_spend: proposedSpend });
}

// Compatibilidade temporaria para o fluxo live ja existente em /dashboard/[adId].
export async function GET(request: Request) {
  const url = new URL(request.url);
  const adId = normalizeAdId(url.searchParams.get("adId"));
  const proposedSpend = asFiniteNumber(url.searchParams.get("spend"));

  if (adId === null) {
    return NextResponse.json({ error: "adId obrigatorio." }, { status: 400 });
  }

  if (proposedSpend === null || proposedSpend <= 0) {
    return NextResponse.json({ error: "spend invalido." }, { status: 400 });
  }

  return simulateProfit({ adId, proposed_spend: proposedSpend });
}
