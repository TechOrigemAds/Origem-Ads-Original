"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type TrackingLinkItem = {
  id: string;
  name: string | null;
  slug: string | null;
  ref_code?: string | null;
  link_code?: string | null;
  active: boolean | null;
  archived_at?: string | null;
  archived_reason?: string | null;
  archived_by?: string | null;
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

type LatestTrackingSession = {
  tracking_id: string | null;
  ad_id: string | null;
  created_at: string | null;
  expires_at: string | null;
  journey_id?: string | null;
};

type LatestSale = {
  revenue: number | null;
  value: number | null;
  confirmed_at: string | null;
  created_at: string | null;
  external_id: string | null;
  unique_external_id: string | null;
};

type LatestAttribution = {
  created_at: string | null;
  computed_at: string | null;
  order_id: string | null;
  click_id: string | null;
  tracking_id: string | null;
};

type LatestConversation = {
  id: string | null;
  conversation_key: string | null;
  role: string | null;
  event_type: string | null;
  message_text: string | null;
  occurred_at: string | null;
  created_at: string | null;
  journey_id: string | null;
  click_id: string | null;
};

type LatestClickEvent = {
  id: string | null;
  click_id: string | null;
  ref_code: string | null;
  ad_id: string | null;
  clicked_at: string | null;
  created_at: string | null;
};

type CirculationStatus = {
  code: string;
  label: string;
  note: string;
};

type SaleContextSummary = {
  status: string | null;
  tracking_id: string | null;
  ad_id: string | null;
  created_at: string | null;
  expires_at: string | null;
  blocked_reason: string | null;
  conversation_key: string | null;
  ref_code_human: string | null;
  has_required_context: boolean;
};

type TrackingLinkDetailResponse = {
  item?: TrackingLinkItem;
  latest_tracking_session?: LatestTrackingSession | null;
  latest_sale?: LatestSale | null;
  latest_attribution?: LatestAttribution | null;
  latest_click_event?: LatestClickEvent | null;
  latest_conversation?: LatestConversation | null;
  circulation_status?: CirculationStatus | null;
  ref_code_human?: string | null;
  sale_context_summary?: SaleContextSummary | null;
  error?: string;
};

type TrackingLinkPatchResponse = {
  item?: TrackingLinkItem;
  code?: string;
  limit?: number;
  error?: string;
};

type SaleApiResponse = {
  success?: boolean;
  duplicate?: boolean;
  error?: string;
};

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function canDeactivate(item: TrackingLinkItem): boolean {
  return isOperationalTrackingLink(item);
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(value);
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

const CONVERSATION_FUTURE_TOLERANCE_MS = 2 * 60 * 1000;

function parseTimestamp(value: string | null): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) return null;
  return parsed;
}

function isTimestampCoherent(timestampMs: number | null): boolean {
  if (timestampMs === null) return false;
  return timestampMs <= Date.now() + CONVERSATION_FUTURE_TOLERANCE_MS;
}

function resolveConversationDisplayTimestamp(params: {
  occurredAt: string | null;
  createdAt: string | null;
}): {
  value: string | null;
  source: "occurred_at" | "created_at" | "none";
  futureInconsistent: boolean;
} {
  const occurredAtMs = parseTimestamp(params.occurredAt);
  const createdAtMs = parseTimestamp(params.createdAt);
  const occurredAtCoherent = isTimestampCoherent(occurredAtMs);
  const createdAtCoherent = isTimestampCoherent(createdAtMs);

  if (params.occurredAt && occurredAtCoherent) {
    return {
      value: params.occurredAt,
      source: "occurred_at",
      futureInconsistent: false,
    };
  }

  if (params.occurredAt && !occurredAtCoherent) {
    if (params.createdAt && createdAtCoherent) {
      return {
        value: params.createdAt,
        source: "created_at",
        futureInconsistent: true,
      };
    }

    return {
      value: null,
      source: "none",
      futureInconsistent: true,
    };
  }

  if (params.createdAt && createdAtCoherent) {
    return {
      value: params.createdAt,
      source: "created_at",
      futureInconsistent: false,
    };
  }

  return {
    value: null,
    source: "none",
    futureInconsistent: false,
  };
}

