"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type InvestmentMode = "daily" | "last_7d";
type InvestmentSource = "not_informed" | "manual" | "imported";

type TrackingLinkItem = {
  id: string;
  name: string | null;
  slug: string | null;
  active: boolean | null;
  archived_at?: string | null;
  ad_id: string | null;
  created_at: string | null;
  public_tracking_url: string | null;
};

type LatestTrackingSession = {
  tracking_id: string | null;
  ad_id: string | null;
  created_at: string | null;
  expires_at: string | null;
};

type LatestSale = {
  revenue: number | null;
  value: number | null;
  confirmed_at: string | null;
  created_at: string | null;
};

type LatestAttribution = {
  created_at: string | null;
  computed_at: string | null;
  order_id: string | null;
};

type InvestmentContext = {
  state: "not_informed" | "manual" | "manual_stale" | "imported";
  source: InvestmentSource;
  mode: InvestmentMode | null;
  value: number | null;
  updated_at: string | null;
};

type TrackingLinkDetailResponse = {
  item?: TrackingLinkItem;
  investment_context?: InvestmentContext | null;
  latest_tracking_session?: LatestTrackingSession | null;
  latest_sale?: LatestSale | null;
  latest_attribution?: LatestAttribution | null;
  error?: string;
};

type TrackingLinkPatchResponse = {
  item?: TrackingLinkItem;
  code?: string;
  limit?: number;
  error?: string;
};

type SaleApiResponse = { error?: string };

