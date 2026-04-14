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

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function formatShortDate(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function getInvestmentSourceLabel(source: InvestmentSource): string {
  if (source === "manual") return "Manual";
  if (source === "imported") return "Importado";
  return "Não informado";
}

function getInvestmentModeLabel(mode: InvestmentMode | null): string {
  if (mode === "daily") return "por dia";
  if (mode === "last_7d") return "últimos 7 dias";
  return "-";
}

function getLatestSignalLabel(params: {
  latestSession: LatestTrackingSession | null;
  latestSale: LatestSale | null;
  latestAttribution: LatestAttribution | null;
}): string {
  if (params.latestAttribution?.created_at || params.latestAttribution?.computed_at) {
    return "Atribuição registrada";
  }

  if (params.latestSale?.confirmed_at || params.latestSale?.created_at) {
    return "Venda registrada";
  }

  if (params.latestSession?.created_at) {
    return "Sessão recente";
  }

  return "Sem sinal recente";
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

        const detailResponse = await fetch(`/api/tracking-links/${id}`, {
          method: "GET",
          cache: "no-store",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const detailPayload = (await detailResponse.json().catch(() => null)) as
          | TrackingLinkDetailResponse
          | null;

        if (!detailResponse.ok || !detailPayload?.item) {
          if (!active) return;
          setDetail(null);
          setErrorMessage(
            detailPayload?.error || "Não foi possível carregar este link."
          );
          return;
        }

        if (!active) return;
        setDetail(detailPayload);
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
  const investment = detail?.investment_context ?? null;
  const latestSession = detail?.latest_tracking_session ?? null;
  const latestSale = detail?.latest_sale ?? null;
  const latestAttribution = detail?.latest_attribution ?? null;

  useEffect(() => {
    if (!investment || investmentEditorOpen) return;
    setInvestmentMode(investment.mode ?? "daily");
    setInvestmentValueInput(
      typeof investment.value === "number" ? String(investment.value) : ""
    );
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
    ? "Ainda não há conversa recente pronta para registrar venda."
    : null;

  const lastSignalAt =
    latestAttribution?.created_at ||
    latestAttribution?.computed_at ||
    latestSale?.confirmed_at ||
    latestSale?.created_at ||
    latestSession?.created_at ||
    null;

  const latestSignalLabel = getLatestSignalLabel({
    latestSession,
    latestSale,
    latestAttribution,
  });

  const statusLabel = item
    ? isOperationalTrackingLink(item)
      ? "Ativa"
      : "Inativa"
    : "-";

  async function handleCopy(value: string | null, key: string) {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setErrorMessage("Não foi possível copiar agora.");
    }
  }

  async function reloadDetail(accessToken: string) {
    const response = await fetch(`/api/tracking-links/${id}`, {
      method: "GET",
      cache: "no-store",
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const payload = (await response.json().catch(() => null)) as
      | TrackingLinkDetailResponse
      | null;

    if (!response.ok || !payload?.item) {
      throw new Error(payload?.error || "Não foi possível atualizar os detalhes.");
    }

    setDetail(payload);
  }

  async function handleToggleActive() {
    if (!item) return;

    const action = isOperationalTrackingLink(item) ? "deactivate" : "reactivate";

    if (action === "deactivate") {
      const confirmed = window.confirm(
        "Ao desativar esta origem, um slot do seu plano será liberado. Deseja continuar?"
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

      const payload = (await response.json().catch(() => null)) as
        | TrackingLinkPatchResponse
        | null;

      if (!response.ok) {
        if (payload?.code === "TRACKING_LINK_LIMIT_REACHED") {
          const limitLabel =
            typeof payload.limit === "number"
              ? payload.limit
              : "o limite do seu plano";
          setErrorMessage(
            payload.error ||
              `Você atingiu ${limitLabel} links ativos no plano. Desative outro link antes de reativar este.`
          );
          return;
        }

        setErrorMessage(payload?.error || "Não foi possível atualizar esta origem.");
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

      setSuccessMessage(
        action === "deactivate"
          ? "Origem desativada com sucesso."
          : "Origem reativada com sucesso."
      );
    } catch {
      setErrorMessage("Erro de conexão ao atualizar esta origem.");
    } finally {
      setUpdatingAction(null);
    }
  }

  async function handleSaveInvestment() {
    if (!item) return;

    const normalized = investmentValueInput.replace(",", ".").trim();
    const value = Number(normalized);

    if (!normalized || !Number.isFinite(value) || value < 0) {
      setInvestmentError("Informe um valor válido para salvar o investimento.");
      return;
    }

    setSavingInvestment(true);
    setInvestmentError(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setInvestmentError("Sessão expirada. Faça login novamente.");
        return;
      }

      const response = await fetch(`/api/tracking-links/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "update_investment",
          mode: investmentMode,
          value,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | TrackingLinkPatchResponse
        | null;

      if (!response.ok) {
        setInvestmentError(payload?.error || "Não foi possível salvar o investimento.");
        return;
      }

      await reloadDetail(session.access_token);
      setInvestmentEditorOpen(false);
      setSuccessMessage("Investimento salvo.");
    } catch {
      setInvestmentError("Erro de conexão ao salvar investimento.");
    } finally {
      setSavingInvestment(false);
    }
  }

  async function handleSaleSubmit() {
    if (!item || !saleContextReady || !saleTrackingId || !saleAdId) {
      setSaleErrorMessage(
        "Ainda não há conversa recente pronta para registrar venda."
      );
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

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setSaleErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const response = await fetch("/api/sale", {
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

      const payload = (await response.json().catch(() => null)) as
        | SaleApiResponse
        | null;

      if (!response.ok) {
        setSaleErrorMessage(
          payload?.error || "Não foi possível confirmar esta venda."
        );
        return;
      }

      await reloadDetail(session.access_token);
      setSaleSuccessMessage("Venda registrada.");
      setSaleValueInput("");
    } catch {
      setSaleErrorMessage("Erro de conexão ao confirmar venda.");
    } finally {
      setSaleSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />

      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="mt-4 overflow-hidden rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-6 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-8">
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/tracking-links"
              className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] hover:bg-[#222222]"
            >
              Voltar para meus links
            </Link>
            {item ? (
              <button
                type="button"
                onClick={handleToggleActive}
                disabled={updatingAction !== null}
                className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] hover:bg-[#222222] disabled:opacity-60"
              >
                {updatingAction
                  ? "Atualizando..."
                  : isOperationalTrackingLink(item)
                    ? "Desativar"
                    : "Reativar"}
              </button>
            ) : null}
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
              Carregando detalhes da origem...
            </div>
          ) : null}

          {!loading && item ? (
            <div className="mt-8 space-y-8">
              <section className="rounded-[28px] border border-[#7B5D1D]/70 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.12),transparent_45%),linear-gradient(180deg,rgba(34,27,10,0.75),rgba(17,14,8,0.95))] p-6">
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/90">
                      Link
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold text-[#F7F3EE] sm:text-4xl">
                      {item.name?.trim() || "Origem sem nome"}
                    </h1>
                    <div className="mt-4 inline-flex rounded-full border border-[#7B5D1D]/70 bg-[#FFB800]/10 px-3 py-1 text-xs font-medium text-[#F7D77A]">
                      {statusLabel}
                    </div>
                  </div>

                  <div className="min-w-[240px] rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                      Link público desta origem
                    </p>
                    <p className="mt-2 text-lg font-semibold text-[#F7F3EE]">
                      {item.slug ? `/r/${item.slug}` : "Sem slug"}
                    </p>
                    <p className="mt-1 text-xs text-[#D5C4AB]/75">
                      Criado em {formatShortDate(item.created_at)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.public_tracking_url, "public-link")}
                      className="mt-4 inline-flex min-h-11 items-center justify-center rounded-2xl border border-[#514532]/80 bg-[#171717] px-4 text-sm text-[#E5E2E1]"
                    >
                      {copiedKey === "public-link" ? "Link copiado" : "Copiar link"}
                    </button>
                  </div>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">
                      Último sinal
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#F7F3EE]">
                      {latestSignalLabel}
                    </p>
                    <p className="mt-1 text-xs text-[#D5C4AB]/75">
                      {formatDateTime(lastSignalAt)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">
                      Investimento atual
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#F7F3EE]">
                      {formatMoney(investment?.value ?? null)}
                    </p>
                    <p className="mt-1 text-xs text-[#D5C4AB]/75">
                      {getInvestmentSourceLabel(investment?.source ?? "not_informed")} · {getInvestmentModeLabel(investment?.mode ?? null)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-4">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/65">
                      Contexto para venda
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#F7F3EE]">
                      {saleContextReady ? "Pronto para confirmar" : "Aguardando conversa recente"}
                    </p>
                    <p className="mt-1 text-xs text-[#D5C4AB]/75">
                      Expira em {formatDateTime(latestSession?.expires_at || null)}
                    </p>
                  </div>
                </div>
              </section>

              <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-6">
                  <section className="rounded-[26px] border border-[#7B5D1D]/70 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.12),transparent_55%),linear-gradient(180deg,rgba(37,30,12,0.90),rgba(18,15,9,0.96))] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.26)]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/85">
                          Ação principal
                        </p>
                        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE]">
                          Editar investimento
                        </h2>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#E8D8BF]/90">
                          Atualize quanto esta origem recebe para comparar gasto e retorno com mais clareza.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setInvestmentEditorOpen((current) => !current)}
                        className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#FFB800] px-5 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
                      >
                        {investmentEditorOpen ? "Fechar edição" : "Editar investimento"}
                      </button>
                    </div>

                    <div className="mt-6 rounded-2xl border border-[#7B5D1D]/60 bg-black/20 p-5">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                        Investimento deste link
                      </p>
                      <p className="mt-3 text-3xl font-semibold text-[#F7F3EE]">
                        {formatMoney(investment?.value ?? null)}
                      </p>
                      <p className="mt-2 text-sm text-[#D5C4AB]/82">
                        {getInvestmentSourceLabel(investment?.source ?? "not_informed")} · {getInvestmentModeLabel(investment?.mode ?? null)}
                      </p>
                      <p className="mt-1 text-xs text-[#D5C4AB]/70">
                        Atualizado em {formatDateTime(investment?.updated_at ?? null)}
                      </p>
                    </div>

                    {investmentEditorOpen ? (
                      <div className="mt-6 rounded-2xl border border-[#7B5D1D]/60 bg-[#111111]/78 p-5">
                        <div className="inline-flex rounded-full border border-[#514532]/80 bg-[#171717] p-1">
                          <button
                            type="button"
                            onClick={() => setInvestmentMode("daily")}
                            className={`rounded-full px-4 py-2 text-sm ${
                              investmentMode === "daily"
                                ? "bg-[#FFB800] text-[#2A1A00]"
                                : "text-[#D5C4AB]/80"
                            }`}
                          >
                            Por dia
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvestmentMode("last_7d")}
                            className={`rounded-full px-4 py-2 text-sm ${
                              investmentMode === "last_7d"
                                ? "bg-[#FFB800] text-[#2A1A00]"
                                : "text-[#D5C4AB]/80"
                            }`}
                          >
                            Últimos 7 dias
                          </button>
                        </div>

                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={investmentValueInput}
                          onChange={(event) => setInvestmentValueInput(event.target.value)}
                          placeholder="0,00"
                          className="mt-4 w-full rounded-2xl border border-[#514532]/80 bg-[#171717] px-4 py-3 text-base text-[#F7F3EE] outline-none"
                        />

                        {investmentError ? (
                          <div className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
                            {investmentError}
                          </div>
                        ) : null}

                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={handleSaveInvestment}
                            disabled={savingInvestment}
                            className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#FFB800] px-5 text-sm font-semibold text-[#2A1A00] disabled:opacity-60"
                          >
                            {savingInvestment ? "Salvando..." : "Salvar investimento"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvestmentEditorOpen(false)}
                            className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-[#514532]/80 bg-[#171717] px-5 text-sm text-[#E5E2E1]"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </section>

                  <section className="rounded-[26px] border border-emerald-500/35 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.12),transparent_55%),linear-gradient(180deg,rgba(9,28,23,0.92),rgba(9,18,16,0.96))] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.22)]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-200/85">
                          Ação principal
                        </p>
                        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE]">
                          Registrar venda
                        </h2>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#D5F2E8]/88">
                          Confirme a venda desta origem quando a conversa realmente fechar.
                        </p>
                      </div>

                      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-right">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/70">
                          Contexto atual
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[#F7F3EE]">
                          {saleContextReady ? "Pronto para confirmar" : "Aguardando conversa recente"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                      <div>
                        <label className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/70">
                          Valor da venda
                        </label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          inputMode="decimal"
                          value={saleValueInput}
                          onChange={(event) => setSaleValueInput(event.target.value)}
                          disabled={!saleContextReady || saleSubmitting}
                          placeholder="0,00"
                          className="mt-2 w-full rounded-2xl border border-emerald-400/20 bg-[#0E1715] px-4 py-3 text-base text-[#F7F3EE] outline-none disabled:opacity-60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleSaleSubmit}
                        disabled={!saleContextReady || saleSubmitting}
                        className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#FFB800] px-5 text-sm font-semibold text-[#2A1A00] disabled:opacity-60"
                      >
                        {saleSubmitting ? "Registrando..." : "Registrar venda"}
                      </button>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl border border-emerald-400/15 bg-black/15 p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/60">
                          tracking_id usado
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[#F7F3EE] break-all">
                          {saleTrackingId || "-"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-400/15 bg-black/15 p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/60">
                          Sessão expira em
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[#F7F3EE]">
                          {formatDateTime(latestSession?.expires_at || null)}
                        </p>
                      </div>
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
                </div>

                <div className="space-y-6">
                  <section className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">
                      Histórico desta origem
                    </p>
                    <div className="mt-5 grid gap-4">
                      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">
                          Última sessão
                        </p>
                        <p className="mt-2 text-sm text-[#F7F3EE]">
                          {formatDateTime(latestSession?.created_at || null)}
                        </p>
                        <p className="mt-1 text-xs text-[#D5C4AB]/75 break-all">
                          tracking_id: {latestSession?.tracking_id || "-"}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">
                          Última venda
                        </p>
                        <p className="mt-2 text-sm text-[#F7F3EE]">
                          {formatMoney(latestSale?.revenue ?? latestSale?.value ?? null)}
                        </p>
                        <p className="mt-1 text-xs text-[#D5C4AB]/75">
                          {formatDateTime(
                            latestSale?.confirmed_at || latestSale?.created_at || null
                          )}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">
                          Última atribuição
                        </p>
                        <p className="mt-2 text-sm text-[#F7F3EE]">
                          {formatDateTime(
                            latestAttribution?.created_at ||
                              latestAttribution?.computed_at ||
                              null
                          )}
                        </p>
                        <p className="mt-1 text-xs text-[#D5C4AB]/75 break-all">
                          order_id: {latestAttribution?.order_id || "-"}
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              </section>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
