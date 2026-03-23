"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";

type TrackingLinkItem = {
  id: string;
  name: string | null;
  slug: string | null;
  active: boolean | null;
  destination_type: string | null;
  phone_number: string | null;
  destination_url: string | null;
  prefill_message: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  ad_account_id: string | null;
  campaign_id: string | null;
  adset_id: string | null;
  ad_id: string | null;
  created_at: string | null;
  public_tracking_url: string | null;
};

type TrackingLinksResponse = {
  items?: TrackingLinkItem[];
  error?: string;
};

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatDestination(item: TrackingLinkItem): string {
  if (item.destination_type === "whatsapp") {
    return item.phone_number ? `WhatsApp · ${item.phone_number}` : "WhatsApp";
  }

  return item.destination_url || "URL";
}

function exampleMessage(prefillMessage: string | null): string {
  if (!prefillMessage) {
    return "Olá! Vim pelo anúncio. [ref: XXXXXXX]";
  }

  if (prefillMessage.includes("{ref}")) {
    return prefillMessage.replace(/\{ref\}/g, "XXXXXXX");
  }

  return `${prefillMessage} [ref: XXXXXXX]`;
}

export default function TrackingLinkDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<TrackingLinkItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch("/api/tracking-links", {
          method: "GET",
          cache: "no-store",
        });

        const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

        if (!response.ok) {
          if (!active) return;
          setItem(null);
          setErrorMessage(payload?.error || "Não foi possível carregar este tracking link.");
          return;
        }

        const items = Array.isArray(payload?.items) ? payload.items : [];
        const found = items.find((entry) => entry.id === id) || null;

        if (!active) return;

        if (!found) {
          setItem(null);
          setErrorMessage("Tracking link não encontrado.");
          return;
        }

        setItem(found);
      } catch {
        if (!active) return;
        setItem(null);
        setErrorMessage("Erro de conexão ao carregar o tracking link.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [id]);

  const destinationPreview = useMemo(() => {
    if (!item) return "—";

    if (item.destination_type === "whatsapp") {
      return item.phone_number
        ? `https://wa.me/${item.phone_number.replace(/\D/g, "")}`
        : "WhatsApp não configurado";
    }

    return item.destination_url || "URL não configurada";
  }, [item]);

  async function handleCopy(value: string | null, key: string) {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMessage("Não foi possível copiar o conteúdo.");
    }
  }

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Tracking Link
              </p>
              <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
                {loading ? "Carregando..." : item?.name || "Detalhe do link"}
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-slate-300 sm:text-base">
                Veja os dados desta origem rastreável, copie a URL pública e acompanhe a base que
                vai alimentar o radar.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links"
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
              >
                Voltar para lista
              </Link>
              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Criar novo link
              </Link>
            </div>
          </div>

          {errorMessage ? (
            <div className="mt-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
              {errorMessage}
            </div>
          ) : null}

          {loading ? (
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-300">
              Carregando detalhes do tracking link...
            </div>
          ) : null}

          {!loading && item ? (
            <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="space-y-6">
                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        Identificação
                      </p>
                      <h2 className="mt-2 text-xl font-semibold text-white">
                        {item.name || "Link sem nome"}
                      </h2>
                      <p className="mt-2 text-sm text-slate-400">
                        Criado em {formatDate(item.created_at)}
                      </p>
                    </div>

                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                        item.active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-slate-500/15 text-slate-300"
                      }`}
                    >
                      {item.active ? "Ativo" : "Inativo"}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        ID interno
                      </p>
                      <p className="mt-2 break-all text-sm text-white">{item.id}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        Slug
                      </p>
                      <p className="mt-2 break-all text-sm text-white">{item.slug || "—"}</p>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    URL pública
                  </p>
                  <p className="mt-3 break-all text-sm text-white">
                    {item.public_tracking_url || "URL pública não disponível"}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.public_tracking_url, "public")}
                      className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                    >
                      {copiedKey === "public" ? "Copiado" : "Copiar link"}
                    </button>

                    {item.public_tracking_url ? (
                      <a
                        href={item.public_tracking_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                      >
                        Abrir link
                      </a>
                    ) : null}
                  </div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Destino</p>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        Tipo
                      </p>
                      <p className="mt-2 text-sm text-white">
                        {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        Destino final
                      </p>
                      <p className="mt-2 break-all text-sm text-white">{formatDestination(item)}</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/60 p-4">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                      Preview de saída
                    </p>
                    <p className="mt-2 break-all text-sm text-white">{destinationPreview}</p>

                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => handleCopy(destinationPreview, "destination")}
                        className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                      >
                        {copiedKey === "destination" ? "Copiado" : "Copiar destino"}
                      </button>
                    </div>
                  </div>

                  {item.destination_type === "whatsapp" ? (
                    <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        Exemplo da mensagem
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-white">
                        {exampleMessage(item.prefill_message)}
                      </p>
                    </div>
                  ) : null}
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Campanha</p>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        utm_source
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_source || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        utm_medium
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_medium || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        utm_campaign
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_campaign || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        utm_content
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_content || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        utm_term
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_term || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        campaign_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.campaign_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        adset_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.adset_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        ad_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">{item.ad_id || "—"}</p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 md:col-span-2">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                        ad_account_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.ad_account_id || "—"}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              <div className="space-y-6">
                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    Resumo rápido
                  </p>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Nome</p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {item.name || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Destino</p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {formatDestination(item)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Campanha principal</p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {item.utm_campaign || "Sem campanha"}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    Métricas
                  </p>
                  <p className="mt-2 text-sm text-slate-300">
                    Esse espaço fica pronto para receber cliques, conversas e vendas ligadas a esta
                    origem.
                  </p>

                  <div className="mt-4 grid gap-3">
                    <div className="rounded-xl border border-dashed border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Cliques</p>
                      <p className="mt-1 text-lg font-semibold text-white">Em breve</p>
                    </div>

                    <div className="rounded-xl border border-dashed border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Conversas</p>
                      <p className="mt-1 text-lg font-semibold text-white">Em breve</p>
                    </div>

                    <div className="rounded-xl border border-dashed border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Vendas</p>
                      <p className="mt-1 text-lg font-semibold text-white">Em breve</p>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-5">
                  <p className="text-sm font-semibold text-cyan-200">Por que isso importa</p>
                  <p className="mt-2 text-sm text-slate-100">
                    Cada link vira uma origem clara no sistema. É isso que depois permite ligar
                    clique, conversa e venda ao que realmente merece investimento.
                  </p>
                </section>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}