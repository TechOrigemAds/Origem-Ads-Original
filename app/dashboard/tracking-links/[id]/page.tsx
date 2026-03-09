"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type DestinationType = "whatsapp" | "url";

type TrackingLinkDetail = {
  id: string;
  slug: string;
  name: string;
  destination_type: DestinationType;
  destination_url: string | null;
  phone_number: string | null;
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
  active: boolean;
  created_at: string | null;
  updated_at: string | null;
  public_tracking_url: string;
  error?: string;
};

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TrackingLinkDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [link, setLink] = useState<TrackingLinkDetail | null>(null);
  const [copied, setCopied] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const id = (params?.id || "").trim();

  const fetchAccessToken = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    return session?.access_token || null;
  }, [supabase]);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setErrorMessage("ID do link invalido.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const token = await fetchAccessToken();

      if (!token) {
        throw new Error("Sessao expirada. Faca login novamente.");
      }

      const response = await fetch(`/api/tracking-links/${id}`, {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinkDetail | null;

      if (!response.ok || !payload) {
        throw new Error(payload?.error || "Erro ao carregar detalhes do link.");
      }

      setLink(payload);
    } catch (error) {
      setLink(null);
      setErrorMessage(error instanceof Error ? error.message : "Erro ao carregar link.");
    } finally {
      setLoading(false);
    }
  }, [fetchAccessToken, id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const copyPublicUrl = async () => {
    if (!link?.public_tracking_url) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link.public_tracking_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const archiveLink = async () => {
    if (!id || !link) {
      return;
    }

    const confirmed = window.confirm("Arquivar este link? O historico de cliques sera preservado.");

    if (!confirmed) {
      return;
    }

    setArchiving(true);

    try {
      const token = await fetchAccessToken();

      if (!token) {
        throw new Error("Sessao expirada. Faca login novamente.");
      }

      const response = await fetch(`/api/tracking-links/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as { error?: string; active?: boolean } | null;

      if (!response.ok) {
        throw new Error(payload?.error || "Nao foi possivel arquivar o link.");
      }

      setLink((current) => (current ? { ...current, active: false } : current));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Falha ao arquivar link.");
    } finally {
      setArchiving(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
        <div className="mx-auto max-w-5xl space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="h-6 w-64 animate-pulse rounded bg-slate-800" />
          <div className="h-40 animate-pulse rounded bg-slate-800" />
        </div>
      </main>
    );
  }

  if (errorMessage || !link) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-100">
          <p className="text-lg font-semibold">Erro ao carregar link</p>
          <p className="mt-2 text-sm">{errorMessage || "Link nao encontrado."}</p>
          <div className="mt-4 flex gap-2">
            <button
              onClick={loadDetail}
              className="rounded-lg border border-red-300/40 px-4 py-2 text-sm font-medium"
            >
              Tentar novamente
            </button>
            <Link
              href="/dashboard/tracking-links"
              className="rounded-lg border border-red-300/40 px-4 py-2 text-sm font-medium"
            >
              Voltar
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-slate-400">Tracking Links</p>
            <h1 className="mt-1 text-3xl font-bold">{link.name}</h1>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => router.push(`/dashboard/tracking-links/new?edit_id=${link.id}`)}
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-100 hover:border-slate-400"
            >
              Editar
            </button>
            <button
              onClick={archiveLink}
              disabled={archiving || !link.active}
              className="rounded-lg border border-amber-500/50 px-4 py-2 text-sm text-amber-200 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {archiving ? "Arquivando..." : "Arquivar"}
            </button>
          </div>
        </header>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-[0.08em] text-slate-400">Status</span>
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                link.active
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                  : "border-amber-400/40 bg-amber-500/10 text-amber-200"
              }`}
            >
              {link.active ? "Ativo" : "Inativo"}
            </span>
          </div>

          <div className="mt-4">
            <p className="text-xs uppercase tracking-[0.08em] text-slate-400">URL publica</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={link.public_tracking_url}
                className="min-w-[280px] flex-1 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100"
              />
              <button
                onClick={copyPublicUrl}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-slate-500"
              >
                {copied ? "Copiado!" : "Copiar URL"}
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <InfoLine label="Slug" value={link.slug} />
            <InfoLine label="Destino" value={link.destination_type === "whatsapp" ? link.phone_number || "-" : link.destination_url || "-"} />
            <InfoLine label="UTM Campaign" value={link.utm_campaign || "-"} />
            <InfoLine label="UTM Source" value={link.utm_source || "-"} />
            <InfoLine label="Criado" value={formatDate(link.created_at)} />
            <InfoLine label="Atualizado" value={formatDate(link.updated_at)} />
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-lg font-semibold">Em breve: metricas de atribuicao</h2>
          <p className="mt-2 text-sm text-slate-400">
            Esta secao exibira cliques, conversas e vendas atribuiveis a este link.
          </p>
        </section>

        <Link
          href="/dashboard/tracking-links"
          className="inline-flex rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
        >
          Voltar para lista
        </Link>
      </div>
    </main>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2">
      <p className="text-[11px] uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1 break-all text-sm text-slate-100">{value}</p>
    </div>
  );
}
