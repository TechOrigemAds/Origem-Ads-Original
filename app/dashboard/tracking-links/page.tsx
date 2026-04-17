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

type StatusFilter = "all" | "active" | "inactive" | "configured";
type DestinationFilter = "all" | "whatsapp" | "url";
type TrackingLinkGroup = "attention" | "watching" | "ready";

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

function getTrackingLinkGroup(item: TrackingLinkItem): TrackingLinkGroup {
  if (isConfiguredLink(item)) return "ready";

  if (
    isOperationalTrackingLink(item) &&
    hasDestination(item) &&
    Boolean(item.public_tracking_url)
  ) {
    return "watching";
  }

  return "attention";
}

function describeTrackingLinkState(item: TrackingLinkItem): string {
  const created = timeAgo(item.created_at);

  if (!isOperationalTrackingLink(item)) {
    return created === "Sem atividade"
      ? "Origem inativa no momento."
      : `Criado ${created}. Reative quando quiser voltar a medir.`;
  }

  if (!item.public_tracking_url) {
    return created === "Sem atividade"
      ? "Falta gerar a URL pública para circular."
      : `Criado ${created}. Falta completar a URL pública para circular.`;
  }

  if (!hasDestination(item)) {
    return created === "Sem atividade"
      ? "Falta definir o destino desta origem."
      : `Criado ${created}. Falta definir o destino para começar melhor.`;
  }

  if (!hasBinding(item)) {
    return created === "Sem atividade"
      ? "Origem pronta para circular, mas ainda sem vínculo de campanha."
      : `Criado ${created}. Já pode circular, mas ainda sem vínculo de campanha.`;
  }

  return created === "Sem atividade"
    ? "Origem configurada para circular melhor."
    : `Criado ${created}. Origem configurada para circular melhor.`;
}

function chipClasses(tone: "emerald" | "amber" | "slate" | "gold" | "rose") {
  if (tone === "emerald") {
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-300";
  }
  if (tone === "amber") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  }
  if (tone === "gold") {
    return "border-[#6E5520]/55 bg-[#FFB800]/8 text-[#F0D38A]";
  }
  if (tone === "rose") {
    return "border-rose-500/20 bg-rose-500/10 text-rose-200";
  }
  return "border-white/10 bg-white/[0.035] text-[#C6C0B7]";
}

function SystemStateCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-[18px] border border-white/8 bg-white/[0.03] px-4 py-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[#9B8F80]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#F7F3EE] sm:text-[28px]">
        {value}
      </p>
      <p className="mt-1 text-sm text-[#B8AB97]">{hint}</p>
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

function SectionHeader({
  title,
  description,
  count,
}: {
  title: string;
  description: string;
  count: number;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[#F7F3EE]">
          {title}
        </h2>
        <p className="mt-1 text-sm text-[#B8AB97]">{description}</p>
      </div>
      <span className="inline-flex rounded-full border border-white/8 bg-white/[0.03] px-3 py-1 text-xs text-[#C9C2B8]">
        {count} {count === 1 ? "origem" : "origens"}
      </span>
    </div>
  );
}

function EmptySection({ message }: { message: string }) {
  return (
    <div className="rounded-[18px] border border-dashed border-white/8 bg-white/[0.02] px-5 py-6 text-sm text-[#A79A88]">
      {message}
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

  const previewCta = useMemo(
    () => resolvePreviewCtaState(previewAvailability),
    [previewAvailability]
  );

  const groupedAllItems = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc[getTrackingLinkGroup(item)].push(item);
        return acc;
      },
      {
        attention: [] as TrackingLinkItem[],
        watching: [] as TrackingLinkItem[],
        ready: [] as TrackingLinkItem[],
      }
    );
  }, [items]);

  const groupedFilteredItems = useMemo(() => {
    return filteredItems.reduce(
      (acc, item) => {
        acc[getTrackingLinkGroup(item)].push(item);
        return acc;
      },
      {
        attention: [] as TrackingLinkItem[],
        watching: [] as TrackingLinkItem[],
        ready: [] as TrackingLinkItem[],
      }
    );
  }, [filteredItems]);

  const topStateCards = useMemo(() => {
    const readingValue =
      previewCta?.mode === "full"
        ? "Completa pronta"
        : previewCta?.mode === "partial"
          ? "Inicial pronta"
          : "Ainda não";

    const readingHint =
      previewCta?.mode === "full"
        ? "Sua leitura já pode abrir agora."
        : previewCta?.mode === "partial"
          ? "Já existe um primeiro contexto útil."
          : "Continue a ativação das origens.";

    return [
      {
        label: "Ativas",
        value: String(summary.activeCount),
        hint: "Em circulação agora.",
      },
      {
        label: "Configuradas",
        value: String(summary.configuredCount),
        hint: "Com destino, URL e vínculo.",
      },
      {
        label: "Precisam atenção",
        value: String(groupedAllItems.attention.length),
        hint: "Inativas ou ainda incompletas.",
      },
      {
        label: "Leitura do momento",
        value: readingValue,
        hint: readingHint,
      },
    ];
  }, [groupedAllItems.attention.length, previewCta, summary.activeCount, summary.configuredCount]);

  const journeyBanner = useMemo(() => {
    if (summary.total === 0) return null;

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
        secondaryCtaLabel: "Criar nova origem",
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
        secondaryCtaLabel: "Criar nova origem",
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
      secondaryCtaLabel: "Criar nova origem",
      secondaryCtaHref: "/dashboard/tracking-links/new",
    };
  }, [previewCta, summary.activeCount, summary.configuredCount, summary.total]);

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

  function renderPrimaryAction(item: TrackingLinkItem) {
    const group = getTrackingLinkGroup(item);

    if (!canDeactivate(item)) {
      return (
        <button
          type="button"
          onClick={() => void handleToggleActive(item)}
          disabled={updatingId === item.id}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {updatingId === item.id ? "Atualizando..." : "Reativar origem"}
        </button>
      );
    }

    if (group === "ready" && previewCta && previewCta.mode !== "none") {
      return (
        <Link
          href={previewCta.href}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
        >
          {previewCta.label}
        </Link>
      );
    }

    return (
      <Link
        href={`/dashboard/tracking-links/${item.id}`}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-[13px] bg-[#E8B84F] px-4 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
      >
        {group === "attention"
          ? "Completar origem"
          : group === "watching"
            ? "Acompanhar origem"
            : "Abrir detalhes"}
      </Link>
    );
  }

  function renderSecondaryActions(item: TrackingLinkItem) {
    const isInactive = !canDeactivate(item);

    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={`/dashboard/tracking-links/${item.id}`}
          className="inline-flex min-h-10 items-center justify-center rounded-[12px] border border-white/8 bg-white/[0.03] px-3 text-sm text-[#EEE8DE] transition hover:bg-white/[0.05]"
        >
          Detalhes
        </Link>

        {item.public_tracking_url ? (
          <button
            type="button"
            onClick={() => void handleCopy(item)}
            className="inline-flex min-h-10 items-center justify-center rounded-[12px] border border-white/8 bg-white/[0.03] px-3 text-sm text-[#EEE8DE] transition hover:bg-white/[0.05]"
          >
            {copiedId === item.id ? "Link copiado" : "Copiar link"}
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => void handleToggleActive(item)}
          disabled={updatingId === item.id}
          className="inline-flex min-h-10 items-center justify-center rounded-[12px] border border-white/8 bg-white/[0.03] px-3 text-sm text-[#CFC7BC] transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {updatingId === item.id
            ? "Atualizando..."
            : isInactive
              ? "Reativar"
              : "Desativar"}
        </button>
      </div>
    );
  }

  function renderTrackingLinkCard(item: TrackingLinkItem) {
    const readiness = rowReadiness(item);
    const group = getTrackingLinkGroup(item);
    const groupBadgeTone =
      group === "ready" ? "emerald" : group === "watching" ? "amber" : "rose";
    const groupLabel =
      group === "ready"
        ? "Pronta para o próximo passo"
        : group === "watching"
          ? "Em observação"
          : "Precisa de atenção";

    return (
      <article
        key={item.id}
        className="flex h-full flex-col rounded-[24px] border border-white/8 bg-[linear-gradient(180deg,rgba(18,18,19,0.96),rgba(11,11,12,0.96))] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.25)]"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-[18px] border border-white/8 bg-white/[0.035] text-sm font-semibold text-[#F7F3EE]">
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
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span
            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${chipClasses(
              groupBadgeTone
            )}`}
          >
            {groupLabel}
          </span>
          <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#C9C2B8]">
            {isOperationalTrackingLink(item) ? "Ativa" : "Inativa"}
          </span>
        </div>

        <p className="mt-4 text-sm leading-6 text-[#C9BCAC]">
          {describeTrackingLinkState(item)}
        </p>

        <div className="mt-5 grid gap-4 rounded-[16px] border border-white/6 bg-white/[0.02] p-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
              Destino
            </p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE8]">
              {destinationLabel(item)}
            </p>
            <p className="mt-1 text-xs text-[#A79A88]">
              {item.destination_type === "whatsapp"
                ? "Entrada orientada a conversa."
                : "Redirecionamento externo."}
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
              Canal
            </p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE8]">
              {sourceLabel(item)}
            </p>
            <p className="mt-1 text-xs text-[#A79A88]">
              {creativeSurfaceLabel(item)}
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
              Campanha
            </p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE8]">
              {campaignLabel(item)}
            </p>
            <p className="mt-1 text-xs text-[#A79A88]">
              {item.ad_id ? `Ad ${item.ad_id}` : "Sem anúncio ligado"}
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8D8273]">
              Criada em
            </p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE8]">
              {formatDate(item.created_at)}
            </p>
            <p className="mt-1 text-xs text-[#A79A88]">
              {hasBinding(item) ? "Com vínculo de campanha." : "Sem vínculo ainda."}
            </p>
          </div>
        </div>

        <div className="mt-5 mt-auto">
          {renderPrimaryAction(item)}
          {renderSecondaryActions(item)}
        </div>
      </article>
    );
  }

  return (
    <main className="min-h-screen bg-[#0C0C0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[34rem] w-[28rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.05),transparent_40%)]" />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[34px] border border-white/8 bg-[linear-gradient(180deg,rgba(19,19,20,0.98),rgba(12,12,13,0.98))] px-6 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.34)] sm:px-8">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4B26A]">
                Tracking links
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-[42px] sm:leading-[1.05]">
                Veja o estado das suas origens
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#C9BCAC] sm:text-base">
                Bata o olho, entenda o que já está pronto, o que ainda pede atenção e siga para a próxima leitura sem virar uma planilha de links.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8B84F] px-5 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
                >
                  Criar nova origem
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {topStateCards.map((card) => (
                <SystemStateCard
                  key={card.label}
                  label={card.label}
                  value={card.value}
                  hint={card.hint}
                />
              ))}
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
                Buscar origem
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
          <section className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-[280px] animate-pulse rounded-[24px] border border-white/8 bg-white/[0.03]"
              />
            ))}
          </section>
        ) : null}

        {!loading && items.length === 0 ? (
          <section className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Você ainda não colocou nenhuma origem em circulação
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#C9BCAC]">
              Crie a primeira agora para começar a acompanhar melhor de onde vêm suas conversas.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links/new"
                className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8B84F] px-5 text-sm font-semibold text-[#2A1A00]"
              >
                Criar primeira origem
              </Link>
            </div>
          </section>
        ) : null}

        {!loading && items.length > 0 && filteredItems.length === 0 ? (
          <section className="mt-5 rounded-[21px] border border-white/8 bg-white/[0.025] p-8">
            <p className="text-lg font-semibold text-[#F7F3EE]">
              Nenhuma origem encontrada
            </p>
            <p className="mt-2 max-w-2xl text-sm text-[#C9BCAC]">
              Ajuste a busca ou os filtros.
            </p>
          </section>
        ) : null}

        {!loading && filteredItems.length > 0 ? (
          <div className="mt-5 space-y-6">
            <section className="space-y-4">
              <SectionHeader
                title="Precisa de atenção"
                description="Origens inativas ou ainda incompletas para circular melhor."
                count={groupedFilteredItems.attention.length}
              />

              {groupedFilteredItems.attention.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupedFilteredItems.attention.map((item) =>
                    renderTrackingLinkCard(item)
                  )}
                </div>
              ) : (
                <EmptySection message="Nada aqui agora. As origens mais sensíveis já saíram dessa fila." />
              )}
            </section>

            <section className="space-y-4">
              <SectionHeader
                title="Em observação"
                description="Origens ativas que já podem circular, mas ainda sem configuração completa."
                count={groupedFilteredItems.watching.length}
              />

              {groupedFilteredItems.watching.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupedFilteredItems.watching.map((item) =>
                    renderTrackingLinkCard(item)
                  )}
                </div>
              ) : (
                <EmptySection message="Nenhuma origem nessa faixa agora." />
              )}
            </section>

            <section className="space-y-4">
              <SectionHeader
                title="Prontas para o próximo passo"
                description="Origens configuradas que já ajudam a preparar uma leitura melhor."
                count={groupedFilteredItems.ready.length}
              />

              {groupedFilteredItems.ready.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupedFilteredItems.ready.map((item) =>
                    renderTrackingLinkCard(item)
                  )}
                </div>
              ) : (
                <EmptySection message="Quando uma origem estiver configurada, ela aparece aqui." />
              )}
            </section>
          </div>
        ) : null}
      </div>
    </main>
  );
}