function formatDestination(item: TrackingLinkItem): string {
  if (item.destination_type === "whatsapp") {
    return item.phone_number ? `WhatsApp · ${item.phone_number}` : "WhatsApp";
  }
  return item.destination_url || "URL externa";
}

function destinationPreview(item: TrackingLinkItem | null): string {
  if (!item) return "—";
  if (item.destination_type === "whatsapp") {
    return item.phone_number
      ? `https://wa.me/${item.phone_number.replace(/\D/g, "")}`
      : "WhatsApp não configurado";
  }
  return item.destination_url || "URL não configurada";
}

function exampleMessage(prefillMessage: string | null): string {
  if (!prefillMessage) return "Olá! Vim pelo anúncio. [ref: XXXXXXX]";
  return prefillMessage;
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

function shortPublicPath(item: TrackingLinkItem): string {
  if (item.slug) return `/r/${item.slug}`;
  return item.public_tracking_url || "Sem URL pública";
}

function hasBinding(item: TrackingLinkItem): boolean {
  return Boolean(
    item.utm_campaign?.trim() ||
      item.campaign_id?.trim() ||
      item.ad_id?.trim() ||
      item.adset_id?.trim() ||
      item.ad_account_id?.trim()
  );
}

function hasDestination(item: TrackingLinkItem): boolean {
  if (item.destination_type === "whatsapp")
    return Boolean(item.phone_number?.trim());
  if (item.destination_type === "url")
    return Boolean(item.destination_url?.trim());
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

function chipClasses(tone: "emerald" | "amber" | "slate" | "gold"): string {
  if (tone === "emerald")
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-300";
  if (tone === "amber")
    return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  if (tone === "gold")
    return "border-[#7B5D1D]/60 bg-[#FFB800]/10 text-[#F7D77A]";
  return "border-white/10 bg-white/[0.04] text-slate-300";
}

function readinessState(item: TrackingLinkItem): {
  label: string;
  description: string;
  tone: "emerald" | "amber" | "slate";
} {
  if (isReadyForReading(item)) {
    return {
      label: "Pronto para leitura",
      description: "Este link já pode seguir para a leitura.",
      tone: "emerald",
    };
  }

  if (
    item.active !== false &&
    Boolean(item.public_tracking_url) &&
    hasDestination(item)
  ) {
    return {
      label: "Falta fechar campanha",
      description:
        "Este link ainda precisa de vínculo para sustentar uma leitura mais confiável.",
      tone: "amber",
    };
  }

  return {
    label: "Precisa completar",
    description: "Veja o que falta antes de colocar este link em circulação.",
    tone: "slate",
  };
}

function decisionLabel(item: TrackingLinkItem): {
  label: string;
  explanation: string;
  tone: "emerald" | "amber" | "slate";
  ctaLabel: string;
  ctaHref: string;
} {
  const ready = readinessState(item);

  if (ready.tone === "emerald") {
    return {
      label: "Seguir para a leitura",
      explanation:
        "Este link já pode seguir para a leitura e orientar seu próximo passo.",
      tone: "emerald",
      ctaLabel: "Ver primeira leitura",
      ctaHref: "/preview",
    };
  }

  if (ready.tone === "amber") {
    return {
      label: "Completar antes de escalar",
      explanation: "Complete a campanha antes de usar mais este link.",
      tone: "amber",
      ctaLabel: "Criar novo link",
      ctaHref: "/dashboard/tracking-links/new",
    };
  }

  return {
    label: "Completar antes de usar",
    explanation: "Sem destino e vínculo, este link ainda não sustenta uma leitura clara.",
    tone: "slate",
    ctaLabel: "Criar novo link",
    ctaHref: "/dashboard/tracking-links/new",
  };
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
    <div className="rounded-[22px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.24)]">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
        {label}
      </p>
      <p className="mt-3 text-xl font-semibold text-[#F7F3EE]">{value}</p>
      <p className="mt-2 text-sm text-[#D5C4AB]/75">{hint}</p>
    </div>
  );
}

function HumanBindingSummary({ item }: { item: TrackingLinkItem }) {
  const summary = hasBinding(item)
    ? "Este link já tem vínculo com campanha ou anúncio e ajuda a leitura ficar mais confiável."
    : "Este link ainda não tem vínculo completo. Vale preencher campanha ou anúncio para melhorar a leitura.";

  return (
    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
      <p className="text-sm text-[#D5C4AB]/82">{summary}</p>
    </div>
  );
}

function TechnicalField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
        {label}
      </p>
      <p className="mt-2 break-all text-sm text-[#F7F3EE]">{value}</p>
    </div>
  );
}