type PreviewAvailabilityResponse = {
  previewMode: "none" | "partial" | "full";
  canOpenPreview: boolean;
  hasSignals: boolean;
  source: string | null;
  recommendedHref: string;
  recommendedLabel: string;
};

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function formatShortDate(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function getJourney(preview: PreviewAvailabilityResponse | null): { title: string; description: string } {
  const mode = preview?.previewMode ?? "none";

  if (mode === "full") {
    return {
      title: "Sua leitura ja pode ser aberta",
      description: "Voce ja tem sinais suficientes para seguir com mais clareza.",
    };
  }

  if (mode === "partial") {
    return {
      title: "Sua leitura inicial ja pode ser aberta",
      description: "Ja existe sinal real, mas a comparacao forte ainda esta em formacao.",
    };
  }

  if (preview?.recommendedHref === "/dashboard/tracking-links/new") {
    return {
      title: "Seu proximo passo e criar uma origem nova",
      description: "Ainda falta sinal suficiente para abrir a leitura.",
    };
  }

  return {
    title: "Enriqueca sua leitura com o que ja rodou",
    description: "Conecte Meta e Google para trazer mais contexto para sua leitura.",
  };
}

function getInvestmentSourceLabel(source: InvestmentSource): string {
  if (source === "manual") return "Manual";
  if (source === "imported") return "Importado";
  return "Nao informado";
}

function getInvestmentModeLabel(mode: InvestmentMode | null): string {
  if (mode === "daily") return "por dia";
  if (mode === "last_7d") return "ultimos 7 dias";
  return "-";
}

export default function TrackingLinkDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TrackingLinkDetailResponse | null>(null);
  const [previewAvailability, setPreviewAvailability] = useState<PreviewAvailabilityResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [updatingAction, setUpdatingAction] = useState<"deactivate" | "reactivate" | null>(null);

  const [investmentEditorOpen, setInvestmentEditorOpen] = useState(false);
  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>("daily");
  const [investmentValueInput, setInvestmentValueInput] = useState("");
  const [savingInvestment, setSavingInvestment] = useState(false);
  const [investmentError, setInvestmentError] = useState<string | null>(null);

  const [saleValueInput, setSaleValueInput] = useState("");
  const [saleSubmitting, setSaleSubmitting] = useState(false);
  const [saleErrorMessage, setSaleErrorMessage] = useState<string | null>(null);
  const [saleSuccessMessage, setSaleSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMessage(null);
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) {
          if (!active) return;
          setDetail(null);
          setPreviewAvailability(null);
          setErrorMessage("Sessao expirada. Faca login novamente.");
          return;
        }

        const headers = { Authorization: `Bearer ${session.access_token}` };
        const [detailResponse, previewResponse] = await Promise.all([
          fetch(`/api/tracking-links/${id}`, { method: "GET", cache: "no-store", headers }),
          fetch("/api/preview-availability", { method: "GET", cache: "no-store", headers }),
        ]);

        const [detailPayload, previewPayload] = await Promise.all([
          detailResponse.json().catch(() => null) as Promise<TrackingLinkDetailResponse | null>,
          previewResponse.json().catch(() => null) as Promise<PreviewAvailabilityResponse | null>,
        ]);

        if (!detailResponse.ok || !detailPayload?.item) {
          if (!active) return;
          setDetail(null);
          setPreviewAvailability(null);
          setErrorMessage(detailPayload?.error || "Nao foi possivel carregar este link.");
          return;
        }

        if (!active) return;
        setDetail(detailPayload);
        setPreviewAvailability(previewResponse.ok ? previewPayload : null);
      } catch {
        if (!active) return;
        setDetail(null);
        setPreviewAvailability(null);
        setErrorMessage("Erro de conexao ao carregar o link.");
      } finally {
        if (active) setLoading(false);
      }
    }

    if (!id) {
      setLoading(false);
      setErrorMessage("ID do link invalido.");
      return;
    }

    void load();
    return () => { active = false; };
  }, [id, supabase]);

  const item = detail?.item ?? null;
  const investment = detail?.investment_context ?? null;
  const latestSession = detail?.latest_tracking_session ?? null;
  const latestSale = detail?.latest_sale ?? null;
  const latestAttribution = detail?.latest_attribution ?? null;

  useEffect(() => {
    if (!investment || investmentEditorOpen) return;
    setInvestmentMode(investment.mode ?? "daily");
    setInvestmentValueInput(typeof investment.value === "number" ? String(investment.value) : "");
  }, [investment, investmentEditorOpen]);

  const saleTrackingId = latestSession?.tracking_id?.trim() || null;
  const saleAdId = latestSession?.ad_id?.trim() || null;
  const saleSessionExpired = useMemo(() => {
    const expiresAt = latestSession?.expires_at;
    if (!expiresAt) return false;
    const time = new Date(expiresAt).getTime();
    if (Number.isNaN(time)) return true;
    return time <= Date.now();
  }, [latestSession?.expires_at]);

  const saleContextReady = Boolean(saleTrackingId && saleAdId && !saleSessionExpired);
  const saleBlockedReason = !saleContextReady
    ? "Ainda nao ha conversa recente pronta para registrar venda."
    : null;

  const previewMode = previewAvailability?.previewMode ?? "none";
  const decisionCtaHref = previewAvailability?.recommendedHref ?? "/connect-ads";
  const decisionCtaLabel =
    previewMode === "full"
      ? "Abrir leitura"
      : previewMode === "partial"
        ? "Abrir leitura inicial"
        : "Continuar ativacao";
  const secondaryJourneyHref = previewMode !== "none"
    ? "/preview"
    : `/dashboard/tracking-links/${id}`;
  const secondaryJourneyLabel = previewMode === "full"
    ? "Abrir leitura"
    : previewMode === "partial"
      ? "Abrir leitura inicial"
    : "Acompanhar esta origem";
  const journey = useMemo(() => getJourney(previewAvailability), [previewAvailability]);

  async function handleCopy(value: string | null, key: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setErrorMessage("Nao foi possivel copiar agora.");
    }
  }

  async function reloadDetail(accessToken: string) {
    const response = await fetch(`/api/tracking-links/${id}`, {
      method: "GET",
      cache: "no-store",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const payload = (await response.json().catch(() => null)) as TrackingLinkDetailResponse | null;
    if (!response.ok || !payload?.item) {
      throw new Error(payload?.error || "Nao foi possivel atualizar os detalhes.");
    }
    setDetail(payload);
  }

  async function handleToggleActive() {
    if (!item) return;
    const action = isOperationalTrackingLink(item) ? "deactivate" : "reactivate";

    if (action === "deactivate") {
      const confirmed = window.confirm(
        "Ao desativar esta origem, um slot do seu plano sera liberado. Deseja continuar?"
      );
      if (!confirmed) return;
    }

    setUpdatingAction(action);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        setErrorMessage("Sessao expirada. Faca login novamente.");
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

      const payload = (await response.json().catch(() => null)) as TrackingLinkPatchResponse | null;

      if (!response.ok) {
        if (payload?.code === "TRACKING_LINK_LIMIT_REACHED") {
          const limitLabel = typeof payload.limit === "number" ? payload.limit : "o limite do seu plano";
          setErrorMessage(
            payload.error ||
              `Voce atingiu ${limitLabel} links ativos no plano. Desative outro link antes de reativar este.`
          );
          return;
        }
        setErrorMessage(payload?.error || "Nao foi possivel atualizar esta origem.");
        return;
      }

      if (payload?.item) {
        setDetail((prev) => ({
          item: payload.item,
          investment_context: prev?.investment_context ?? null,
          latest_tracking_session: prev?.latest_tracking_session ?? null,
          latest_sale: prev?.latest_sale ?? null,
          latest_attribution: prev?.latest_attribution ?? null,
        }));
      }

      setSuccessMessage(action === "deactivate" ? "Origem desativada com sucesso." : "Origem reativada com sucesso.");
    } catch {
      setErrorMessage("Erro de conexao ao atualizar esta origem.");
    } finally {
      setUpdatingAction(null);
    }
  }

  async function handleSaveInvestment() {
    if (!item) return;

    const normalized = investmentValueInput.replace(",", ".").trim();
    const value = Number(normalized);
    if (!normalized || !Number.isFinite(value) || value < 0) {
      setInvestmentError("Informe um valor valido para salvar o investimento.");
      return;
    }

    setSavingInvestment(true);
    setInvestmentError(null);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        setInvestmentError("Sessao expirada. Faca login novamente.");
        return;
      }

      const response = await fetch(`/api/tracking-links/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "update_investment", mode: investmentMode, value }),
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinkPatchResponse | null;
      if (!response.ok) {
        setInvestmentError(payload?.error || "Nao foi possivel salvar o investimento.");
        return;
      }

      await reloadDetail(session.access_token);
      setInvestmentEditorOpen(false);
      setSuccessMessage("Investimento salvo.");
    } catch {
      setInvestmentError("Erro de conexao ao salvar investimento.");
    } finally {
      setSavingInvestment(false);
    }
  }

  async function handleSaleSubmit() {
    if (!item || !saleContextReady || !saleTrackingId || !saleAdId) {
      setSaleErrorMessage("Ainda nao ha conversa recente pronta para registrar venda.");
      return;
    }

    const normalized = saleValueInput.replace(",", ".").trim();
    const revenue = Number(normalized);
    if (!normalized || !Number.isFinite(revenue) || revenue <= 0) {
      setSaleErrorMessage("Informe um valor de venda valido e maior que zero.");
      return;
    }

    setSaleSubmitting(true);
    setSaleErrorMessage(null);
    setSaleSuccessMessage(null);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        setSaleErrorMessage("Sessao expirada. Faca login novamente.");
        return;
      }

      const response = await fetch("/api/sale", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ tracking_id: saleTrackingId, ad_id: saleAdId, revenue }),
      });

      const payload = (await response.json().catch(() => null)) as SaleApiResponse | null;
      if (!response.ok) {
        setSaleErrorMessage(payload?.error || "Nao foi possivel confirmar esta venda.");
        return;
      }

      await reloadDetail(session.access_token);
      setSaleSuccessMessage("Venda registrada.");
      setSaleValueInput("");
    } catch {
      setSaleErrorMessage("Erro de conexao ao confirmar venda.");
    } finally {
      setSaleSubmitting(false);
    }
  }

  const lastSignal =
    latestAttribution?.created_at ||
    latestAttribution?.computed_at ||
    latestSale?.confirmed_at ||
    latestSale?.created_at ||
    latestSession?.created_at ||
    null;

  const statusLabel = item ? (isOperationalTrackingLink(item) ? "Ativa" : "Inativa") : "-";

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="mt-4 overflow-hidden rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-6 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-8">
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/tracking-links" className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] hover:bg-[#222222]">Voltar para meus links</Link>
            <Link href="/dashboard/tracking-links/new" className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] hover:bg-[#222222]">Criar novo link</Link>
            {item ? (
              <button type="button" onClick={handleToggleActive} disabled={updatingAction !== null} className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] hover:bg-[#222222] disabled:opacity-60">
                {updatingAction ? "Atualizando..." : isOperationalTrackingLink(item) ? "Desativar" : "Reativar"}
              </button>
            ) : null}
          </div>

          {errorMessage ? <div className="mt-6 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">{errorMessage}</div> : null}
          {successMessage ? <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">{successMessage}</div> : null}

          {loading ? (
            <div className="mt-8 rounded-2xl border border-[#514532]/70 bg-[#171717] p-6 text-sm text-[#D5C4AB]/80">Carregando detalhes da origem...</div>
          ) : null}

          {!loading && item ? (
            <div className="mt-8 space-y-8">
              <section className="rounded-[28px] border border-[#7B5D1D]/70 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.12),transparent_45%),linear-gradient(180deg,rgba(34,27,10,0.75),rgba(17,14,8,0.95))] p-6">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/90">Origem</p>
                <h1 className="mt-2 text-3xl font-semibold text-[#F7F3EE] sm:text-4xl">{item.name?.trim() || "Origem sem nome"}</h1>
                <div className="mt-4 inline-flex rounded-full border border-[#7B5D1D]/70 bg-[#FFB800]/10 px-3 py-1 text-xs font-medium text-[#F7D77A]">{statusLabel}</div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4"><p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">Fonte de investimento</p><p className="mt-2 text-sm font-semibold text-[#F7F3EE]">{getInvestmentSourceLabel(investment?.source ?? "not_informed")}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">{formatMoney(investment?.value ?? null)} {getInvestmentModeLabel(investment?.mode ?? null)}</p></div>
                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4"><p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">Ultimo sinal</p><p className="mt-2 text-sm font-semibold text-[#F7F3EE]">{lastSignal ? "Sinal recente" : "Sem sinal recente"}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">{formatDateTime(lastSignal)}</p></div>
                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4"><p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">Caminho publico</p><p className="mt-2 text-sm font-semibold text-[#F7F3EE]">{item.slug ? `/r/${item.slug}` : "Sem slug"}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">Criado em {formatShortDate(item.created_at)}</p></div>
                </div>

                <h2 className="mt-6 text-2xl font-semibold text-[#F7F3EE]">{journey.title}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[#E8D8BF]/90">{journey.description}</p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" onClick={() => handleCopy(item.public_tracking_url, "hero-public")} className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE] hover:bg-[#2A2113]">{copiedKey === "hero-public" ? "Link copiado" : "Copiar link"}</button>
                  <button type="button" onClick={() => setInvestmentEditorOpen((current) => !current)} className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE] hover:bg-[#2A2113]">Editar investimento</button>
                  <Link href={decisionCtaHref} className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]">{decisionCtaLabel}</Link>
                </div>

                <div className="mt-6 rounded-2xl border border-[#7B5D1D]/65 bg-black/20 p-4">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">Investimento desta origem</p>
                  <p className="mt-2 text-sm text-[#F7F3EE]">{formatMoney(investment?.value ?? null)} {getInvestmentModeLabel(investment?.mode ?? null)}</p>
                  <p className="mt-1 text-xs text-[#D5C4AB]/75">Fonte: {getInvestmentSourceLabel(investment?.source ?? "not_informed")} · Atualizado em {formatDateTime(investment?.updated_at ?? null)}</p>

                  {investmentEditorOpen ? (
                    <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#111111]/70 p-4">
                      <div className="inline-flex rounded-full border border-[#514532]/80 bg-[#171717] p-1">
                        <button type="button" onClick={() => setInvestmentMode("daily")} className={`rounded-full px-4 py-2 text-sm ${investmentMode === "daily" ? "bg-[#FFB800] text-[#2A1A00]" : "text-[#D5C4AB]/80"}`}>Por dia</button>
                        <button type="button" onClick={() => setInvestmentMode("last_7d")} className={`rounded-full px-4 py-2 text-sm ${investmentMode === "last_7d" ? "bg-[#FFB800] text-[#2A1A00]" : "text-[#D5C4AB]/80"}`}>Ultimos 7 dias</button>
                      </div>
                      <input type="number" min="0" step="0.01" inputMode="decimal" value={investmentValueInput} onChange={(event) => setInvestmentValueInput(event.target.value)} placeholder="0,00" className="mt-4 w-full rounded-xl border border-[#514532]/80 bg-[#171717] px-3 py-2.5 text-sm text-[#F7F3EE] outline-none" />
                      {investmentError ? <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{investmentError}</div> : null}
                      <div className="mt-4 flex gap-3"><button type="button" onClick={handleSaveInvestment} disabled={savingInvestment} className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00] disabled:opacity-60">{savingInvestment ? "Salvando..." : "Salvar"}</button><button type="button" onClick={() => setInvestmentEditorOpen(false)} className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1]">Cancelar</button></div>
                    </div>
                  ) : null}
                </div>
              </section>

              <section className="rounded-[24px] border border-[#514532]/65 bg-[linear-gradient(180deg,rgba(22,22,22,0.92),rgba(14,14,14,0.94))] p-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">O que esta origem ja mostrou</p>
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">Ultima sessao</p><p className="mt-2 text-sm text-[#F7F3EE]">{formatDateTime(latestSession?.created_at || null)}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">tracking_id: {latestSession?.tracking_id || "-"}</p></div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">Ultima venda</p><p className="mt-2 text-sm text-[#F7F3EE]">{formatMoney(latestSale?.revenue ?? latestSale?.value ?? null)}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">{formatDateTime(latestSale?.confirmed_at || latestSale?.created_at || null)}</p></div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">Ultima atribuicao</p><p className="mt-2 text-sm text-[#F7F3EE]">{formatDateTime(latestAttribution?.created_at || latestAttribution?.computed_at || null)}</p><p className="mt-1 text-xs text-[#D5C4AB]/75">order_id: {latestAttribution?.order_id || "-"}</p></div>
                </div>
              </section>

              <section className="rounded-[24px] border border-[#7B5D1D]/70 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.09),transparent_60%),linear-gradient(180deg,rgba(34,27,10,0.7),rgba(17,14,8,0.92))] p-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#F7D77A]/85">O que fazer agora</p>
                <h3 className="mt-2 text-xl font-semibold text-[#F7F3EE]">{journey.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#E8D8BF]/90">{journey.description}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link href={decisionCtaHref} className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]">{decisionCtaLabel}</Link>
                  <button type="button" onClick={() => { const el = document.getElementById("sale-form"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE]">Registrar venda</button>
                  <Link href="/dashboard/tracking-links" className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE]">Ver meus links</Link>
                  <Link href={secondaryJourneyHref} className="rounded-xl border border-[#7B5D1D]/65 bg-black/20 px-4 py-2 text-sm text-[#F7F3EE]">{secondaryJourneyLabel}</Link>
                </div>

                <div id="sale-form" className="mt-6 rounded-2xl border border-[#514532]/70 bg-[#111111]/70 p-4">
                  <p className="text-sm font-semibold text-[#F7F3EE]">Registrar venda desta origem</p>
                  <p className="mt-1 text-sm text-[#D5C4AB]/82">Use esta acao quando a conversa desta origem virar venda.</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                    <input type="number" min="0.01" step="0.01" inputMode="decimal" value={saleValueInput} onChange={(event) => setSaleValueInput(event.target.value)} disabled={!saleContextReady || saleSubmitting} placeholder="0,00" className="w-full rounded-xl border border-[#514532]/80 bg-[#171717] px-3 py-2.5 text-sm text-[#F7F3EE] outline-none disabled:opacity-60" />
                    <button type="button" onClick={handleSaleSubmit} disabled={!saleContextReady || saleSubmitting} className="rounded-xl bg-[#FFB800] px-4 py-2.5 text-sm font-semibold text-[#2A1A00] disabled:opacity-60">{saleSubmitting ? "Registrando..." : "Confirmar venda"}</button>
                  </div>
                  {!saleContextReady && saleBlockedReason ? <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100">{saleBlockedReason}</div> : null}
                  {saleErrorMessage ? <div className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{saleErrorMessage}</div> : null}
                  {saleSuccessMessage ? <div className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">{saleSuccessMessage}</div> : null}
                </div>
              </section>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

