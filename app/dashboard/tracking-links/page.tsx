
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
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

type PreviewAvailabilityResponse = {
  previewMode: "none" | "partial" | "full";
  canOpenPreview: boolean;
  hasSignals: boolean;
  source: string | null;
  recommendedHref: string;
  recommendedLabel: string;
};

type PreviewCtaState = {
  mode: "none" | "partial" | "full";
  href: string;
  label: string;
};

function resolvePreviewCtaState(
  previewAvailability: PreviewAvailabilityResponse | null
): PreviewCtaState | null {
  if (!previewAvailability?.recommendedHref) return null;

  if (previewAvailability.previewMode === "partial") {
    return {
      mode: "partial",
      href: previewAvailability.recommendedHref,
      label: "Abrir leitura inicial",
    };
  }

  if (previewAvailability.previewMode === "full") {
    return {
      mode: "full",
      href: previewAvailability.recommendedHref,
      label: "Abrir leitura",
    };
  }

  return {
    mode: "none",
    href: previewAvailability.recommendedHref,
    label: "Continuar ativação",
  };
}

type StatusFilter = "all" | "active" | "inactive" | "configured";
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

function isConfiguredLink(item: TrackingLinkItem): boolean {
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
  if (isConfiguredLink(item)) {
    return { label: "Configurado", tone: "emerald" };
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
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-300";
  }
  if (tone === "amber") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  }
  if (tone === "gold") {
    return "border-[#6E5520]/55 bg-[#FFB800]/8 text-[#F0D38A]";
  }
  return "border-white/10 bg-white/[0.035] text-[#C6C0B7]";
}

function SummaryCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-[21px] border border-white/8 bg-white/[0.025] px-5 py-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[#A79A88]">
        {label}
      </p>
      <p className="mt-3 text-[34px] font-semibold leading-none tracking-tight text-[#F7F3EE]">
        {value}
      </p>
      <p className="mt-2 text-sm text-[#B8AB97]">{hint}</p>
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
  children: ReactNode;
}) {
  const active = value === current;

  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      className={`rounded-[13px] border px-3 py-2 text-sm transition ${
        active
          ? "border-[#6E5520] bg-[#FFB800]/10 text-[#F0D38A]"
          : "border-white/8 bg-white/[0.02] text-[#C9C2B8] hover:border-white/12 hover:bg-white/[0.04] hover:text-[#F7F3EE]"
      }`}
    >
      {children}
    </button>
  );
}