export default function TrackingLinkDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TrackingLinkDetailResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [updatingAction, setUpdatingAction] = useState<
    "deactivate" | "reactivate" | null
  >(null);
  const [saleValueInput, setSaleValueInput] = useState("");
  const [saleSubmitting, setSaleSubmitting] = useState(false);
  const [saleErrorMessage, setSaleErrorMessage] = useState<string | null>(null);
  const [saleSuccessMessage, setSaleSuccessMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          if (!active) return;
          setDetail(null);
          setErrorMessage("Sessão expirada. Faça login novamente.");
          return;
        }

        const response = await fetch(`/api/tracking-links/${id}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const payload =
          (await response.json().catch(() => null)) as
            | TrackingLinkDetailResponse
            | null;

        if (!response.ok) {
          if (!active) return;
          setDetail(null);
          setErrorMessage(payload?.error || "Não foi possível carregar este link.");
          return;
        }

        if (!payload?.item) {
          if (!active) return;
          setDetail(null);
          setErrorMessage("Link não encontrado.");
          return;
        }

        if (!active) return;
        setDetail(payload);
      } catch {
        if (!active) return;
        setDetail(null);
        setErrorMessage("Erro de conexão ao carregar o link.");
      } finally {
        if (active) setLoading(false);
      }
    }

    if (!id) {
      setLoading(false);
      setErrorMessage("ID do link inválido.");
      return;
    }

    void load();
    return () => {
      active = false;
    };
  }, [id, supabase]);

  const item = detail?.item ?? null;
  const latestSession = detail?.latest_tracking_session ?? null;
  const latestSale = detail?.latest_sale ?? null;
  const latestAttribution = detail?.latest_attribution ?? null;
  const latestClickEvent = detail?.latest_click_event ?? null;
  const latestConversation = detail?.latest_conversation ?? null;
  const circulationStatus = detail?.circulation_status ?? null;
  const saleContextSummary = detail?.sale_context_summary ?? null;

  const readiness = useMemo(() => (item ? readinessState(item) : null), [item]);
  const decision = useMemo(() => (item ? decisionLabel(item) : null), [item]);
  const destinationOut = useMemo(() => destinationPreview(item), [item]);
  const readyForReading = useMemo(
    () => (item ? isReadyForReading(item) : false),
    [item]
  );

  const saleTrackingId =
    saleContextSummary?.tracking_id?.trim() || latestSession?.tracking_id?.trim() || null;
  const saleAdId =
    saleContextSummary?.ad_id?.trim() || latestSession?.ad_id?.trim() || null;
  const saleConversationId =
    saleContextSummary?.conversation_key?.trim() ||
    latestConversation?.conversation_key?.trim() ||
    null;
  const referenceCode =
    (
      saleContextSummary?.ref_code_human ||
      detail?.ref_code_human ||
      item?.ref_code ||
      item?.link_code ||
      ""
    ).trim() || null;

  const latestSaleRecordedAt =
    latestSale?.confirmed_at || latestSale?.created_at || null;
  const latestReadingUpdateAt =
    latestAttribution?.created_at || latestAttribution?.computed_at || null;
  const latestConversationTiming = useMemo(
    () =>
      resolveConversationDisplayTimestamp({
        occurredAt: latestConversation?.occurred_at || null,
        createdAt: latestConversation?.created_at || null,
      }),
    [latestConversation?.created_at, latestConversation?.occurred_at]
  );
  const latestConversationAt = latestConversationTiming.value;
  const latestSignalAt =
    latestConversationAt ||
    latestClickEvent?.clicked_at ||
    latestClickEvent?.created_at ||
    latestSession?.created_at ||
    latestSaleRecordedAt ||
    latestReadingUpdateAt ||
    item?.created_at ||
    null;

  const fallbackSaleSessionExpired = useMemo(() => {
    const expiresAt = latestSession?.expires_at;
    if (!expiresAt) return false;
    const expiresAtTime = new Date(expiresAt).getTime();
    if (Number.isNaN(expiresAtTime)) return true;
    return expiresAtTime <= Date.now();
  }, [latestSession?.expires_at]);

  const saleContextReady =
    saleContextSummary?.has_required_context ??
    Boolean(saleTrackingId && saleAdId && !fallbackSaleSessionExpired);

  const saleBlockedReason = useMemo(() => {
    if (saleContextSummary?.blocked_reason) return saleContextSummary.blocked_reason;
    if (!latestSession) return "Ainda não há conversa recente pronta para confirmar venda.";
    if (!saleTrackingId) return "Ainda não há conversa recente pronta para confirmar venda.";
    if (!saleAdId) return "Ainda não há conversa recente pronta para confirmar venda.";
    if (fallbackSaleSessionExpired)
      return "A última conversa deste link expirou. Gere uma conversa nova antes de confirmar venda.";
    return null;
  }, [
    fallbackSaleSessionExpired,
    latestSession,
    saleAdId,
    saleContextSummary?.blocked_reason,
    saleTrackingId,
  ]);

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

  async function handleToggleActive() {
    if (!item) return;

    const action = canDeactivate(item) ? "deactivate" : "reactivate";

    if (action === "deactivate") {
      const confirmed = window.confirm(
        "Ao desativar este link, um slot do seu plano será liberado para criar ou ativar outro. Deseja continuar?"
      );
      if (!confirmed) return;
    }

    setUpdatingAction(action);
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

        setErrorMessage(payload?.error || "Não foi possível atualizar este link.");
        return;
      }

      if (payload?.item) {
        setDetail((prev) => ({
          item: payload.item,
          latest_tracking_session: prev?.latest_tracking_session ?? null,
          latest_sale: prev?.latest_sale ?? null,
          latest_attribution: prev?.latest_attribution ?? null,
        }));
      }

      setSuccessMessage(
        action === "deactivate"
          ? "Link desativado com sucesso."
          : "Link reativado com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexão ao atualizar este link.");
    } finally {
      setUpdatingAction(null);
    }
  }

  async function handleSaleSubmit() {
    if (!item || !saleContextReady || !saleTrackingId || !saleAdId) {
      setSaleErrorMessage("Ainda não há conversa recente pronta para confirmar venda.");
      return;
    }

    const normalized = saleValueInput.replace(",", ".").trim();
    const revenue = Number(normalized);

    if (!normalized || !Number.isFinite(revenue) || revenue <= 0) {
      setSaleErrorMessage("Informe um valor de venda válido e maior que zero.");
      return;
    }

    setSaleSubmitting(true);
    setSaleErrorMessage(null);
    setSaleSuccessMessage(null);
    setErrorMessage(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setSaleErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const saleResponse = await fetch("/api/sale", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          tracking_id: saleTrackingId,
          ad_id: saleAdId,
          revenue,
        }),
      });

      const salePayload =
        (await saleResponse.json().catch(() => null)) as SaleApiResponse | null;

      if (!saleResponse.ok) {
        setSaleErrorMessage(
          salePayload?.error || "Não foi possível confirmar esta venda."
        );
        return;
      }

      setSaleSuccessMessage("Venda recebida.");
      setSaleValueInput("");

      const detailResponse = await fetch(`/api/tracking-links/${item.id}`, {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const detailPayload =
        (await detailResponse.json().catch(() => null)) as
          | TrackingLinkDetailResponse
          | null;

      if (!detailResponse.ok || !detailPayload?.item) {
        setErrorMessage(
          "Venda recebida, mas não foi possível atualizar os detalhes agora."
        );
        return;
      }

      setDetail(detailPayload);
    } catch {
      setSaleErrorMessage("Erro de conexão ao confirmar venda.");
    } finally {
      setSaleSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-6 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.28),transparent)]" />

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#F7D77A]">
                Detalhes do link
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-4xl">
                {loading ? "Carregando..." : item?.name || "Link sem nome"}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/80 sm:text-base">
                {item && decision
                  ? decision.explanation
                  : "Veja o que falta, o que este link já permite ler e qual é o próximo passo."}
              </p>

              {!loading && item && decision ? (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${chipClasses(
                      decision.tone
                    )}`}
                  >
                    {decision.label}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${
                      isOperationalTrackingLink(item)
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-slate-500/15 text-slate-300"
                    }`}
                  >
                    {isOperationalTrackingLink(item) ? "Link ativo" : "Link inativo"}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${chipClasses(
                      item.destination_type === "whatsapp" ? "gold" : "slate"
                    )}`}
                  >
                    {item.destination_type === "whatsapp"
                      ? "Canal WhatsApp"
                      : "Canal URL"}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links"
                className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
              >
                Voltar para meus links
              </Link>

              <Link
                href={readyForReading ? "/preview" : "/dashboard/tracking-links/new"}
                className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
              >
                {readyForReading ? "Ver primeira leitura" : "Criar novo link"}
              </Link>

              {!loading && item ? (
                <button
                  type="button"
                  onClick={handleToggleActive}
                  disabled={updatingAction !== null}
                  className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updatingAction
                    ? "Atualizando..."
                    : canDeactivate(item)
                      ? "Desativar"
                      : "Reativar"}
                </button>
              ) : null}
            </div>
          </div>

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
            <div className="mt-8 rounded-2xl border border-[#514532]/70 bg-[#171717] p-6 text-sm text-[#D5C4AB]/80">
              Carregando detalhes do link...
            </div>
          ) : null}

          {!loading && item && readiness && decision ? (
            <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <div className="space-y-6">
                <section className="rounded-[28px] border border-[#7B5D1D]/70 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.12),transparent_45%),linear-gradient(180deg,rgba(34,27,10,0.75),rgba(17,14,8,0.95))] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.34)]">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/90">
                    O que fazer agora
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-[#F7F3EE] sm:text-[30px]">
                    {decision.label}
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-[#E8D8BF]/90">
                    {readiness.description}
                  </p>
                  <p className="mt-2 text-xs text-[#D5C4AB]/80">
                    Proximo passo recomendado: {decision.ctaLabel}.
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#7B5D1D]/65 bg-black/20 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">
                        O que falta
                      </p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">
                        {hasDestination(item)
                          ? hasBinding(item)
                            ? "Estrutura principal completa."
                            : "Completar o vínculo da campanha."
                          : "Definir destino final do link."}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#7B5D1D]/65 bg-black/20 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">
                        Por que importa
                      </p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">
                        Quanto mais completo o contexto, mais clara fica a leitura.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href={decision.ctaHref}
                      className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                    >
                      {decision.ctaLabel}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.public_tracking_url, "hero-public")}
                      className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE] transition-colors hover:bg-[#2A2113]"
                    >
                      {copiedKey === "hero-public"
                        ? "Link copiado"
                        : "Copiar link público"}
                    </button>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Prova de vida do link
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                    Sinal mais recente
                  </h2>
                  {circulationStatus ? (
                    <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/70">
                      {circulationStatus.label}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm text-[#D5C4AB]/82">
                    {latestSignalAt
                      ? `Ultimo sinal em ${formatDateTime(latestSignalAt)} (${timeAgo(
                          latestSignalAt
                        )}).`
                      : "Ainda sem sinal real. Coloque este link em circulacao para gerar conversa."}
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Sessao recente
                      </p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">
                        {latestSession?.tracking_id
                          ? formatDateTime(latestSession.created_at)
                          : "Sem sessao recente"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Ultimo sinal de conversa
                      </p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">
                        {latestConversationAt
                          ? formatDateTime(latestConversationAt)
                          : latestConversationTiming.futureInconsistent
                            ? "Horario de conversa inconsistente"
                            : "Sem conversa recente"}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Referencia curta
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                    Codigo humano deste link
                  </h2>
                  <p className="mt-2 text-sm text-[#D5C4AB]/82">
                    Use essa referencia para reconhecer a origem da conversa depois.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                    <p className="break-all font-mono text-sm text-[#F7F3EE]">
                      {referenceCode || "Sem referencia curta"}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(referenceCode, "ref-code")}
                      disabled={!referenceCode}
                      className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {copiedKey === "ref-code" ? "Referencia copiada" : "Copiar referencia"}
                    </button>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Venda fechada por este link
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                    Confirmar venda
                  </h2>
                  <p className="mt-2 text-sm text-[#D5C4AB]/82">
                    Use esta acao quando uma conversa deste link virar venda.
                  </p>
                  <p className="mt-2 text-xs text-[#D5C4AB]/72">
                    Confirmacao enviada com: tracking_id{" "}
                    {saleContextSummary?.tracking_id || saleTrackingId || "—"}, ad_id{" "}
                    {saleContextSummary?.ad_id || saleAdId || "—"}, conversa{" "}
                    {saleContextSummary?.conversation_key || saleConversationId || "—"}.
                  </p>
                  <p className="mt-1 text-xs text-[#D5C4AB]/65">
                    Sessao base: {formatDateTime(saleContextSummary?.created_at || null)}. Expira
                    em {formatDateTime(saleContextSummary?.expires_at || null)}.
                  </p>

                  <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                    <label className="block">
                      <span className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Valor da venda
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        value={saleValueInput}
                        onChange={(event) => setSaleValueInput(event.target.value)}
                        disabled={!saleContextReady || saleSubmitting}
                        placeholder="0,00"
                        className="mt-2 w-full rounded-xl border border-[#514532]/80 bg-[#171717] px-3 py-2.5 text-sm text-[#F7F3EE] outline-none transition-colors placeholder:text-[#B8A58A]/55 focus:border-[#F7D77A]/45 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleSaleSubmit}
                      disabled={!saleContextReady || saleSubmitting}
                      className="rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-semibold text-[#2A1A00] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saleSubmitting ? "Confirmando..." : "Confirmar venda"}
                    </button>
                  </div>

                  {!saleContextReady && saleBlockedReason ? (
                    <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100">
                      {saleBlockedReason}
                    </div>
                  ) : null}

                  {saleErrorMessage ? (
                    <div className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
                      {saleErrorMessage}
                    </div>
                  ) : null}

                  {saleSuccessMessage ? (
                    <div className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                      {saleSuccessMessage}
                    </div>
                  ) : null}
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <SummaryCard
                    label="Estado do link"
                    value={isOperationalTrackingLink(item) ? "Ativo" : "Inativo"}
                    hint="Situacao operacional."
                  />
                  <SummaryCard
                    label="Campanha"
                    value={campaignLabel(item)}
                    hint={hasBinding(item) ? "Vinculo detectado." : "Vinculo parcial."}
                  />
                  <SummaryCard
                    label="Destino"
                    value={formatDestination(item)}
                    hint="Saída atual."
                  />
                  <SummaryCard
                    label="Prontidao"
                    value={readiness.label}
                    hint="Nivel atual para leitura."
                  />
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Destino do link
                      </p>
                      <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                        Para onde esse link leva
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.public_tracking_url, "public")}
                      className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                    >
                      {copiedKey === "public" ? "Link copiado" : "Copiar link público"}
                    </button>
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Destino final
                      </p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">
                        {formatDestination(item)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Preview de saída
                      </p>
                      <p className="mt-2 break-all text-sm text-[#F7F3EE]">
                        {destinationOut}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopy(destinationOut, "destination")}
                        className="mt-4 rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                      >
                        {copiedKey === "destination"
                          ? "Destino copiado"
                          : "Copiar destino"}
                      </button>
                    </div>
                  </div>

                  {item.destination_type === "whatsapp" ? (
                    <div className="mt-4 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Mensagem pronta
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-[#F7F3EE]">
                        {exampleMessage(item.prefill_message)}
                      </p>
                    </div>
                  ) : null}
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Organização e vínculo
                  </p>
                  <h3 className="mt-2 text-lg font-semibold text-[#F7F3EE]">
                    Resumo rápido
                  </h3>
                  <div className="mt-4">
                    <HumanBindingSummary item={item} />
                  </div>

                  <details className="mt-4 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                    <summary className="cursor-pointer text-sm font-medium text-[#F7F3EE]">
                      Ver detalhes técnicos
                    </summary>
                    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      <TechnicalField label="utm_source" value={item.utm_source || "—"} />
                      <TechnicalField label="utm_medium" value={item.utm_medium || "—"} />
                      <TechnicalField label="utm_campaign" value={item.utm_campaign || "—"} />
                      <TechnicalField label="utm_content" value={item.utm_content || "—"} />
                      <TechnicalField label="utm_term" value={item.utm_term || "—"} />
                      <TechnicalField label="campaign_id" value={item.campaign_id || "—"} />
                      <TechnicalField label="adset_id" value={item.adset_id || "—"} />
                      <TechnicalField label="ad_id" value={item.ad_id || "—"} />
                      <TechnicalField label="ad_account_id" value={item.ad_account_id || "—"} />
                    </div>
                  </details>
                </section>
              </div>

              <aside className="space-y-6">
                <section className="rounded-[24px] border border-[#514532]/65 bg-[linear-gradient(180deg,rgba(22,22,22,0.92),rgba(14,14,14,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Timeline
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="relative pl-5">
                      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-[#F7D77A]" />
                      <p className="text-sm font-medium text-[#F7F3EE]">Link criado</p>
                      <p className="mt-1 text-xs text-[#D5C4AB]/75">
                        {formatDateTime(item.created_at)}
                      </p>
                    </div>
                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          latestSession?.tracking_id ? "bg-emerald-300" : "bg-slate-500"
                        }`}
                      />
                      <p className="text-sm font-medium text-[#F7F3EE]">
                        Ultimo evento de conversa
                      </p>
                      <p className="mt-1 text-xs text-[#D5C4AB]/75">
                        {latestConversationAt
                          ? formatDateTime(latestConversationAt)
                          : latestConversationTiming.futureInconsistent
                            ? "Horario de conversa inconsistente"
                            : "Sem evento de conversa recente"}
                      </p>
                    </div>
                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          latestSale?.created_at ? "bg-emerald-300" : "bg-slate-500"
                        }`}
                      />
                      <p className="text-sm font-medium text-[#F7F3EE]">Ultima venda</p>
                      <p className="mt-1 text-xs text-[#D5C4AB]/75">
                        {latestSale?.created_at
                          ? `${formatMoney(
                              latestSale.revenue ?? latestSale.value
                            )} em ${formatDateTime(latestSale.created_at)}`
                          : "Sem venda registrada"}
                      </p>
                    </div>
                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          latestAttribution?.created_at ? "bg-emerald-300" : "bg-slate-500"
                        }`}
                      />
                      <p className="text-sm font-medium text-[#F7F3EE]">
                        Ultima leitura calculada
                      </p>
                      <p className="mt-1 text-xs text-[#D5C4AB]/75">
                        {latestAttribution?.created_at
                          ? formatDateTime(latestAttribution.created_at)
                          : "Sem leitura calculada ainda"}
                      </p>
                    </div>
                  </div>
                </section>

                <details className="rounded-[24px] border border-[#514532]/60 bg-[linear-gradient(180deg,rgba(22,22,22,0.92),rgba(14,14,14,0.94))] p-5">
                  <summary className="cursor-pointer text-sm font-semibold text-[#D5C4AB]/88">
                    Resumo técnico
                  </summary>
                  <div className="mt-4 space-y-3">
                    <TechnicalField label="id" value={item.id} />
                    <TechnicalField
                      label="caminho_publico"
                      value={shortPublicPath(item)}
                    />
                    <TechnicalField label="canal" value={sourceLabel(item)} />
                    <TechnicalField
                      label="ref_code"
                      value={referenceCode || "—"}
                    />
                    <TechnicalField
                      label="tracking_id_recente"
                      value={latestSession?.tracking_id || "—"}
                    />
                    <TechnicalField
                      label="conversation_key_recente"
                      value={saleConversationId || "—"}
                    />
                    <TechnicalField
                      label="order_id_recente"
                      value={latestAttribution?.order_id || "—"}
                    />
                    <TechnicalField
                      label="atualizado"
                      value={timeAgo(
                        latestAttribution?.created_at ||
                          latestSale?.created_at ||
                          latestSession?.created_at ||
                          item.created_at
                      )}
                    />
                  </div>
                </details>
              </aside>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

