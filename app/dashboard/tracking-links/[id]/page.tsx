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

function initialsFromName(value: string | null): string {
  const base = (value || "Link").trim();
  const parts = base.split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "LI";
  return parts.map((part) => part.charAt(0).toUpperCase()).join("").slice(0, 2);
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

function isReadyForReading(item: TrackingLinkItem): boolean {
  return isOperationalTrackingLink(item) && Boolean(item.public_tracking_url) && hasDestination(item) && hasBinding(item);
}

function chipClasses(tone: "emerald" | "amber" | "slate" | "gold") {
  if (tone === "emerald") return "border-emerald-400/20 bg-emerald-500/10 text-emerald-300";
  if (tone === "amber") return "border-amber-400/20 bg-amber-400/10 text-amber-200";
  if (tone === "gold") return "border-[#7B5D1D]/60 bg-[#FFB800]/10 text-[#F7D77A]";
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

  if (isReadyForReading(item)) {
    return {
      label: "Pronto para leitura",
      description: "O link está ativo, com destino definido e contexto suficiente para sustentar uma leitura melhor depois.",
      tone: "emerald",
    };
  }

  if (item.active !== false && hasPublicLink && completeDestination) {
    return {
      label: "Coletando sinais",
      description: "O link já pode captar sinais, mas ainda vale amarrar melhor a campanha ou o anúncio.",
      tone: "amber",
    };
  }

  return {
    label: "Precisa completar",
    description: "Ainda falta destino, vínculo ou ativação para esse link ganhar leitura mais confiável.",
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
      label: "Seguir para a leitura",
      explanation:
        "Este link já está bem montado para alimentar a próxima leitura e começar a mostrar o que merece atenção.",
      tone: "emerald",
    };
  }

  if (ready.tone === "amber") {
    return {
      label: "Amarrar melhor a campanha",
      explanation:
        "O link já existe e já pode captar sinal, mas vale fechar melhor o contexto para a leitura ficar mais clara depois.",
      tone: "amber",
    };
  }

  return {
    label: "Completar antes de usar mais",
    explanation:
      "Sem vínculo ou destino bem definido, este link ainda não ajuda tanto a leitura do produto.",
    tone: "slate",
  };
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[22px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_14px_40px_rgba(0,0,0,0.24)]">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">{label}</p>
      <p className="mt-3 text-xl font-semibold text-[#F7F3EE]">{value}</p>
      <p className="mt-2 text-sm text-[#D5C4AB]/75">{hint}</p>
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
  const [updatingAction, setUpdatingAction] = useState<"deactivate" | "reactivate" | null>(null);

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
          setErrorMessage(payload?.error || "Não foi possível carregar este link.");
          return;
        }

        const items = Array.isArray(payload?.items) ? payload.items : [];
        const found = items.find((entry) => entry.id === id) || null;

        if (!active) return;

        if (!found) {
          setItem(null);
          setErrorMessage("Link não encontrado.");
          return;
        }

        setItem(found);
      } catch {
        if (!active) return;
        setItem(null);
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

  const readiness = useMemo(() => (item ? readinessState(item) : null), [item]);
  const decision = useMemo(() => (item ? decisionLabel(item) : null), [item]);
  const destinationOut = useMemo(() => destinationPreview(item), [item]);
  const readyForReading = useMemo(() => (item ? isReadyForReading(item) : false), [item]);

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
        (await response.json().catch(() => null)) as TrackingLinkPatchResponse | null;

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
        setItem(payload.item);
      }

      setSuccessMessage(
        action === "deactivate"
          ? "Link desativado com sucesso. Um slot foi liberado no seu plano."
          : "Link reativado com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexão ao atualizar este link.");
    } finally {
      setUpdatingAction(null);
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#F7D77A]">Detalhes do link</p>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-4xl">
                {loading ? "Carregando..." : item?.name || "Link sem nome"}
              </h1>

              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/80 sm:text-base">
                Veja como este link está montado, confirme o vínculo com a campanha e prepare uma base mais clara para a próxima leitura.
              </p>

              {!loading && item && decision ? (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${chipClasses(decision.tone === "emerald" ? "emerald" : decision.tone === "amber" ? "amber" : "slate")}`}>
                    {decision.label}
                  </span>

                  <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${
                    isOperationalTrackingLink(item)
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-slate-500/15 text-slate-300"
                  }`}>
                    {isOperationalTrackingLink(item) ? "Link ativo" : "Link inativo"}
                  </span>

                  {item.archived_at ? (
                    <span className="inline-flex rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                      Arquivado
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/tracking-links" className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]">
                Voltar para meus links
              </Link>

              {readyForReading ? (
                <Link href="/preview" className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]">
                  Ver leitura
                </Link>
              ) : (
                <Link href="/dashboard/tracking-links/new" className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]">
                  Criar novo link
                </Link>
              )}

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

          {errorMessage ? <div className="mt-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">{errorMessage}</div> : null}
          {successMessage ? <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">{successMessage}</div> : null}

          {loading ? (
            <div className="mt-8 rounded-2xl border border-[#514532]/70 bg-[#171717] p-6 text-sm text-[#D5C4AB]/80">
              Carregando detalhes do link...
            </div>
          ) : null}

          {!loading && item && readiness && decision ? (
            <div className="mt-8 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-6">
                <section className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
                  <div className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                    <div className="flex h-full min-h-[320px] flex-col justify-between rounded-2xl border border-[#514532]/60 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_44%),linear-gradient(180deg,rgba(27,27,27,0.94),rgba(17,17,17,0.94))] p-5">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full border border-[#514532]/60 bg-[#171717] px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/70">{mediumLabel(item)}</span>
                        <span className={`rounded-full border px-3 py-1 text-[11px] font-medium ${chipClasses(item.destination_type === "whatsapp" ? "gold" : "slate")}`}>
                          {item.destination_type === "whatsapp" ? "WhatsApp" : "URL"}
                        </span>
                      </div>

                      <div className="mt-8">
                        <p className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">Referência visual</p>
                        <div className="mt-4 flex h-36 w-36 items-center justify-center rounded-3xl border border-[#514532]/65 bg-[#171717] text-5xl font-semibold text-[#F7F3EE]">
                          {initialsFromName(item.name)}
                        </div>

                        <p className="mt-5 text-lg font-semibold text-[#F7F3EE]">{item.name || "Link sem nome"}</p>
                        <p className="mt-1 text-sm text-[#D5C4AB]/75">{campaignLabel(item)}</p>
                      </div>

                      <div className="mt-8 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">URL pública</p>
                        <p className="mt-2 break-all font-mono text-xs text-[#D5C4AB]">{item.public_tracking_url || "Ainda sem URL pública"}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">O que fazer agora</p>
                      <p className="mt-3 text-2xl font-semibold tracking-tight text-[#F7F3EE]">{decision.label}</p>
                      <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/82">{decision.explanation}</p>

                      <div className="mt-5 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                        <p className="text-sm font-medium text-[#F7F3EE]">Estado do link</p>
                        <p className="mt-2 text-sm text-[#D5C4AB]/82">{readiness.description}</p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <SummaryCard label="Canal" value={sourceLabel(item)} hint="Como esse link está sendo identificado hoje." />
                      <SummaryCard label="Campanha" value={campaignLabel(item)} hint="Nome ou referência principal associada." />
                      <SummaryCard label="Criado em" value={formatDate(item.created_at)} hint={timeAgo(item.created_at)} />
                      <SummaryCard label="Prontidão" value={readiness.label} hint="Quanto esse link já ajuda a próxima leitura." />
                    </div>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Destino do link</p>
                      <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">Para onde esse link leva</h2>
                    </div>

                    <button type="button" onClick={() => handleCopy(item.public_tracking_url, "public")} className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]">
                      {copiedKey === "public" ? "Link copiado" : "Copiar link público"}
                    </button>
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Destino final</p>
                      <p className="mt-2 text-sm text-[#F7F3EE]">{formatDestination(item)}</p>
                      <p className="mt-3 text-sm text-[#D5C4AB]/75">
                        {item.destination_type === "whatsapp"
                          ? "Entrada orientada a conversa direta."
                          : "Redirecionamento para página externa."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Preview de saída</p>
                      <p className="mt-2 break-all text-sm text-[#F7F3EE]">{destinationOut}</p>

                      <button type="button" onClick={() => handleCopy(destinationOut, "destination")} className="mt-4 rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]">
                        {copiedKey === "destination" ? "Destino copiado" : "Copiar destino"}
                      </button>
                    </div>
                  </div>

                  {item.destination_type === "whatsapp" ? (
                    <div className="mt-4 rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Mensagem pronta</p>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-[#F7F3EE]">{exampleMessage(item.prefill_message)}</p>
                    </div>
                  ) : null}
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Organização e vínculo</p>

                  <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[
                      ["utm_source", item.utm_source || "—"],
                      ["utm_medium", item.utm_medium || "—"],
                      ["utm_campaign", item.utm_campaign || "—"],
                      ["utm_content", item.utm_content || "—"],
                      ["utm_term", item.utm_term || "—"],
                      ["campaign_id", item.campaign_id || "—"],
                      ["adset_id", item.adset_id || "—"],
                      ["ad_id", item.ad_id || "—"],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">{label}</p>
                        <p className="mt-2 break-all text-sm text-[#F7F3EE]">{value}</p>
                      </div>
                    ))}

                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4 md:col-span-2 xl:col-span-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">ad_account_id</p>
                      <p className="mt-2 break-all text-sm text-[#F7F3EE]">{item.ad_account_id || "—"}</p>
                    </div>
                  </div>
                </section>
              </div>

              <aside className="space-y-6">
                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Linha do tempo do link</p>

                  <div className="mt-5 space-y-4">
                    <div className="relative pl-5">
                      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-[#F7D77A]" />
                      <p className="text-sm font-medium text-[#F7F3EE]">Link criado</p>
                      <p className="mt-1 text-sm text-[#D5C4AB]/75">{formatDateTime(item.created_at)}</p>
                    </div>

                    <div className="relative pl-5">
                      <span className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${isOperationalTrackingLink(item) ? "bg-emerald-300" : "bg-slate-500"}`} />
                      <p className="text-sm font-medium text-[#F7F3EE]">{isOperationalTrackingLink(item) ? "Link em circulação" : "Link fora de circulação"}</p>
                      <p className="mt-1 text-sm text-[#D5C4AB]/75">Estado atual que determina se ele segue alimentando o produto.</p>
                    </div>

                    <div className="relative pl-5">
                      <span className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${hasBinding(item) ? "bg-emerald-300" : "bg-amber-300"}`} />
                      <p className="text-sm font-medium text-[#F7F3EE]">{hasBinding(item) ? "Campanha já identificável" : "Campanha ainda pede amarração"}</p>
                      <p className="mt-1 text-sm text-[#D5C4AB]/75">{hasBinding(item) ? "Já existe contexto melhor para diferenciar esse link." : "Vale fechar melhor o vínculo com anúncio, UTM ou campanha."}</p>
                    </div>

                    <div className="relative pl-5">
                      <span className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${readiness.tone === "emerald" ? "bg-emerald-300" : readiness.tone === "amber" ? "bg-amber-300" : "bg-slate-500"}`} />
                      <p className="text-sm font-medium text-[#F7F3EE]">Próxima leitura</p>
                      <p className="mt-1 text-sm text-[#D5C4AB]/75">{readyForReading ? "Esse link já pode sustentar uma leitura mais útil." : "Esse link ainda prepara a base para a próxima leitura."}</p>
                    </div>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-5">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">Resumo técnico</p>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-sm text-[#D5C4AB]/75">ID interno</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[#F7F3EE]">{item.id}</p>
                    </div>

                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-sm text-[#D5C4AB]/75">Caminho público</p>
                      <p className="mt-1 break-all text-sm font-semibold text-[#F7F3EE]">{shortPublicPath(item)}</p>
                    </div>

                    <div className="rounded-2xl border border-[#514532]/60 bg-[#171717] p-4">
                      <p className="text-sm text-[#D5C4AB]/75">Criado em</p>
                      <p className="mt-1 text-sm font-semibold text-[#F7F3EE]">{formatDateTime(item.created_at)}</p>
                    </div>
                  </div>
                </section>

                <section className="rounded-[28px] border border-[#7B5D1D]/70 bg-[#FFB800]/10 p-5">
                  <p className="text-sm font-semibold text-[#F7D77A]">Próximo passo</p>
                  <p className="mt-2 text-sm leading-6 text-[#F7F3EE]">
                    {readyForReading
                      ? "Este link já está bem montado para entrar na próxima leitura e mostrar o que merece atenção."
                      : "Feche melhor destino e vínculo. Quando esse link estiver pronto, a leitura ganha mais clareza."}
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
