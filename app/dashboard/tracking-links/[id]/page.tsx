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

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function canDeactivate(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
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

function initialsFromName(value: string | null): string {
  const base = (value || "Origem").trim();
  const parts = base.split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) return "OR";

  return parts
    .map((part) => part.charAt(0).toUpperCase())
    .join("")
    .slice(0, 2);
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
  if (!prefillMessage) {
    return "Olá! Vim pelo anúncio. [ref: XXXXXXX]";
  }

  if (prefillMessage.includes("{ref}")) {
    return prefillMessage.replace(/\{ref\}/g, "XXXXXXX");
  }

  return `${prefillMessage} [ref: XXXXXXX]`;
}

function sourceLabel(item: TrackingLinkItem): string {
  if (item.utm_source?.trim()) return item.utm_source.trim();
  if (item.destination_type === "whatsapp") return "WhatsApp";
  return "Origem direta";
}

function mediumLabel(item: TrackingLinkItem): string {
  if (item.utm_medium?.trim()) return item.utm_medium.trim();
  if (item.destination_type === "whatsapp") return "Click to WhatsApp";
  return "Link rastreável";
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
  if (item.destination_type === "whatsapp") {
    return Boolean(item.phone_number?.trim());
  }

  if (item.destination_type === "url") {
    return Boolean(item.destination_url?.trim());
  }

  return false;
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

function readinessState(item: TrackingLinkItem): {
  label: string;
  description: string;
  tone: "emerald" | "amber" | "slate";
} {
  const hasPublicLink = Boolean(item.public_tracking_url);
  const completeDestination = hasDestination(item);
  const completeBinding = hasBinding(item);

  if (item.active !== false && hasPublicLink && completeDestination && completeBinding) {
    return {
      label: "Origem pronta",
      description: "Link público válido, destino definido e campanha já identificável.",
      tone: "emerald",
    };
  }

  if (item.active !== false && hasPublicLink && completeDestination) {
    return {
      label: "Quase pronta",
      description: "Já pode rastrear, mas ainda falta vínculo melhor com campanha ou anúncio.",
      tone: "amber",
    };
  }

  return {
    label: "Precisa completar",
    description: "Ainda falta destino, vínculo ou ativação para virar uma origem forte no produto.",
    tone: "slate",
  };
}

function decisionLabel(item: TrackingLinkItem): {
  label: string;
  explanation: string;
  tone: "emerald" | "amber" | "slate";
} {
  const ready = readinessState(item);

  if (ready.tone === "emerald") {
    return {
      label: "Manter em circulação",
      explanation:
        "Essa origem já está bem estruturada para alimentar o tracking e entrar nas leituras seguintes.",
      tone: "emerald",
    };
  }

  if (ready.tone === "amber") {
    return {
      label: "Amarrar melhor a campanha",
      explanation:
        "O link já existe e pode captar sinal, mas vale fechar melhor o contexto para ganhar clareza depois.",
      tone: "amber",
    };
  }

  return {
    label: "Completar antes de escalar",
    explanation:
      "Sem vínculo ou destino bem definido, essa origem ainda não vira leitura confiável no Radar.",
    tone: "slate",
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
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
        {label}
      </p>
      <p className="mt-3 text-xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm text-slate-400">{hint}</p>
    </div>
  );
}

export default function TrackingLinkDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<TrackingLinkItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [updatingAction, setUpdatingAction] = useState<"deactivate" | "reactivate" | null>(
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
          setItem(null);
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
          if (!active) return;
          setItem(null);
          setErrorMessage(payload?.error || "Não foi possível carregar esta origem.");
          return;
        }

        const items = Array.isArray(payload?.items) ? payload.items : [];
        const found = items.find((entry) => entry.id === id) || null;

        if (!active) return;

        if (!found) {
          setItem(null);
          setErrorMessage("Origem não encontrada.");
          return;
        }

        setItem(found);
      } catch {
        if (!active) return;
        setItem(null);
        setErrorMessage("Erro de conexão ao carregar a origem.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (!id) {
      setLoading(false);
      setErrorMessage("ID da origem inválido.");
      return;
    }

    void load();

    return () => {
      active = false;
    };
  }, [id, supabase]);

  const readiness = useMemo(
    () => (item ? readinessState(item) : null),
    [item]
  );

  const decision = useMemo(
    () => (item ? decisionLabel(item) : null),
    [item]
  );

  const destinationOut = useMemo(() => destinationPreview(item), [item]);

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
        "Ao desativar esta origem, um slot do seu plano será liberado para criar ou ativar outra. Deseja continuar?"
      );

      if (!confirmed) {
        return;
      }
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

        setErrorMessage(payload?.error || "NÃ£o foi possÃ­vel atualizar esta origem.");
        return;
      }

      if (payload?.item) {
        setItem(payload.item);
      }

      setSuccessMessage(
        action === "deactivate"
          ? "Origem desativada com sucesso. Um slot foi liberado no seu plano."
          : "Origem reativada com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexÃ£o ao atualizar esta origem.");
    } finally {
      setUpdatingAction(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-3xl border border-slate-800/80 bg-[radial-gradient(circle_at_top_right,_rgba(34,211,238,0.08),_transparent_30%),linear-gradient(180deg,_rgba(2,6,23,0.82)_0%,_rgba(2,6,23,0.68)_100%)] p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.22em] text-cyan-200">
                Dossiê da origem
              </p>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {loading ? "Carregando..." : item?.name || "Origem sem nome"}
              </h1>

              <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
                Veja o contexto desta origem, confirme o vínculo com campanha e prepare
                a base que depois vai alimentar leituras mais profundas no produto.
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
                    {isOperationalTrackingLink(item) ? "Origem ativa" : "Origem inativa"}
                  </span>

                  {item.archived_at ? (
                    <span className="inline-flex rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                      Arquivada
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links"
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
              >
                Voltar para library
              </Link>

              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Criar nova origem
              </Link>

              {!loading && item ? (
                <button
                  type="button"
                  onClick={handleToggleActive}
                  disabled={updatingAction !== null}
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updatingAction
                    ? "Atualizando..."
                    : canDeactivate(item)
                      ? "Desativar origem"
                      : "Reativar origem"}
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
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-300">
              Carregando dossiê da origem...
            </div>
          ) : null}

          {!loading && item && readiness && decision ? (
            <div className="mt-8 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-6">
                <section className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
                  <div className="rounded-3xl border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.85)_0%,rgba(8,15,30,0.65)_100%)] p-5">
                    <div className="flex h-full min-h-[320px] flex-col justify-between rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.10),_transparent_45%),linear-gradient(180deg,rgba(15,23,42,0.65)_0%,rgba(2,6,23,0.85)_100%)] p-5">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-slate-300">
                          {mediumLabel(item)}
                        </span>

                        <span
                          className={`rounded-full border px-3 py-1 text-[11px] font-medium ${chipClasses(
                            item.destination_type === "whatsapp" ? "cyan" : "slate"
                          )}`}
                        >
                          {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                        </span>
                      </div>

                      <div className="mt-8">
                        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                          Referência visual
                        </p>
                        <div className="mt-4 flex h-36 w-36 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.04] text-5xl font-semibold text-white">
                          {initialsFromName(item.name)}
                        </div>

                        <p className="mt-5 text-lg font-semibold text-white">
                          {item.name || "Origem sem nome"}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          {campaignLabel(item)}
                        </p>
                      </div>

                      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                          URL pública
                        </p>
                        <p className="mt-2 break-all font-mono text-xs text-slate-300">
                          {item.public_tracking_url || "Ainda sem URL pública"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Decisão operacional agora
                      </p>
                      <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
                        {decision.label}
                      </p>
                      <p className="mt-3 text-sm leading-6 text-slate-300">
                        {decision.explanation}
                      </p>

                      <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                        <p className="text-sm font-medium text-white">
                          Estado da origem
                        </p>
                        <p className="mt-2 text-sm text-slate-300">
                          {readiness.description}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <SummaryCard
                        label="Origem"
                        value={sourceLabel(item)}
                        hint="Como essa entrada está sendo identificada hoje."
                      />
                      <SummaryCard
                        label="Campanha"
                        value={campaignLabel(item)}
                        hint="Nome ou referência principal associada."
                      />
                      <SummaryCard
                        label="Criada em"
                        value={formatDate(item.created_at)}
                        hint={timeAgo(item.created_at)}
                      />
                      <SummaryCard
                        label="Rastreio"
                        value={readiness.label}
                        hint="Prontidão atual para alimentar o produto."
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Destino e saída
                      </p>
                      <h2 className="mt-2 text-xl font-semibold text-white">
                        Para onde essa origem leva
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopy(item.public_tracking_url, "public")}
                      className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                    >
                      {copiedKey === "public" ? "Link copiado" : "Copiar link público"}
                    </button>
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Destino final
                      </p>
                      <p className="mt-2 text-sm text-white">{formatDestination(item)}</p>
                      <p className="mt-3 text-sm text-slate-400">
                        {item.destination_type === "whatsapp"
                          ? "Entrada orientada a conversa direta."
                          : "Redirecionamento para página externa."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Preview de saída
                      </p>
                      <p className="mt-2 break-all text-sm text-white">{destinationOut}</p>

                      <button
                        type="button"
                        onClick={() => handleCopy(destinationOut, "destination")}
                        className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                      >
                        {copiedKey === "destination" ? "Destino copiado" : "Copiar destino"}
                      </button>
                    </div>
                  </div>

                  {item.destination_type === "whatsapp" ? (
                    <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Mensagem de entrada
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-white">
                        {exampleMessage(item.prefill_message)}
                      </p>
                    </div>
                  ) : null}
                </section>

                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                    Organização e vínculo
                  </p>

                  <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        utm_source
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_source || "—"}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        utm_medium
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_medium || "—"}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        utm_campaign
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_campaign || "—"}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        utm_content
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_content || "—"}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        utm_term
                      </p>
                      <p className="mt-2 text-sm text-white">{item.utm_term || "—"}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        campaign_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.campaign_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        adset_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.adset_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        ad_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.ad_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 md:col-span-2 xl:col-span-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        ad_account_id
                      </p>
                      <p className="mt-2 break-all text-sm text-white">
                        {item.ad_account_id || "—"}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              <aside className="space-y-6">
                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                    Timeline da origem
                  </p>

                  <div className="mt-5 space-y-4">
                    <div className="relative pl-5">
                      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-cyan-300" />
                      <p className="text-sm font-medium text-white">Origem criada</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {formatDateTime(item.created_at)}
                      </p>
                    </div>

                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          item.active !== false ? "bg-emerald-300" : "bg-slate-500"
                        }`}
                      />
                      <p className="text-sm font-medium text-white">
                        {item.active !== false ? "Origem marcada como ativa" : "Origem está inativa"}
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Estado atual que determina se ela segue em circulação.
                      </p>
                    </div>

                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          hasBinding(item) ? "bg-emerald-300" : "bg-amber-300"
                        }`}
                      />
                      <p className="text-sm font-medium text-white">
                        {hasBinding(item)
                          ? "Campanha já identificável"
                          : "Campanha ainda pede amarração"}
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        {hasBinding(item)
                          ? "Já existe contexto suficiente para diferenciar melhor essa origem."
                          : "Vale fechar melhor o vínculo com anúncio, UTM ou campanha."}
                      </p>
                    </div>

                    <div className="relative pl-5">
                      <span
                        className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                          readiness.tone === "emerald"
                            ? "bg-emerald-300"
                            : readiness.tone === "amber"
                              ? "bg-amber-300"
                              : "bg-slate-500"
                        }`}
                      />
                      <p className="text-sm font-medium text-white">
                        Próxima leitura no Radar
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Essa origem ainda não mostra métrica consolidada aqui, mas já prepara o
                        caminho para leitura posterior por desempenho.
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                    Resumo técnico
                  </p>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">ID interno</p>
                      <p className="mt-1 break-all text-sm font-semibold text-white">
                        {item.id}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Slug público</p>
                      <p className="mt-1 break-all text-sm font-semibold text-white">
                        {shortPublicPath(item)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                      <p className="text-sm text-slate-300">Criada em</p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {formatDateTime(item.created_at)}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-3xl border border-cyan-400/20 bg-cyan-500/10 p-5">
                  <p className="text-sm font-semibold text-cyan-200">
                    O que esta página resolve hoje
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-100">
                    Este dossiê organiza bem a origem, o vínculo e a prontidão. A leitura
                    quantitativa por cliques, conversas, vendas e retorno entra no próximo passo,
                    quando essa origem passar a consumir serving real por desempenho.
                  </p>
                </section>
              </aside>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
