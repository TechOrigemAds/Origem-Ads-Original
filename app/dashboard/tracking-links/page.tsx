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

type StatusFilter = "all" | "active" | "inactive" | "ready";
type DestinationFilter = "all" | "whatsapp" | "url";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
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

function isReadyForReading(item: TrackingLinkItem): boolean {
  return (
    isOperationalTrackingLink(item) &&
    Boolean(item.public_tracking_url) &&
    hasDestination(item) &&
    hasBinding(item)
  );
}

function initialsFromName(value: string | null): string {
  const base = (value || "Link").trim();
  const parts = base.split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "LI";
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
  if (isReadyForReading(item)) {
    return { label: "Pronto para leitura", tone: "emerald" };
  }

  if (
    isOperationalTrackingLink(item) &&
    hasDestination(item) &&
    item.public_tracking_url
  ) {
    return { label: "Coletando sinais", tone: "amber" };
  }

  return { label: "Precisa completar", tone: "slate" };
}

function chipClasses(tone: "emerald" | "amber" | "slate" | "gold") {
  if (tone === "emerald") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-300";
  }
  if (tone === "amber") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  }
  if (tone === "gold") {
    return "border-[#7B5D1D]/60 bg-[#FFB800]/10 text-[#F7D77A]";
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
    <div className="rounded-[22px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.24)]">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">
        {label}
      </p>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#F7F3EE]">
        {value}
      </p>
      <p className="mt-2 text-sm text-[#D5C4AB]/72">{hint}</p>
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
          ? "border-[#7B5D1D]/80 bg-[#FFB800]/12 text-[#F7D77A]"
          : "border-[#514532]/70 bg-[#171717] text-[#D5C4AB]/85 hover:border-[#7B5D1D] hover:text-[#F2EEE7]"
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
        (await response.json().catch(() => null)) as
          | TrackingLinksResponse
          | null;

      if (!response.ok) {
        setItems([]);
        setErrorMessage(payload?.error || "Falha ao carregar seus links.");
        return;
      }

      setItems(Array.isArray(payload?.items) ? payload.items : []);
    } catch {
      setItems([]);
      setErrorMessage("Erro de conexão ao carregar seus links.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadTrackingLinks();
  }, [loadTrackingLinks]);

  const filteredItems = useMemo(() => {
    const normalized = search.trim().toLowerCase();

    return items.filter((item) => {
      const isInactive = !isOperationalTrackingLink(item);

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
        (statusFilter === "active" && !isInactive) ||
        (statusFilter === "inactive" && isInactive) ||
        (statusFilter === "ready" && isReadyForReading(item));

      const matchesDestination =
        destinationFilter === "all" ||
        (destinationFilter === "whatsapp"
          ? item.destination_type === "whatsapp"
          : item.destination_type === "url");

      return matchesSearch && matchesStatus && matchesDestination;
    });
  }, [items, search, statusFilter, destinationFilter]);

  const summary = useMemo(() => {
    const total = items.length;
    const activeCount = items.filter((item) =>
      isOperationalTrackingLink(item)
    ).length;
    const inactiveCount = items.filter(
      (item) => !isOperationalTrackingLink(item)
    ).length;
    const readyCount = items.filter((item) => isReadyForReading(item)).length;

    return {
      total,
      activeCount,
      inactiveCount,
      readyCount,
    };
  }, [items]);

  const firstActiveLink = useMemo(
    () => items.find((item) => isOperationalTrackingLink(item)) ?? null,
    [items]
  );

  const firstReadyLink = useMemo(
    () => items.find((item) => isReadyForReading(item)) ?? null,
    [items]
  );

  const hasAnyLink = summary.total > 0;
  const hasAnyReadyLink = summary.readyCount > 0;

  const nextStepCard = useMemo(() => {
    if (summary.total === 0) {
      return null;
    }

    if (summary.readyCount > 0) {
      return {
        eyebrow: "Primeira leitura",
        title: "Sua primeira leitura já está pronta",
        description:
          "Agora já existe sinal suficiente para abrir a leitura e ver o que merece seguir, ajustar ou parar.",
        helper: null,
        primaryLabel: "Ver primeira leitura",
        primaryHref: "/preview",
        secondaryLabel: "Abrir detalhes",
        secondaryHref: firstReadyLink
          ? `/dashboard/tracking-links/${firstReadyLink.id}`
          : "/dashboard/tracking-links",
      };
    }

    return {
      eyebrow: "Próximo passo",
      title: "Seu primeiro link já está em circulação",
      description:
        "Agora é hora de usar esse link no anúncio, post, bio ou canal que você quer acompanhar.",
      helper:
        "A primeira leitura aparece quando os primeiros sinais reais começarem a chegar.",
      primaryLabel: "Abrir detalhes",
      primaryHref: firstActiveLink
        ? `/dashboard/tracking-links/${firstActiveLink.id}`
        : "/dashboard/tracking-links",
      secondaryLabel: "Criar novo link",
      secondaryHref: "/dashboard/tracking-links/new",
    };
  }, [summary.total, summary.readyCount, firstReadyLink, firstActiveLink]);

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
        "Ao desativar este link, um slot do seu plano será liberado para criar ou ativar outro. Deseja continuar?"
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
        (await response.json().catch(() => null)) as
          | TrackingLinkPatchResponse
          | null;

      if (!response.ok) {
        if (payload?.code === "TRACKING_LINK_LIMIT_REACHED") {
          const limitLabel =
            typeof payload.limit === "number" && Number.isFinite(payload.limit)
              ? payload.limit
              : "o limite do seu plano";
          setErrorMessage(
            payload.error ||
              `Você atingiu ${limitLabel} links ativos no plano. Desative outro link antes de reativar este.`
          );
          return;
        }

        setErrorMessage(payload?.error || "Não foi possível atualizar o link.");
        return;
      }

      await loadTrackingLinks();
      setSuccessMessage(
        action === "deactivate"
          ? "Link desativado com sucesso."
          : "Link reativado com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexão ao atualizar o link.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.28),transparent)]" />

          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#F7D77A]">
                Seus links
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-4xl">
                Veja o que já está em circulação
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/80 sm:text-base">
                Crie, copie e acompanhe quando seus links começarem a amadurecer.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                >
                  Criar novo link
                </Link>

                {hasAnyReadyLink ? (
                  <Link
                    href="/preview"
                    className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                  >
                    Ver primeira leitura
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="grid w-full max-w-xl gap-3 sm:grid-cols-2">
              <StatCard
                label="Links"
                value={String(summary.total)}
                hint="Tudo o que você já criou."
              />
              <StatCard
                label="Ativos"
                value={String(summary.activeCount)}
                hint="Em circulação agora."
              />
              <StatCard
                label="Inativos"
                value={String(summary.inactiveCount)}
                hint="Disponíveis para revisão."
              />
              <StatCard
                label="Prontos para leitura"
                value={String(summary.readyCount)}
                hint="Já com contexto melhor."
              />
            </div>
          </div>
        </section>

        {nextStepCard ? (
          <section className="mt-6 rounded-[32px] border border-[#6E5520]/75 bg-[radial-gradient(circle_at_left_top,rgba(255,184,0,0.10),transparent_35%),linear-gradient(180deg,rgba(39,27,6,0.96),rgba(18,16,12,0.98))] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.28)] sm:p-8">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/90">
                  {nextStepCard.eyebrow}
                </p>

                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[#F7F3EE] sm:text-4xl">
                  {nextStepCard.title}
                </h2>

                <p className="mt-4 max-w-xl text-base leading-7 text-[#E9DBBC]/86">
                  {nextStepCard.description}
                </p>

                {nextStepCard.helper ? (
                  <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/62">
                    {nextStepCard.helper}
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-[#D5C4AB]/58">
                  <span>
                    {summary.activeCount} ativo
                    {summary.activeCount === 1 ? "" : "s"} agora
                  </span>
                  <span className="h-1 w-1 rounded-full bg-[#6E5520]" />
                  <span>
                    {summary.readyCount} pronto
                    {summary.readyCount === 1 ? "" : "s"} para leitura
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href={nextStepCard.primaryHref}
                  className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#FFB800] px-5 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
                >
                  {nextStepCard.primaryLabel}
                </Link>

                {nextStepCard.secondaryLabel && nextStepCard.secondaryHref ? (
                  <Link
                    href={nextStepCard.secondaryHref}
                    className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-[#514532]/80 bg-[#171717] px-5 text-sm text-[#E5E2E1] transition hover:bg-[#1E1E1E]"
                  >
                    {nextStepCard.secondaryLabel}
                  </Link>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        <section className="mt-6 rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.28)]">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_auto_auto] lg:items-end">
            <label className="block">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">
                Buscar link
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Promo Maio, Instagram Bio, slug, campanha..."
                className="mt-2 h-12 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 text-sm text-[#F7F3EE] outline-none placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
              />
            </label>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">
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
                <FilterButton
                  value="ready"
                  current={statusFilter}
                  onClick={setStatusFilter}
                >
                  Prontos
                </FilterButton>
              </div>
            </div>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">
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
          <div className="mt-6 rounded-3xl border border-[#514532]/70 bg-[#171717] p-6 text-sm text-[#D5C4AB]/80">
            Carregando seus links...
          </div>
        ) : null}

        {!loading && items.length === 0 ? (
          <section className="mt-6 rounded-[28px] border border-[#514532]/70 bg-[#171717] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Você ainda não tem links
            </p>
            <p className="mt-2 max-w-2xl text-sm text-[#D5C4AB]/80">
              Crie o primeiro agora para começar a acompanhar melhor de onde vêm
              suas conversas.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
              >
                Criar primeiro link
              </Link>
            </div>
          </section>
        ) : null}

        {!loading && items.length > 0 && filteredItems.length === 0 ? (
          <section className="mt-6 rounded-[28px] border border-[#514532]/70 bg-[#171717] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Nenhum link encontrado
            </p>
            <p className="mt-2 max-w-2xl text-sm text-[#D5C4AB]/80">
              Ajuste a busca ou os filtros.
            </p>
          </section>
        ) : null}

        {!loading && filteredItems.length > 0 ? (
          <>
            <section className="mt-6 hidden overflow-hidden rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] shadow-[0_18px_50px_rgba(0,0,0,0.28)] lg:block">
              <div className="grid grid-cols-[1.55fr_1fr_1fr_0.9fr_1fr] gap-4 border-b border-[#514532]/55 px-5 py-4 text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                <div>Link</div>
                <div>Destino</div>
                <div>Organização</div>
                <div>Status</div>
                <div>Ações</div>
              </div>

              <div className="divide-y divide-[#514532]/45">
                {filteredItems.map((item) => {
                  const readiness = rowReadiness(item);
                  const readyForReading = isReadyForReading(item);

                  return (
                    <article
                      key={item.id}
                      className="grid grid-cols-[1.55fr_1fr_1fr_0.9fr_1fr] gap-4 px-5 py-5"
                    >
                      <div className="flex gap-4">
                        <div className="flex h-20 w-20 shrink-0 flex-col justify-between rounded-2xl border border-[#514532]/65 bg-[linear-gradient(180deg,rgba(27,27,27,0.94),rgba(17,17,17,0.94))] p-3">
                          <span className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/40">
                            Link
                          </span>
                          <span className="text-xl font-semibold text-[#F7F3EE]">
                            {initialsFromName(item.name)}
                          </span>
                          <span className="text-[11px] text-[#D5C4AB]/70">
                            {creativeSurfaceLabel(item)}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-base font-semibold text-[#F7F3EE]">
                              {item.name || "Link sem nome"}
                            </p>

                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                item.destination_type === "whatsapp"
                                  ? "gold"
                                  : "slate"
                              )}`}
                            >
                              {item.destination_type === "whatsapp"
                                ? "WhatsApp"
                                : "URL"}
                            </span>
                          </div>

                          <p className="mt-1 truncate font-mono text-xs text-[#D5C4AB]/45">
                            {shortPublicPath(item)}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                hasBinding(item) ? "emerald" : "amber"
                              )}`}
                            >
                              {hasBinding(item)
                                ? "Campanha vinculada"
                                : "Sem vínculo ainda"}
                            </span>
                            <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300">
                              {sourceLabel(item)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-[#F7F3EE]">
                          {destinationLabel(item)}
                        </p>
                        <p className="mt-2 text-xs text-[#D5C4AB]/70">
                          {item.destination_type === "whatsapp"
                            ? "Entrada orientada a conversa."
                            : "Redirecionamento externo."}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-[#F7F3EE]">
                          {campaignLabel(item)}
                        </p>
                        <p className="mt-2 text-xs text-[#D5C4AB]/70">
                          Criado em {formatDate(item.created_at)}
                        </p>
                        <p className="mt-1 text-xs text-[#D5C4AB]/45">
                          {item.ad_id ? `Ad ${item.ad_id}` : "Sem anúncio ligado"}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2">
                        <span
                          className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                            isOperationalTrackingLink(item)
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-slate-500/15 text-slate-300"
                          }`}
                        >
                          {isOperationalTrackingLink(item) ? "Ativo" : "Inativo"}
                        </span>

                        <span
                          className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-medium ${chipClasses(
                            readiness.tone
                          )}`}
                        >
                          {readiness.label}
                        </span>

                        <span className="text-xs text-[#D5C4AB]/45">
                          {timeAgo(item.created_at)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2">
                        {readyForReading ? (
                          <Link
                            href="/preview"
                            className="rounded-xl bg-[#FFB800] px-4 py-2 text-center text-sm font-semibold text-[#2A1A00]"
                          >
                            Ver primeira leitura
                          </Link>
                        ) : (
                          <Link
                            href={`/dashboard/tracking-links/${item.id}`}
                            className="rounded-xl bg-[#FFB800] px-4 py-2 text-center text-sm font-semibold text-[#2A1A00]"
                          >
                            Abrir detalhes
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                        >
                          {copiedId === item.id ? "Link copiado" : "Copiar link"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          disabled={updatingId === item.id}
                          className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {updatingId === item.id
                            ? "Atualizando..."
                            : canDeactivate(item)
                              ? "Desativar"
                              : "Reativar"}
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
                const readyForReading = isReadyForReading(item);

                return (
                  <article
                    key={item.id}
                    className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.25)]"
                  >
                    <div className="flex gap-4">
                      <div className="flex h-20 w-20 shrink-0 flex-col justify-between rounded-2xl border border-[#514532]/65 bg-[linear-gradient(180deg,rgba(27,27,27,0.94),rgba(17,17,17,0.94))] p-3">
                        <span className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/40">
                          Link
                        </span>
                        <span className="text-xl font-semibold text-[#F7F3EE]">
                          {initialsFromName(item.name)}
                        </span>
                        <span className="text-[11px] text-[#D5C4AB]/70">
                          {creativeSurfaceLabel(item)}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-lg font-semibold text-[#F7F3EE]">
                            {item.name || "Link sem nome"}
                          </p>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                              item.destination_type === "whatsapp"
                                ? "gold"
                                : "slate"
                            )}`}
                          >
                            {item.destination_type === "whatsapp"
                              ? "WhatsApp"
                              : "URL"}
                          </span>
                        </div>

                        <p className="mt-1 truncate font-mono text-xs text-[#D5C4AB]/45">
                          {shortPublicPath(item)}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              isOperationalTrackingLink(item)
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-slate-500/15 text-slate-300"
                            }`}
                          >
                            {isOperationalTrackingLink(item) ? "Ativo" : "Inativo"}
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

                    <div className="mt-5 grid gap-3 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                          Destino
                        </p>
                        <p className="mt-1 text-sm text-[#F7F3EE]">
                          {destinationLabel(item)}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                            Campanha
                          </p>
                          <p className="mt-1 text-sm text-[#F7F3EE]">
                            {campaignLabel(item)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                            Canal
                          </p>
                          <p className="mt-1 text-sm text-[#F7F3EE]">
                            {sourceLabel(item)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                            Criado em
                          </p>
                          <p className="mt-1 text-sm text-[#F7F3EE]">
                            {formatDate(item.created_at)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                            Vínculo
                          </p>
                          <p className="mt-1 text-sm text-[#F7F3EE]">
                            {hasBinding(item) ? "Vinculado" : "Pendente"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {readyForReading ? (
                        <Link
                          href="/preview"
                          className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                        >
                          Ver primeira leitura
                        </Link>
                      ) : (
                        <Link
                          href={`/dashboard/tracking-links/${item.id}`}
                          className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                        >
                          Abrir detalhes
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                      >
                        {copiedId === item.id ? "Copiado" : "Copiar link"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        disabled={updatingId === item.id}
                        className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {updatingId === item.id
                          ? "Atualizando..."
                          : canDeactivate(item)
                            ? "Desativar"
                            : "Reativar"}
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