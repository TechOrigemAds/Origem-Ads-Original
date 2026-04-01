"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type TrackingLinkItem = {
  id: string;
  name: string | null;
  slug: string | null;
  active: boolean | null;
  archived_at?: string | null;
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

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function isVisibleInMainList(item: TrackingLinkItem): boolean {
  return item.archived_at == null;
}

function canDeactivate(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

type TrackingLinksResponse = {
  items?: TrackingLinkItem[];
  error?: string;
};

type TrackingLinkPatchResponse = {
  item?: TrackingLinkItem;
  code?: string;
  limit?: number;
  error?: string;
};

type StatusFilter = "all" | "active" | "inactive";
type DestinationFilter = "all" | "whatsapp" | "url";

function formatDateTime(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(date);
}

function timeAgo(value: string | null): string {
  if (!value) return "Sem atividade";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sem atividade";

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(1, Math.round(diffMs / (1000 * 60)));

  if (diffMinutes < 60) return `há ${diffMinutes} min`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;

  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays} d`;

  const diffMonths = Math.round(diffDays / 30);
  return `há ${diffMonths} mês${diffMonths > 1 ? "es" : ""}`;
}

function destinationLabel(item: TrackingLinkItem): string {
  if (item.destination_type === "whatsapp") {
    return item.phone_number ? `WhatsApp · ${item.phone_number}` : "WhatsApp";
  }

  return item.destination_url || "URL externa";
}

function shortPublicPath(item: TrackingLinkItem): string {
  if (item.slug) return `/r/${item.slug}`;
  return item.public_tracking_url || "Sem URL pública";
}

function sourceLabel(item: TrackingLinkItem): string {
  if (item.utm_source?.trim()) return item.utm_source.trim();
  if (item.destination_type === "whatsapp") return "WhatsApp";
  return "Origem direta";
}

function campaignLabel(item: TrackingLinkItem): string {
  if (item.utm_campaign?.trim()) return item.utm_campaign.trim();
  if (item.campaign_id?.trim()) return `Campanha ${item.campaign_id.trim()}`;
  return "Sem campanha";
}

function hasBinding(item: TrackingLinkItem): boolean {
  return Boolean(
    item.utm_campaign?.trim() ||
      item.campaign_id?.trim() ||
      item.ad_id?.trim() ||
      item.adset_id?.trim()
  );
}

function hasDestination(item: TrackingLinkItem): boolean {
  if (item.destination_type === "whatsapp") {
    return Boolean(item.phone_number?.trim());
  }

  if (item.destination_type === "url") {
    return Boolean(item.destination_url?.trim());
  }

  return false;
}

function initialsFromName(value: string | null): string {
  const base = (value || "Origem").trim();
  const parts = base.split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) return "OR";

  return parts
    .map((part) => part.charAt(0).toUpperCase())
    .join("")
    .slice(0, 2);
}

function creativeSurfaceLabel(item: TrackingLinkItem): string {
  if (item.utm_medium?.trim()) return item.utm_medium.trim();
  if (item.destination_type === "whatsapp") return "Click to WhatsApp";
  return "Link rastreável";
}

function rowReadiness(item: TrackingLinkItem): {
  label: string;
  tone: "emerald" | "amber" | "slate";
} {
  if (item.active && hasDestination(item) && item.public_tracking_url) {
    return { label: "Pronta para rastrear", tone: "emerald" };
  }

  if (hasDestination(item)) {
    return { label: "Precisa ativar", tone: "amber" };
  }

  return { label: "Precisa completar", tone: "slate" };
}

function chipClasses(tone: "emerald" | "amber" | "slate" | "cyan") {
  if (tone === "emerald") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-300";
  }

  if (tone === "amber") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  }

  if (tone === "cyan") {
    return "border-cyan-300/20 bg-cyan-400/10 text-cyan-200";
  }

  return "border-white/10 bg-white/[0.04] text-slate-300";
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
        {value}
      </p>
      <p className="mt-2 text-sm text-slate-400">{hint}</p>
    </div>
  );
}

function FilterButton<T extends string>({
  value,
  current,
  onClick,
  children,
}: {
  value: T;
  current: T;
  onClick: (value: T) => void;
  children: React.ReactNode;
}) {
  const active = value === current;

  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      className={`rounded-xl border px-3 py-2 text-sm transition ${
        active
          ? "border-cyan-300/25 bg-cyan-400/10 text-cyan-100"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

export default function DashboardTrackingLinksPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<TrackingLinkItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [destinationFilter, setDestinationFilter] =
    useState<DestinationFilter>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const loadTrackingLinks = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setItems([]);
        setErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload =
        (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok) {
        setItems([]);
        setErrorMessage(payload?.error || "Falha ao carregar as origens.");
        return;
      }

      setItems(Array.isArray(payload?.items) ? payload.items : []);
    } catch {
      setItems([]);
      setErrorMessage("Erro de conexão ao carregar as origens.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadTrackingLinks();
  }, [loadTrackingLinks]);

  const visibleItems = useMemo(
    () => items.filter((item) => isVisibleInMainList(item)),
    [items]
  );

  const filteredItems = useMemo(() => {
    const normalized = search.trim().toLowerCase();

    return visibleItems.filter((item) => {
      const matchesSearch =
        normalized.length === 0 ||
        [
          item.name,
          item.slug,
          item.utm_source,
          item.utm_medium,
          item.utm_campaign,
          item.phone_number,
          item.destination_url,
          item.campaign_id,
          item.ad_id,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalized);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" ? item.active !== false : item.active === false);

      const matchesDestination =
        destinationFilter === "all" ||
        (destinationFilter === "whatsapp"
          ? item.destination_type === "whatsapp"
          : item.destination_type === "url");

      return matchesSearch && matchesStatus && matchesDestination;
    });
  }, [visibleItems, search, statusFilter, destinationFilter]);

  const summary = useMemo(() => {
    const total = visibleItems.length;
    const activeCount = visibleItems.filter((item) => isOperationalTrackingLink(item)).length;
    const whatsappCount = visibleItems.filter(
      (item) => item.destination_type === "whatsapp"
    ).length;
    const linkedCount = visibleItems.filter((item) => hasBinding(item)).length;

    return {
      total,
      activeCount,
      whatsappCount,
      linkedCount,
    };
  }, [visibleItems]);

  async function handleCopy(item: TrackingLinkItem) {
    if (!item.public_tracking_url) return;

    try {
      await navigator.clipboard.writeText(item.public_tracking_url);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setErrorMessage("Não foi possível copiar o link.");
    }
  }

  async function handleToggleActive(item: TrackingLinkItem) {
    const action = canDeactivate(item) ? "deactivate" : "reactivate";

    if (action === "deactivate") {
      const confirmed = window.confirm(
        "Ao desativar esta origem, um slot do seu plano será liberado para criar ou ativar outra. Deseja continuar?"
      );

      if (!confirmed) {
        return;
      }
    }

    setUpdatingId(item.id);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const response = await fetch(`/api/tracking-links/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action }),
      });

      const payload =
        (await response.json().catch(() => null)) as TrackingLinkPatchResponse | null;

      if (!response.ok) {
        if (payload?.code === "TRACKING_LINK_LIMIT_REACHED") {
          const limitLabel =
            typeof payload.limit === "number" && Number.isFinite(payload.limit)
              ? payload.limit
              : "o limite do seu plano";
          setErrorMessage(
            payload.error ||
              `Você atingiu ${limitLabel} links ativos no plano. Desative outra origem antes de reativar esta.`
          );
          return;
        }

        setErrorMessage(payload?.error || "NÃ£o foi possÃ­vel atualizar a origem.");
        return;
      }

      await loadTrackingLinks();
      setSuccessMessage(
        action === "deactivate"
          ? "Origem desativada com sucesso. Um slot foi liberado no seu plano."
          : "Origem reativada com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexÃ£o ao atualizar a origem.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-3xl border border-slate-800/80 bg-[radial-gradient(circle_at_top_right,_rgba(34,211,238,0.10),_transparent_28%),linear-gradient(180deg,_rgba(2,6,23,0.82)_0%,_rgba(2,6,23,0.68)_100%)] p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.22em] text-cyan-200">
                Tracking Links
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                O que está sendo rastreado
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
                Use esta library para gerenciar suas origens, copiar links públicos,
                identificar o que já está pronto para rastrear e abrir o dossiê de
                cada origem quando precisar de mais contexto.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  Criar nova origem
                </Link>

                <Link
                  href="/dashboard/radar"
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                >
                  Ver Radar
                </Link>
              </div>
            </div>

            <div className="grid w-full max-w-xl gap-3 sm:grid-cols-2">
              <StatCard
                label="Origens"
                value={String(summary.total)}
                hint="Total de links rastreáveis criados."
              />
              <StatCard
                label="Ativas"
                value={String(summary.activeCount)}
                hint="Prontas para continuar alimentando o produto."
              />
              <StatCard
                label="WhatsApp"
                value={String(summary.whatsappCount)}
                hint="Origens voltadas para conversa direta."
              />
              <StatCard
                label="Com vínculo"
                value={String(summary.linkedCount)}
                hint="Já conectadas a campanha, anúncio ou UTM."
              />
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_18px_50px_rgba(2,6,23,0.28)]">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_auto_auto] lg:items-end">
            <label className="block">
              <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Buscar origem
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Promo Maio, Instagram Bio, slug, campanha..."
                className="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/30"
              />
            </label>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Status
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                <FilterButton
                  value="all"
                  current={statusFilter}
                  onClick={setStatusFilter}
                >
                  Todos
                </FilterButton>
                <FilterButton
                  value="active"
                  current={statusFilter}
                  onClick={setStatusFilter}
                >
                  Ativos
                </FilterButton>
                <FilterButton
                  value="inactive"
                  current={statusFilter}
                  onClick={setStatusFilter}
                >
                  Inativos
                </FilterButton>
              </div>
            </div>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Destino
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                <FilterButton
                  value="all"
                  current={destinationFilter}
                  onClick={setDestinationFilter}
                >
                  Todos
                </FilterButton>
                <FilterButton
                  value="whatsapp"
                  current={destinationFilter}
                  onClick={setDestinationFilter}
                >
                  WhatsApp
                </FilterButton>
                <FilterButton
                  value="url"
                  current={destinationFilter}
                  onClick={setDestinationFilter}
                >
                  URL
                </FilterButton>
              </div>
            </div>
          </div>
        </section>

        {errorMessage ? (
          <div className="mt-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
            {errorMessage}
          </div>
        ) : null}

        {successMessage ? (
          <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            {successMessage}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-300">
            Carregando suas origens rastreáveis...
          </div>
        ) : null}

        {!loading && visibleItems.length === 0 ? (
          <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-8">
            <p className="text-lg font-semibold text-white">
              Você ainda não tem origens
            </p>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Crie o primeiro link agora para começar a organizar de onde vêm suas
              conversas e dar contexto real para o Radar.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Criar primeira origem
              </Link>
              <Link
                href="/help"
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
              >
                Ver ajuda
              </Link>
            </div>
          </section>
        ) : null}

        {!loading && visibleItems.length > 0 && filteredItems.length === 0 ? (
          <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-8">
            <p className="text-lg font-semibold text-white">
              Nenhuma origem encontrada
            </p>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Ajuste os filtros ou a busca para ver novamente suas origens.
            </p>
          </section>
        ) : null}

        {!loading && filteredItems.length > 0 ? (
          <>
            <section className="mt-6 hidden overflow-hidden rounded-3xl border border-white/10 bg-slate-950/70 shadow-[0_18px_50px_rgba(2,6,23,0.28)] lg:block">
              <div className="grid grid-cols-[1.5fr_0.95fr_0.9fr_0.75fr_0.95fr] gap-4 border-b border-white/10 px-5 py-4 text-[11px] uppercase tracking-[0.16em] text-slate-400">
                <div>Origem</div>
                <div>Destino</div>
                <div>Organização</div>
                <div>Status</div>
                <div>Ações</div>
              </div>

              <div className="divide-y divide-white/10">
                {filteredItems.map((item) => {
                  const readiness = rowReadiness(item);

                  return (
                    <article
                      key={item.id}
                      className="grid grid-cols-[1.5fr_0.95fr_0.9fr_0.75fr_0.95fr] gap-4 px-5 py-5"
                    >
                      <div className="flex gap-4">
                        <div className="flex h-20 w-20 shrink-0 flex-col justify-between rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.85)_0%,rgba(8,15,30,0.65)_100%)] p-3">
                          <span className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Criativo
                          </span>
                          <span className="text-xl font-semibold text-white">
                            {initialsFromName(item.name)}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {creativeSurfaceLabel(item)}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-base font-semibold text-white">
                              {item.name || "Origem sem nome"}
                            </p>

                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                item.destination_type === "whatsapp" ? "cyan" : "slate"
                              )}`}
                            >
                              {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                            </span>
                          </div>

                          <p className="mt-1 truncate font-mono text-xs text-slate-500">
                            {shortPublicPath(item)}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                hasBinding(item) ? "emerald" : "amber"
                              )}`}
                            >
                              {hasBinding(item) ? "Campanha vinculada" : "Sem vínculo ainda"}
                            </span>

                            <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300">
                              {sourceLabel(item)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-white">
                          {destinationLabel(item)}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          {item.destination_type === "whatsapp"
                            ? "Entrada orientada a conversa direta."
                            : "Redirecionamento para página externa."}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-white">
                          {campaignLabel(item)}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          Criada em {formatDate(item.created_at)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.ad_id ? `Ad ${item.ad_id}` : "Sem anúncio ligado"}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2">
                        <span
                          className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                            item.active !== false
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-slate-500/15 text-slate-300"
                          }`}
                        >
                          {item.active !== false ? "Ativa" : "Inativa"}
                        </span>

                        <span
                          className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-medium ${chipClasses(
                            readiness.tone
                          )}`}
                        >
                          {readiness.label}
                        </span>

                        <span className="text-xs text-slate-500">
                          {timeAgo(item.created_at)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2">
                        <Link
                          href={`/dashboard/tracking-links/${item.id}`}
                          className="rounded-xl bg-cyan-400 px-4 py-2 text-center text-sm font-semibold text-slate-950"
                        >
                          Abrir dossiê
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                        >
                          {copiedId === item.id ? "Link copiado" : "Copiar link"}
                        </button>

                        {item.public_tracking_url ? (
                          <a
                            href={item.public_tracking_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-center text-sm text-slate-300"
                          >
                            Abrir origem
                          </a>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          disabled={updatingId === item.id}
                          className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {updatingId === item.id
                            ? "Atualizando..."
                            : canDeactivate(item)
                              ? "Desativar origem"
                              : "Reativar origem"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="mt-6 grid gap-4 lg:hidden">
              {filteredItems.map((item) => {
                const readiness = rowReadiness(item);

                return (
                  <article
                    key={item.id}
                    className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-[0_18px_50px_rgba(2,6,23,0.25)]"
                  >
                    <div className="flex gap-4">
                      <div className="flex h-20 w-20 shrink-0 flex-col justify-between rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.85)_0%,rgba(8,15,30,0.65)_100%)] p-3">
                        <span className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                          Criativo
                        </span>
                        <span className="text-xl font-semibold text-white">
                          {initialsFromName(item.name)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {creativeSurfaceLabel(item)}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-lg font-semibold text-white">
                            {item.name || "Origem sem nome"}
                          </p>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                              item.destination_type === "whatsapp" ? "cyan" : "slate"
                            )}`}
                          >
                            {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                          </span>
                        </div>

                        <p className="mt-1 truncate font-mono text-xs text-slate-500">
                          {shortPublicPath(item)}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              item.active !== false
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-slate-500/15 text-slate-300"
                            }`}
                          >
                            {item.active !== false ? "Ativa" : "Inativa"}
                          </span>

                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${chipClasses(
                              readiness.tone
                            )}`}
                          >
                            {readiness.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                          Destino
                        </p>
                        <p className="mt-1 text-sm text-white">
                          {destinationLabel(item)}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                            Campanha
                          </p>
                          <p className="mt-1 text-sm text-white">
                            {campaignLabel(item)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                            Origem
                          </p>
                          <p className="mt-1 text-sm text-white">
                            {sourceLabel(item)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                            Criada em
                          </p>
                          <p className="mt-1 text-sm text-white">
                            {formatDate(item.created_at)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                            Vínculo
                          </p>
                          <p className="mt-1 text-sm text-white">
                            {hasBinding(item) ? "Vinculada" : "Pendente"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/tracking-links/${item.id}`}
                        className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                      >
                        Abrir dossiê
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                      >
                        {copiedId === item.id ? "Copiado" : "Copiar link"}
                      </button>

                      {item.public_tracking_url ? (
                        <a
                          href={item.public_tracking_url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-slate-300"
                        >
                          Abrir
                        </a>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        disabled={updatingId === item.id}
                        className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {updatingId === item.id
                          ? "Atualizando..."
                          : canDeactivate(item)
                            ? "Desativar origem"
                            : "Reativar origem"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