function LabelValue({
  label,
  value,
  subtle,
}: {
  label: string;
  value: string;
  subtle?: string;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-[#F4EFE8]">{value}</p>
      {subtle ? <p className="mt-1 text-xs text-[#A79A88]">{subtle}</p> : null}
    </div>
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
  const [previewAvailability, setPreviewAvailability] =
    useState<PreviewAvailabilityResponse | null>(null);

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
        setPreviewAvailability(null);
        setErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [response, previewResponse] = await Promise.all([
        fetch("/api/tracking-links", {
          method: "GET",
          cache: "no-store",
          headers,
        }),
        fetch("/api/preview-availability", {
          method: "GET",
          cache: "no-store",
          headers,
        }),
      ]);

      const [payload, previewPayload] = await Promise.all([
        response.json().catch(() => null) as Promise<TrackingLinksResponse | null>,
        previewResponse.json().catch(() => null) as Promise<PreviewAvailabilityResponse | null>,
      ]);

      if (!response.ok) {
        setItems([]);
        setPreviewAvailability(null);
        setErrorMessage(payload?.error || "Falha ao carregar seus links.");
        return;
      }

      setItems(Array.isArray(payload?.items) ? payload.items : []);
      setPreviewAvailability(previewResponse.ok ? previewPayload : null);
    } catch {
      setItems([]);
      setPreviewAvailability(null);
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
        (statusFilter === "configured" && isConfiguredLink(item));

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
    const configuredCount = items.filter((item) =>
      isConfiguredLink(item)
    ).length;

    return {
      total,
      activeCount,
      inactiveCount,
      configuredCount,
    };
  }, [items]);

  const journeyBanner = useMemo(() => {
    if (summary.total === 0) return null;

    const previewCta = resolvePreviewCtaState(previewAvailability);
    if (!previewCta || previewCta.href === "/dashboard/tracking-links") {
      return null;
    }

    if (previewCta.mode === "full") {
      return {
        title: "Sua leitura já está pronta",
        description:
          "Você já tem sinais suficientes para seguir com mais segurança.",
        hint: `${summary.activeCount} ativos · ${summary.configuredCount} configurados`,
        primaryCtaLabel: previewCta.label,
        primaryCtaHref: previewCta.href,
        secondaryCtaLabel: "Criar novo link",
        secondaryCtaHref: "/dashboard/tracking-links/new",
      };
    }

    if (previewCta.mode === "partial") {
      return {
        title: "Sua leitura inicial já pode abrir",
        description:
          "Já existe movimento real. A comparação forte ainda depende de mais sinais entre origens.",
        hint: `${summary.activeCount} ativos · ${summary.configuredCount} configurados`,
        primaryCtaLabel: previewCta.label,
        primaryCtaHref: previewCta.href,
        secondaryCtaLabel: "Criar novo link",
        secondaryCtaHref: "/dashboard/tracking-links/new",
      };
    }

    return {
      title: "Ainda falta um pouco para a leitura",
      description:
        "Continue a ativação das suas origens para chegar numa leitura mais útil.",
      hint: `${summary.activeCount} ativos · ${summary.configuredCount} configurados`,
      primaryCtaLabel: previewCta.label,
      primaryCtaHref: previewCta.href,
      secondaryCtaLabel: "Criar novo link",
      secondaryCtaHref: "/dashboard/tracking-links/new",
    };
  }, [
    previewAvailability,
    summary.activeCount,
    summary.configuredCount,
    summary.total,
  ]);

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

        setErrorMessage(
          payload?.error || "Não foi possível atualizar o link."
        );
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
    <main className="min-h-screen bg-[#0C0C0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[34rem] w-[28rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.05),transparent_40%)]" />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[34px] border border-white/8 bg-[linear-gradient(180deg,rgba(19,19,20,0.98),rgba(12,12,13,0.98))] px-6 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.34)] sm:px-8">
          <div className="grid gap-8 lg:grid-cols-[1.62fr_1fr] lg:items-end">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4B26A]">
                Tracking links
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-[42px] sm:leading-[1.05]">
                Organize o que já está em circulação
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#C9BCAC] sm:text-base">
                Veja seus links com mais calma, copie sem ruído e abra os detalhes
                de cada origem quando precisar agir.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8B84F] px-5 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
                >
                  Criar novo link
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryCard
                label="Links"
                value={String(summary.total)}
                hint="Tudo o que você já criou."
              />
              <SummaryCard
                label="Ativos"
                value={String(summary.activeCount)}
                hint="Em circulação agora."
              />
              <SummaryCard
                label="Inativos"
                value={String(summary.inactiveCount)}
                hint="Disponíveis para revisão."
              />
              <SummaryCard
                label="Configurados"
                value={String(summary.configuredCount)}
                hint="Prontos para circular melhor."
              />
            </div>
          </div>
        </section>

        {journeyBanner ? (
          <section className="mt-5 rounded-[21px] border border-[#5B4927]/45 bg-[linear-gradient(180deg,rgba(232,184,79,0.10),rgba(232,184,79,0.03))] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#E0C17B]">
                  Próximo passo
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#F7F3EE] sm:text-xl">
                  {journeyBanner.title}
                </h2>
                <p className="mt-1 text-sm text-[#DCCEBB]">
                  {journeyBanner.description}
                </p>
                <p className="mt-1 text-xs text-[#B8AB97]">{journeyBanner.hint}</p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  href={journeyBanner.primaryCtaHref}
                  className="inline-flex min-h-11 items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00]"
                >
                  {journeyBanner.primaryCtaLabel}
                </Link>
                <Link
                  href={journeyBanner.secondaryCtaHref}
                  className="inline-flex min-h-11 items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.03] px-4 text-sm text-[#E7E1D8] transition hover:bg-white/[0.05]"
                >
                  {journeyBanner.secondaryCtaLabel}
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        <section className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.22)]">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_auto_auto] lg:items-end">
            <label className="block">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#8D8273]">
                Buscar link
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Promo Maio, Instagram Bio, slug, campanha..."
                className="mt-2 h-13 w-full rounded-[13px] border border-white/8 bg-[#121213] px-4 text-sm text-[#F7F3EE] outline-none placeholder:text-[#756C62] focus:border-[#6E5520]"
              />
            </label>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#8D8273]">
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
                  value="configured"
                  current={statusFilter}
                  onClick={setStatusFilter}
                >
                  Configurados
                </FilterButton>
              </div>
            </div>

            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#8D8273]">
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
          <div className="mt-5 rounded-[21px] border border-red-500/35 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            {errorMessage}
          </div>
        ) : null}

        {successMessage ? (
          <div className="mt-5 rounded-[21px] border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-200">
            {successMessage}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-6 text-sm text-[#C9BCAC]">
            Carregando seus links...
          </div>
        ) : null}

        {!loading && items.length === 0 ? (
          <section className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Você ainda não tem links
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#C9BCAC]">
              Crie o primeiro agora para começar a acompanhar melhor de onde vêm
              suas conversas.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links/new"
                className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8B84F] px-5 text-sm font-semibold text-[#2A1A00]"
              >
                Criar primeiro link
              </Link>
            </div>
          </section>
        ) : null}

        {!loading && items.length > 0 && filteredItems.length === 0 ? (
          <section className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Nenhum link encontrado
            </p>
            <p className="mt-2 max-w-2xl text-sm text-[#C9BCAC]">
              Ajuste a busca ou os filtros.
            </p>
          </section>
        ) : null}

        {!loading && filteredItems.length > 0 ? (
          <>
            <section className="mt-5 hidden overflow-hidden rounded-[34px] border border-white/8 bg-[linear-gradient(180deg,rgba(18,18,19,0.96),rgba(11,11,12,0.96))] shadow-[0_24px_80px_rgba(0,0,0,0.28)] lg:block">
              <div className="grid grid-cols-[minmax(0,1.95fr)_1fr_0.9fr] gap-6 border-b border-white/6 px-6 py-4 text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
                <div>Origem</div>
                <div>Contexto</div>
                <div className="text-right">Ações</div>
              </div>

              <div className="divide-y divide-white/6">
                {filteredItems.map((item) => {
                  const readiness = rowReadiness(item);

                  return (
                    <article
                      key={item.id}
                      className="grid grid-cols-[minmax(0,1.95fr)_1fr_0.9fr] gap-6 px-6 py-6"
                    >
                      <div className="min-w-0">
                        <div className="flex items-start gap-4">
                          <div className="flex h-[55px] w-[55px] shrink-0 items-center justify-center rounded-full border border-white/8 bg-white/[0.035] text-sm font-semibold text-[#F7F3EE]">
                            {initialsFromName(item.name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-[21px] font-semibold leading-none text-[#F7F3EE]">
                                {item.name || "Link sem nome"}
                              </p>

                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                  item.destination_type === "whatsapp" ? "gold" : "slate"
                                )}`}
                              >
                                {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                              </span>

                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                                  readiness.tone
                                )}`}
                              >
                                {readiness.label}
                              </span>
                            </div>

                            <p className="mt-2 truncate font-mono text-xs text-[#8D8273]">
                              {shortPublicPath(item)}
                            </p>

                            <div className="mt-5 grid gap-4 md:grid-cols-3">
                              <LabelValue
                                label="Destino"
                                value={destinationLabel(item)}
                                subtle={
                                  item.destination_type === "whatsapp"
                                    ? "Entrada orientada a conversa."
                                    : "Redirecionamento externo."
                                }
                              />
                              <LabelValue
                                label="Canal"
                                value={sourceLabel(item)}
                                subtle={creativeSurfaceLabel(item)}
                              />
                              <LabelValue
                                label="Campanha"
                                value={campaignLabel(item)}
                                subtle={item.ad_id ? `Ad ${item.ad_id}` : "Sem anúncio ligado"}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid content-start gap-4 rounded-[21px] border border-white/6 bg-white/[0.02] px-5 py-4">
                        <LabelValue
                          label="Status"
                          value={isOperationalTrackingLink(item) ? "Ativo" : "Inativo"}
                          subtle={timeAgo(item.created_at)}
                        />
                        <LabelValue
                          label="Vínculo"
                          value={hasBinding(item) ? "Campanha vinculada" : "Sem vínculo ainda"}
                          subtle={`Criado em ${formatDate(item.created_at)}`}
                        />
                      </div>

                      <div className="flex flex-col items-end gap-3">
                        <Link
                          href={`/dashboard/tracking-links/${item.id}`}
                          className="inline-flex min-h-12 w-full items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00]"
                        >
                          Abrir detalhes
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.03] px-4 text-sm text-[#EEE8DE] transition hover:bg-white/[0.05]"
                        >
                          {copiedId === item.id ? "Link copiado" : "Copiar link"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          disabled={updatingId === item.id}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.03] px-4 text-sm text-[#CFC7BC] transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-60"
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

            <section className="mt-5 grid gap-4 lg:hidden">
              {filteredItems.map((item) => {
                const readiness = rowReadiness(item);

                return (
                  <article
                    key={item.id}
                    className="rounded-[21px] border border-white/8 bg-[linear-gradient(180deg,rgba(18,18,19,0.96),rgba(11,11,12,0.96))] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.25)]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-[55px] w-[55px] shrink-0 items-center justify-center rounded-full border border-white/8 bg-white/[0.035] text-sm font-semibold text-[#F7F3EE]">
                        {initialsFromName(item.name)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-xl font-semibold text-[#F7F3EE]">
                            {item.name || "Link sem nome"}
                          </p>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
                              item.destination_type === "whatsapp" ? "gold" : "slate"
                            )}`}
                          >
                            {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                          </span>
                        </div>

                        <p className="mt-2 truncate font-mono text-xs text-[#8D8273]">
                          {shortPublicPath(item)}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${chipClasses(
                              readiness.tone
                            )}`}
                          >
                            {readiness.label}
                          </span>
                          <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-[#C9C2B8]">
                            {isOperationalTrackingLink(item) ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-4 rounded-[13px] border border-white/6 bg-white/[0.02] p-4">
                      <LabelValue label="Destino" value={destinationLabel(item)} />
                      <div className="grid grid-cols-2 gap-4">
                        <LabelValue label="Canal" value={sourceLabel(item)} />
                        <LabelValue label="Campanha" value={campaignLabel(item)} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <LabelValue label="Criado em" value={formatDate(item.created_at)} />
                        <LabelValue
                          label="Vínculo"
                          value={hasBinding(item) ? "Vinculado" : "Pendente"}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/tracking-links/${item.id}`}
                        className="inline-flex min-h-12 flex-1 items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00]"
                      >
                        Abrir detalhes
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="inline-flex min-h-11 items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.03] px-4 text-sm text-[#EEE8DE]"
                      >
                        {copiedId === item.id ? "Copiado" : "Copiar"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        disabled={updatingId === item.id}
                        className="inline-flex min-h-11 items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.03] px-4 text-sm text-[#CFC7BC] disabled:cursor-not-allowed disabled:opacity-60"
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
