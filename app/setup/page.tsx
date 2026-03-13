"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import { getPlanLabel, normalizePlan, type SurfacePlan } from "@/lib/auth-redirect";
import { trackFunnelEvent } from "@/lib/funnel";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type TenantRow = {
  id: string;
  webhook_secret: string | null;
  platform: string | null;
  store_domain: string | null;
};

type SetupState = {
  loading: boolean;
  isAuthenticated: boolean;
  tenant: TenantRow | null;
  error: string | null;
};

type InsightCard = {
  ad_id: string;
  ad_name: string | null;
  roas_30d: number;
  total_sales: number;
  decision: string;
  confidence: string;
};

type FirstInsightState = {
  loading: boolean;
  cards: InsightCard[];
  error: string | null;
};

const APP_DOMAIN = process.env.NEXT_PUBLIC_APP_DOMAIN || "";

export default function SetupPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [state, setState] = useState<SetupState>({
    loading: true,
    isAuthenticated: false,
    tenant: null,
    error: null,
  });
  const [firstInsight, setFirstInsight] = useState<FirstInsightState>({
    loading: true,
    cards: [],
    error: null,
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedPlan = useMemo<SurfacePlan | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }

    const params = new URLSearchParams(window.location.search);
    const plan = params.get("plan");

    return normalizePlan(plan);
  }, []);

  const selectedPlanLabel = getPlanLabel(selectedPlan);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const onboarding = params.get("onboarding");

    if (onboarding === "connect-ads") {
      trackFunnelEvent("onboarding_started", {
        source: "setup_page",
        plan: selectedPlan ?? "none",
      });
    }
  }, [selectedPlan]);

  useEffect(() => {
    let isActive = true;

    async function loadFirstInsight(accessToken: string) {
      setFirstInsight({ loading: true, cards: [], error: null });

      try {
        const response = await fetch("/api/dashboard", {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        const payload = (await response.json().catch(() => null)) as { cards?: InsightCard[] } | null;

        if (!response.ok) {
          if (isActive) {
            setFirstInsight({
              loading: false,
              cards: [],
              error: "Nao foi possivel carregar o primeiro insight agora.",
            });
          }

          return;
        }

        const cards = Array.isArray(payload?.cards) ? payload.cards : [];

        if (isActive) {
          const burningCount = cards.filter((card) => card.decision?.toUpperCase() === "REDUCE").length;

          setFirstInsight({
            loading: false,
            cards,
            error: null,
          });

          trackFunnelEvent("first_insight_seen", {
            source: "setup_page",
            burning_count: burningCount,
          });
        }
      } catch {
        if (isActive) {
          setFirstInsight({
            loading: false,
            cards: [],
            error: "Falha de conexao ao buscar o primeiro insight.",
          });
        }
      }
    }

    async function loadTenant() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session) {
          if (isActive) {
            setState({
              loading: false,
              isAuthenticated: false,
              tenant: null,
              error: null,
            });
            setFirstInsight({ loading: false, cards: [], error: null });
          }
          return;
        }

        const { data: tenantId, error: tenantIdError } = await supabase.rpc("get_user_tenant");

        if (tenantIdError || !tenantId) {
          if (isActive) {
            setState({
              loading: false,
              isAuthenticated: true,
              tenant: null,
              error: "Usuario sem tenant vinculado. Execute o onboarding inicial.",
            });
            setFirstInsight({ loading: false, cards: [], error: null });
          }
          return;
        }

        const { data: tenant, error: tenantError } = await supabase
          .from("tenants")
          .select("id, webhook_secret, platform, store_domain")
          .eq("id", tenantId)
          .single();

        if (tenantError || !tenant) {
          if (isActive) {
            setState({
              loading: false,
              isAuthenticated: true,
              tenant: null,
              error: "Tenant nao encontrado para sua sessao.",
            });
            setFirstInsight({ loading: false, cards: [], error: null });
          }
          return;
        }

        if (isActive) {
          setState({
            loading: false,
            isAuthenticated: true,
            tenant: tenant as TenantRow,
            error: null,
          });
        }

        await loadFirstInsight(session.access_token);
      } catch {
        if (isActive) {
          setState({
            loading: false,
            isAuthenticated: false,
            tenant: null,
            error: "Falha ao carregar dados de configuracao.",
          });
          setFirstInsight({ loading: false, cards: [], error: null });
        }
      }
    }

    loadTenant();

    return () => {
      isActive = false;
    };
  }, [supabase]);

  function handleCopy(key: string, value: string) {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1200);
    });
  }

  const appBase = useMemo(() => {
    return APP_DOMAIN && APP_DOMAIN.length > 0 ? `https://${APP_DOMAIN}` : "";
  }, []);

  const effectiveTenantId = state.tenant?.id ?? "TENANT_ID_AQUI";
  const secretToken = state.tenant?.webhook_secret ?? "WEBHOOK_SECRET_AQUI";

  const pixelSnippet = `<script>\n(function(w,d,s,u,o){\n  w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};\n  var js=d.createElement(s);js.async=1;js.src=u;\n  var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(js,f);\n})(window,document,'script','${appBase || ""}/pixel.js','op');\nop('init','${effectiveTenantId}');\n</script>`;

  const webhookShopify = `${appBase || ""}/api/webhooks/sale?provider=shopify`;
  const webhookNuvemshop = `${appBase || ""}/api/webhooks/sale?provider=nuvemshop&token=${secretToken}`;
  const webhookLojaIntegrada = `${appBase || ""}/api/webhooks/sale?provider=lojaintegrada&token=${secretToken}`;
  const webhookHotmart = `${appBase || ""}/api/webhooks/sale?provider=hotmart&token=${secretToken}`;

  const burningAds = firstInsight.cards
    .filter((card) => card.decision?.toUpperCase() === "REDUCE")
    .slice(0, 3);

  if (state.loading) {
    return (
      <main className="min-h-screen bg-[#050b18] px-6 py-10 text-slate-200">
        <div className="mx-auto max-w-5xl">
          <ProductNav />
          <div>Carregando onboarding...</div>
        </div>
      </main>
    );
  }

  if (!state.isAuthenticated) {
    return (
      <main className="min-h-screen bg-[#050b18] px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-5xl">
          <ProductNav />
          <div className="mx-auto max-w-2xl rounded-xl border border-amber-400/30 bg-amber-500/10 p-6">
            <h1 className="text-2xl font-semibold text-amber-200">Login necessario</h1>
            <p className="mt-2 text-amber-100">Faca login para continuar o onboarding de ativacao.</p>
            <Link href="/login?next=/setup" className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-slate-900">
              Ir para login
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050b18] px-6 py-10 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(59,130,246,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.04)_1px,transparent_1px)] [background-size:58px_58px]"
      />

      <div className="relative z-10 mx-auto max-w-5xl">
        <ProductNav />

        <header className="mb-8 rounded-2xl border border-blue-400/25 bg-blue-500/10 p-6">
          <p className="text-xs uppercase tracking-[0.1em] text-blue-200">Onboarding de ativacao</p>
          <h1 className="mt-2 text-3xl font-bold">Conecte Ads e desbloqueie sua primeira decisao</h1>
          <p className="mt-2 text-sm text-slate-300">
            Objetivo deste fluxo: mostrar rapidamente quais anuncios escalar e quais pausar com
            explicacao e confianca.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <StepPill label="Conta criada" active />
            <StepPill label="Pixel conectado" active={Boolean(state.tenant)} />
            <StepPill label="Webhook ativo" active={Boolean(state.tenant)} />
            <StepPill label="Primeiro insight" active={!firstInsight.loading && !firstInsight.error} />
          </div>
        </header>

        {selectedPlan && selectedPlanLabel ? (
          <div className="mb-6 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-4 text-cyan-100">
            Plano selecionado: <strong>{selectedPlanLabel}</strong>. Termine a ativação para abrir sua
            primeira leitura e revisar o plano com calma depois.
          </div>
        ) : null}

        {state.error ? (
          <div className="mb-6 rounded-xl border border-red-400/35 bg-red-500/10 p-4 text-red-200">
            {state.error}
          </div>
        ) : null}

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">1. Pixel da loja</h2>
              <button
                onClick={() => handleCopy("pixel", pixelSnippet)}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-200"
              >
                {copiedKey === "pixel" ? "Copiado" : "Copiar snippet"}
              </button>
            </div>
            <p className="mb-4 text-sm text-slate-300">Cole este codigo no head do tema da sua loja.</p>
            <pre className="overflow-x-auto rounded-lg bg-[#0b1220] p-4 text-xs text-slate-100">
              {pixelSnippet}
            </pre>
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-700/80 bg-slate-900/80 p-6">
            <h2 className="text-lg font-semibold">2. Webhook de vendas</h2>

            <WebhookCard
              copyKey="shopify"
              copiedKey={copiedKey}
              onCopy={handleCopy}
              title="Shopify"
              description="Settings > Notifications > Webhooks (Order paid)."
              url={webhookShopify}
            />

            <WebhookCard
              copyKey="nuvemshop"
              copiedKey={copiedKey}
              onCopy={handleCopy}
              title="Nuvemshop"
              description="Configuracoes > Eventos/Webhooks (pedido pago)."
              url={webhookNuvemshop}
            />

            <WebhookCard
              copyKey="lojaintegrada"
              copiedKey={copiedKey}
              onCopy={handleCopy}
              title="Loja Integrada"
              description="Configuracoes > Webhooks/Integracoes (pedido pago)."
              url={webhookLojaIntegrada}
            />

            <WebhookCard
              copyKey="hotmart"
              copiedKey={copiedKey}
              onCopy={handleCopy}
              title="Hotmart"
              description="Ferramentas > Webhooks/Postback (venda aprovada)."
              url={webhookHotmart}
            />
          </section>

          <section className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-6">
            <h2 className="text-lg font-semibold">3. First Insight Moment</h2>

            {firstInsight.loading ? (
              <p className="mt-3 text-sm text-slate-300">Analisando campanhas para gerar a primeira decisao...</p>
            ) : firstInsight.error ? (
              <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                {firstInsight.error}
              </p>
            ) : burningAds.length > 0 ? (
              <div className="mt-4">
                <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-4 text-red-100">
                  <p className="text-sm uppercase tracking-[0.08em]">Alerta de risco</p>
                  <p className="mt-1 text-xl font-bold">
                    {burningAds.length} anuncio(s) estao queimando dinheiro.
                  </p>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {burningAds.map((card) => (
                    <article key={card.ad_id} className="rounded-xl border border-red-400/20 bg-red-500/5 p-4">
                      <p className="text-sm font-semibold text-white">{card.ad_name ?? `Ad ${card.ad_id.slice(0, 8)}`}</p>
                      <p className="mt-1 text-xs text-red-200">ROI {card.roas_30d.toFixed(2)}x · {card.total_sales} vendas</p>
                      <p className="mt-2 text-xs text-slate-300">{getDecisionReason(card)}</p>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-4 text-emerald-100">
                Nenhum anuncio critico detectado agora. Continue alimentando dados para melhorar a confianca.
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-6">
            <h2 className="text-lg font-semibold text-white">4. Proxima acao recomendada</h2>
            <p className="mt-2 text-sm text-slate-200">
              Com pixel e webhook ativos, abra o dashboard para decidir rapido quais anuncios escalar, ajustar ou pausar.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/dashboard" className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950">
                Abrir dashboard de decisao
              </Link>
              <Link href="/pricing" className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white">
                Ver planos
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function WebhookCard({
  copyKey,
  copiedKey,
  onCopy,
  title,
  description,
  url,
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  title: string;
  description: string;
  url: string;
}) {
  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/70 p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-white">{title}</h3>
          <p className="text-xs text-slate-400">{description}</p>
        </div>
        <button
          onClick={() => onCopy(copyKey, url)}
          className="rounded-lg border border-slate-600 px-2.5 py-1 text-[11px] text-slate-200"
        >
          {copiedKey === copyKey ? "Copiado" : "Copiar"}
        </button>
      </div>
      <div className="break-all rounded-lg bg-slate-900 px-3 py-2 text-sm text-slate-200">{url}</div>
    </div>
  );
}

function StepPill({ label, active }: { label: string; active: boolean }) {
  return (
    <div
      className={`rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] ${
        active
          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
          : "border-slate-600 bg-slate-900/60 text-slate-400"
      }`}
    >
      {label}
    </div>
  );
}

function getDecisionReason(card: InsightCard): string {
  if (card.roas_30d >= 2.5 && card.total_sales >= 8) {
    return "Performance consistente com potencial de escala.";
  }

  if (card.roas_30d >= 1.2) {
    return "Margem limitada; ajuste criativo e segmentacao antes de escalar.";
  }

  return "ROI baixo para o volume atual; recomendacao de pausa para proteger caixa.";
}
