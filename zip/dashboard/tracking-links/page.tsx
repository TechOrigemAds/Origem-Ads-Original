"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";

type TrackingLinkItem = {
  id: string;
  name: string | null;
  slug: string | null;
  active: boolean | null;
  destination_type: string | null;
  phone_number: string | null;
  destination_url: string | null;
  utm_campaign: string | null;
  created_at: string | null;
  public_tracking_url: string | null;
};

type TrackingLinksResponse = {
  items?: TrackingLinkItem[];
  error?: string;
};

function formatDate(value: string | null): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function destinationLabel(item: TrackingLinkItem): string {
  if (item.destination_type === "whatsapp") {
    return item.phone_number ? `WhatsApp · ${item.phone_number}` : "WhatsApp";
  }

  return item.destination_url || "URL";
}

export default function DashboardTrackingLinksPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<TrackingLinkItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadTrackingLinks = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/tracking-links", {
        method: "GET",
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok) {
        setItems([]);
        setErrorMessage(payload?.error || "Falha ao carregar tracking links.");
        return;
      }

      setItems(Array.isArray(payload?.items) ? payload.items : []);
    } catch {
      setItems([]);
      setErrorMessage("Erro de conexão ao carregar tracking links.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrackingLinks();
  }, [loadTrackingLinks]);

  async function handleCopy(item: TrackingLinkItem) {
    if (!item.public_tracking_url) {
      return;
    }

    try {
      await navigator.clipboard.writeText(item.public_tracking_url);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setErrorMessage("Não foi possível copiar o link.");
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
                Tracking Links
              </p>
              <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
                Veja o que está alimentando o radar
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-slate-300 sm:text-base">
                Cada link representa uma origem rastreável. É por aqui que o Origem Ads entende
                de onde vieram suas conversas e quais campanhas merecem continuar, ajustar ou parar.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
              >
                Voltar ao dashboard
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
              Carregando tracking links...
            </div>
          ) : null}

          {!loading && items.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-lg font-semibold text-white">Você ainda não tem links</p>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Crie o primeiro agora para começar a acompanhar de onde vêm suas conversas e
                alimentar o radar com sinais reais.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  Criar primeiro link
                </Link>
                <Link
                  href="/help"
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                >
                  Ver ajuda
                </Link>
              </div>
            </div>
          ) : null}

          {!loading && items.length > 0 ? (
            <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              <div className="grid grid-cols-[1.3fr_0.9fr_0.9fr_0.8fr_1fr] gap-4 border-b border-white/10 px-5 py-4 text-xs uppercase tracking-[0.14em] text-slate-400 max-md:hidden">
                <div>Link</div>
                <div>Destino</div>
                <div>Campanha</div>
                <div>Status</div>
                <div>Ações</div>
              </div>

              <div className="divide-y divide-white/10">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="grid gap-4 px-5 py-4 md:grid-cols-[1.3fr_0.9fr_0.9fr_0.8fr_1fr] md:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {item.name || "Link sem nome"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.public_tracking_url || item.slug || "Sem URL pública"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Criado em {formatDate(item.created_at)}
                      </p>
                    </div>

                    <div className="text-sm text-slate-200">
                      {destinationLabel(item)}
                    </div>

                    <div className="text-sm text-slate-300">
                      {item.utm_campaign || "Sem campanha"}
                    </div>

                    <div>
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

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white"
                      >
                        {copiedId === item.id ? "Copiado" : "Copiar"}
                      </button>

                      {item.public_tracking_url ? (
                        <a
                          href={item.public_tracking_url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-950"
                        >
                          Abrir
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}