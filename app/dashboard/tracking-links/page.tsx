"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type TrackingLinkRow = {
  id: string;
  slug: string;
  name: string;
  destination_type: "whatsapp" | "url";
  destination_url: string | null;
  phone_number: string | null;
  utm_campaign: string | null;
  active: boolean;
  created_at: string;
  public_tracking_url: string;
};

type TrackingLinksResponse = {
  links?: TrackingLinkRow[];
  error?: string;
};

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function destinationLabel(row: TrackingLinkRow): string {
  if (row.destination_type === "whatsapp") {
    return row.phone_number || "WhatsApp";
  }

  return row.destination_url || "URL";
}

export default function TrackingLinksPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [links, setLinks] = useState<TrackingLinkRow[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setLinks([]);
        setErrorMessage("Sessao expirada. Faca login novamente.");
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok) {
        setLinks([]);
        setErrorMessage(payload?.error || "Erro ao carregar links");
        return;
      }

      setLinks(Array.isArray(payload?.links) ? payload.links : []);
    } catch {
      setLinks([]);
      setErrorMessage("Erro ao carregar links");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadLinks();
  }, [loadLinks]);

  const copyPublicUrl = useCallback(async (id: string, publicUrl: string) => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-slate-400">Produto</p>
            <h1 className="mt-1 text-3xl font-bold">Tracking Links</h1>
          </div>

          <Link
            href="/dashboard/tracking-links/new"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
          >
            Novo link
          </Link>
        </header>

        {loading ? (
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 md:p-6">
            <div className="mb-4 h-5 w-52 animate-pulse rounded bg-slate-800" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded bg-slate-800/80" />
              ))}
            </div>
          </section>
        ) : null}

        {!loading && errorMessage ? (
          <section className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-100">
            <p className="text-lg font-semibold">Erro ao carregar links</p>
            <p className="mt-2 text-sm text-red-200/90">{errorMessage}</p>
            <button
              onClick={loadLinks}
              className="mt-4 rounded-lg border border-red-300/40 px-4 py-2 text-sm font-medium text-red-100 hover:bg-red-500/10"
            >
              Tentar novamente
            </button>
          </section>
        ) : null}

        {!loading && !errorMessage && links.length === 0 ? (
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-slate-200">
            <p className="text-lg font-semibold">Nenhum link criado ainda</p>
            <p className="mt-2 text-sm text-slate-400">
              Crie seu primeiro link rastreavel para conectar campanha, conversa e venda.
            </p>
            <Link
              href="/dashboard/tracking-links/new"
              className="mt-5 inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
            >
              Criar primeiro link
            </Link>
          </section>
        ) : null}

        {!loading && !errorMessage && links.length > 0 ? (
          <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-900/70 text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Destino</th>
                    <th className="px-4 py-3">Campanha</th>
                    <th className="px-4 py-3">Criado</th>
                    <th className="px-4 py-3 text-right">Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {links.map((row) => (
                    <tr key={row.id} className="border-b border-slate-800 last:border-b-0">
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/tracking-links/${row.id}`}
                          className="font-medium text-white hover:text-emerald-300"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                            row.active
                              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                              : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                          }`}
                        >
                          {row.active ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="max-w-[280px] truncate px-4 py-3 text-slate-200">
                        {destinationLabel(row)}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{row.utm_campaign || "-"}</td>
                      <td className="px-4 py-3 text-slate-300">{formatDate(row.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => copyPublicUrl(row.id, row.public_tracking_url)}
                            className="rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
                          >
                            {copiedId === row.id ? "Copiado!" : "Copiar URL"}
                          </button>
                          <Link
                            href={`/dashboard/tracking-links/${row.id}`}
                            className="rounded-md border border-emerald-400/40 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/10"
                          >
                            Detalhe
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
