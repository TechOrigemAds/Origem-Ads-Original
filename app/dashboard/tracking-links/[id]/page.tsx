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

type DecisionContext = {
  action: string | null;
  decision: string | null;
  explanation: string | null;
  confidence_score: number | null;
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
  decision_context?: DecisionContext | null;
  error?: string;
};

type TrackingLinkPatchResponse = {
  item?: TrackingLinkItem;
  code?: string;
  limit?: number;
  error?: string;
};

type ReceiptApiResponse = {
  ok?: boolean;
  receipt?: boolean;
  tracking_id?: string;
  order_key?: string;
  idempotency_key?: string;
  duplicate?: boolean;
  error?: string;
};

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

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
        active
          ? "border-emerald-400/18 bg-emerald-400/10 text-emerald-200"
          : "border-white/10 bg-white/[0.04] text-[#D8D1C7]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-300" : "bg-white/40"}`}
      />
      {active ? "Ativa" : "Inativa"}
    </span>
  );
}

function TimelineItem({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta: string;
}) {
  return (
    <div className="border-b border-white/6 pb-4 last:border-b-0 last:pb-0">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">{label}</p>
      <p className="mt-2 text-sm font-medium text-[#F7F3EE] tabular-nums">{value}</p>
      <p className="mt-1 break-all font-mono text-xs leading-5 text-[#D5C4AB]/62">{meta}</p>
    </div>
  );
}


function ContextLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/6 py-3 last:border-b-0 last:pb-0">
      <p className="text-xs text-[#CFC5B1]/56">{label}</p>
      <p className="text-right text-sm text-[#F7F3EE]">{value}</p>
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
  const [updatingAction, setUpdatingAction] = useState<"deactivate" | "reactivate" | null>(null);

  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>("daily");
  const [investmentValueInput, setInvestmentValueInput] = useState("");
  const [savingInvestment, setSavingInvestment] = useState(false);
  const [investmentError, setInvestmentError] = useState<string | null>(null);

  const [saleReferenceInput, setSaleReferenceInput] = useState("");
  const [saleValueInput, setSaleValueInput] = useState("");
  const [saleExternalOrderInput, setSaleExternalOrderInput] = useState("");
  const [saleNotesInput, setSaleNotesInput] = useState("");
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
          setErrorMessage(detailPayload?.error || "Não foi possível carregar este link.");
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
    if (!investment) return;
    setInvestmentMode(investment.mode ?? "daily");
    setInvestmentValueInput(typeof investment.value === "number" ? String(investment.value) : "");
  }, [investment]);

  const saleSessionExpired = useMemo(() => {
    const expiresAt = latestSession?.expires_at;
    if (!expiresAt) return false;
    const time = new Date(expiresAt).getTime();
    if (Number.isNaN(time)) return true;
    return time <= Date.now();
  }, [latestSession?.expires_at]);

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

  const latestSaleValue = formatMoney(latestSale?.revenue ?? latestSale?.value ?? null);
  const isActive = item ? isOperationalTrackingLink(item) : false;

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
            typeof payload.limit === "number" ? payload.limit : "o limite do seu plano";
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
          decision_context: prev?.decision_context ?? null,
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
      setInvestmentError(null);
      setSuccessMessage("Investimento salvo.");
    } catch {
      setInvestmentError("Erro de conexão ao salvar investimento.");
    } finally {
      setSavingInvestment(false);
    }
  }

  async function handleSaleSubmit() {
    const referenceRaw = saleReferenceInput.trim();
    const normalized = saleValueInput.replace(",", ".").trim();
    const revenue = Number(normalized);

    if (!referenceRaw) {
      setSaleErrorMessage("Informe o código da conversa.");
      return;
    }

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

      const body: Record<string, unknown> = {
        tracking_id: referenceRaw,
        revenue,
        currency: "BRL",
      };

      const externalOrder = saleExternalOrderInput.trim();
      const notes = saleNotesInput.trim();
      if (externalOrder) body.external_order_id = externalOrder;
      if (notes) body.notes = notes;

      const response = await fetch("/api/receipt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as ReceiptApiResponse | null;

      if (!response.ok) {
        if (response.status === 401) {
          setSaleErrorMessage("Sessão expirada. Faça login novamente.");
        } else if (response.status === 404) {
          setSaleErrorMessage("Código não encontrado ou expirado.");
        } else {
          setSaleErrorMessage(
            typeof payload?.error === "string"
              ? payload.error
              : "Não foi possível registrar esta venda."
          );
        }
        return;
      }

      if (payload?.duplicate) {
        setSaleSuccessMessage("Venda registrada. A leitura do Radar pode levar alguns instantes.");
      } else {
        setSaleSuccessMessage("Venda registrada. A leitura do Radar pode levar alguns instantes.");
      }

      setSaleValueInput("");
      setSaleExternalOrderInput("");
      setSaleNotesInput("");
      await reloadDetail(session.access_token);
    } catch {
      setSaleErrorMessage("Erro de conexão ao confirmar venda.");
    } finally {
      setSaleSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0A0A0B] px-4 py-6 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_top,rgba(255,210,120,0.06),transparent_38%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-80 w-[560px] bg-[radial-gradient(circle_at_top_right,rgba(130,180,160,0.05),transparent_60%)]" />

      <div className="relative mx-auto max-w-[1240px]">
        <ProductNav />

        <section className="mt-4 rounded-[26px] border border-white/7 bg-[linear-gradient(180deg,rgba(18,18,20,0.94),rgba(11,11,12,0.98))] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.30)] backdrop-blur-sm sm:p-5">
          {!item ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/dashboard/tracking-links"
                className="inline-flex min-h-10 items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.025] px-4 text-sm text-[#E5E2E1] transition hover:bg-white/[0.05]"
              >
                Voltar
              </Link>
            </div>
          ) : null}
          {errorMessage ? (
            <div className="mt-5 rounded-[21px] border border-red-500/35 bg-red-500/10 px-5 py-3 text-sm text-red-200">
              {errorMessage}
            </div>
          ) : null}

          {successMessage ? (
            <div className="mt-5 rounded-[21px] border border-emerald-500/35 bg-emerald-500/10 px-5 py-3 text-sm text-emerald-200">
              {successMessage}
            </div>
          ) : null}

          {loading ? (
            <div className="mt-8 rounded-[21px] border border-white/6 bg-white/[0.02] px-5 py-8 text-sm text-[#D5C4AB]/80">
              Carregando detalhes da origem...
            </div>
          ) : null}

          {!loading && item ? (
            <div className="mt-4 space-y-5">
              <section className="border-b border-white/8 pb-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusBadge active={isActive} />
                      <h1 className="min-w-0 truncate text-[30px] font-semibold tracking-tight text-[#F7F3EE] sm:text-[34px]">
                        {item.name?.trim() || "Origem sem nome"}
                      </h1>
                    </div>

                    <div className="mt-3 flex min-h-11 items-center gap-3 rounded-[15px] border border-white/6 bg-white/[0.025] px-4 py-2">
                      <p className="min-w-0 flex-1 truncate font-mono text-sm text-[#D5C4AB]/76">
                        {item.slug ? `/r/${item.slug}` : "Sem slug"}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.public_tracking_url, "public-link")}
                        className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-[12px] border border-white/10 bg-white/[0.03] px-4 text-sm text-[#E5E2E1] transition hover:bg-white/[0.05]"
                      >
                        {copiedKey === "public-link" ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
                    <Link
                      href="/dashboard/tracking-links"
                      className="inline-flex min-h-10 items-center justify-center rounded-[13px] border border-white/8 bg-white/[0.025] px-4 text-sm text-[#E5E2E1] transition hover:bg-white/[0.05]"
                    >
                      Voltar
                    </Link>
                    <button
                      type="button"
                      onClick={handleToggleActive}
                      disabled={updatingAction !== null}
                      className="inline-flex min-h-10 items-center justify-center rounded-[13px] border border-white/10 bg-white/[0.03] px-4 text-sm text-[#E5E2E1] transition hover:bg-white/[0.05] disabled:opacity-60"
                    >
                      {updatingAction
                        ? "Atualizando..."
                        : isActive
                          ? "Desativar"
                          : "Reativar"}
                    </button>
                  </div>
                </div>
              </section>
              <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
                <section className="rounded-[20px] border border-[#7E6940]/22 bg-[linear-gradient(180deg,rgba(27,24,18,0.94),rgba(16,15,12,0.98))] p-5 shadow-[0_14px_42px_rgba(0,0,0,0.20)]">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/44">Investimento</p>
                    <p className="mt-2 text-[38px] font-semibold leading-none tracking-tight text-[#F7F3EE] tabular-nums">
                      {investment?.value == null ? "Não informado" : formatMoney(investment.value)}
                    </p>
                    <p className="mt-3 text-sm text-[#D5C4AB]/72">
                      {getInvestmentSourceLabel(investment?.source ?? "not_informed")} · {getInvestmentModeLabel(investmentMode)}
                    </p>
                    <p className="mt-1 text-xs text-[#D5C4AB]/54">
                      Atualizado em {formatDateTime(investment?.updated_at ?? null)}
                    </p>
                  </div>

                  <div className="mt-4 rounded-[16px] border border-white/6 bg-black/18 p-4">
                    <div className="flex flex-wrap items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] p-1">
                      <button
                        type="button"
                        onClick={() => setInvestmentMode("daily")}
                        className={`rounded-full px-5 py-2 text-sm transition ${
                          investmentMode === "daily"
                            ? "bg-[#FFB800] text-[#2A1A00]"
                            : "text-[#D5C4AB]/78 hover:bg-white/[0.04]"
                        }`}
                      >
                        Por dia
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvestmentMode("last_7d")}
                        className={`rounded-full px-5 py-2 text-sm transition ${
                          investmentMode === "last_7d"
                            ? "bg-[#FFB800] text-[#2A1A00]"
                            : "text-[#D5C4AB]/78 hover:bg-white/[0.04]"
                        }`}
                      >
                        Últimos 7 dias
                      </button>
                    </div>

                    <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                      <div>
                        <label className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Valor informado</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={investmentValueInput}
                          onChange={(event) => setInvestmentValueInput(event.target.value)}
                          placeholder="Ex.: 197,00"
                          className="mt-2 min-h-12 w-full rounded-[13px] border border-white/10 bg-white/[0.03] px-5 text-base text-[#F7F3EE] outline-none transition focus:border-[#F7D77A]/45"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleSaveInvestment}
                          disabled={savingInvestment}
                          className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8BF63] px-5 text-sm font-semibold text-[#221606] disabled:opacity-60"
                        >
                          {savingInvestment ? "Salvando..." : "Salvar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvestmentValueInput(typeof investment?.value === "number" ? String(investment.value) : "")}
                          className="text-sm text-[#D5C4AB]/74 transition hover:text-[#F7F3EE]"
                        >
                          Reverter
                        </button>
                      </div>
                    </div>

                    {investmentError ? (
                      <div className="mt-3 rounded-[13px] border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                        {investmentError}
                      </div>
                    ) : null}
                  </div>
                </section>

                <section className="rounded-[20px] border border-emerald-300/16 bg-[linear-gradient(180deg,rgba(13,26,23,0.95),rgba(10,16,15,0.99))] p-5 shadow-[0_14px_42px_rgba(0,0,0,0.18)]">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-100/62">Registrar venda</p>
                  <p className="mt-2 text-[22px] font-semibold leading-tight tracking-tight text-[#F7F3EE]">
                    Cole o código da conversa que apareceu no WhatsApp e informe o valor vendido.
                  </p>

                  <div className="mt-4 space-y-3">
                    <label className="block">
                      <span className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Código da conversa</span>
                      <input
                        type="text"
                        value={saleReferenceInput}
                        onChange={(event) => setSaleReferenceInput(event.target.value)}
                        disabled={saleSubmitting}
                        placeholder="OA-8F3KQ"
                        className="mt-2 min-h-12 w-full rounded-[13px] border border-white/10 bg-white/[0.03] px-5 font-mono text-sm text-[#F7F3EE] outline-none transition placeholder:text-[#D5C4AB]/30 focus:border-emerald-300/34 disabled:opacity-60"
                      />
                    </label>

                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                      <label className="block">
                        <span className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Valor da venda</span>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          inputMode="decimal"
                          value={saleValueInput}
                          onChange={(event) => setSaleValueInput(event.target.value)}
                          disabled={saleSubmitting}
                          placeholder="Ex.: 197,00"
                          className="mt-2 min-h-12 w-full rounded-[13px] border border-white/10 bg-white/[0.03] px-5 text-base text-[#F7F3EE] outline-none transition focus:border-emerald-300/34 disabled:opacity-60"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={handleSaleSubmit}
                        disabled={saleSubmitting}
                        className="inline-flex min-h-12 items-center justify-center rounded-[13px] bg-[#E8BF63] px-5 text-sm font-semibold text-[#221606] disabled:opacity-60"
                      >
                        {saleSubmitting ? "Registrando..." : "Registrar"}
                      </button>
                    </div>

                    <label className="block">
                      <span className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Pedido ou recibo, opcional</span>
                      <input
                        type="text"
                        value={saleExternalOrderInput}
                        onChange={(event) => setSaleExternalOrderInput(event.target.value)}
                        disabled={saleSubmitting}
                        placeholder="Ex.: pedido-123"
                        className="mt-2 min-h-11 w-full rounded-[13px] border border-white/10 bg-white/[0.03] px-5 text-sm text-[#F7F3EE] outline-none transition placeholder:text-[#D5C4AB]/30 focus:border-emerald-300/34 disabled:opacity-60"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Observação, opcional</span>
                      <input
                        type="text"
                        value={saleNotesInput}
                        onChange={(event) => setSaleNotesInput(event.target.value)}
                        disabled={saleSubmitting}
                        placeholder="Ex.: produto vendido, condição ou detalhe interno"
                        className="mt-2 min-h-11 w-full rounded-[13px] border border-white/10 bg-white/[0.03] px-5 text-sm text-[#F7F3EE] outline-none transition placeholder:text-[#D5C4AB]/30 focus:border-emerald-300/34 disabled:opacity-60"
                      />
                    </label>

                    <p className="text-xs text-[#D5C4AB]/50">
                      O código aparece na mensagem do cliente, no formato OA-XXXXX. Também aceitamos códigos antigos trk:... ou UUID, quando necessário.
                    </p>
                  </div>

                  {saleErrorMessage ? (
                    <div className="mt-3 rounded-[13px] border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                      {saleErrorMessage}
                    </div>
                  ) : null}

                  {saleSuccessMessage ? (
                    <div className="mt-3 rounded-[13px] border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                      {saleSuccessMessage}
                    </div>
                  ) : null}
                </section>

                <section className="rounded-[20px] border border-white/7 bg-[linear-gradient(180deg,rgba(255,255,255,0.025),rgba(255,255,255,0.015))] p-5 shadow-[0_12px_30px_rgba(0,0,0,0.16)]">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Último resultado</p>
                  <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight text-[#F7F3EE]">
                    {latestSignalLabel}
                  </p>
                  <p className="mt-3 text-sm text-[#D5C4AB]/72">{formatDateTime(lastSignalAt)}</p>

                  <div className="mt-5 rounded-[18px] border border-white/6 bg-black/20 px-4 py-2">
                    <ContextLine label="Última venda" value={latestSaleValue} />

                  </div>


                </section>
              </section>

              <details className="rounded-[22px] border border-white/7 bg-[linear-gradient(180deg,rgba(255,255,255,0.025),rgba(255,255,255,0.015))] p-5 shadow-[0_14px_34px_rgba(0,0,0,0.18)]">
                <summary className="cursor-pointer list-none text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/52 transition hover:text-[#F7F3EE]">
                  Detalhes técnicos
                </summary>
                <div className="mt-5 grid gap-6 xl:grid-cols-2">
                  <div className="space-y-4 rounded-[18px] border border-white/6 bg-black/18 p-5">
                    <div className="border-b border-white/6 pb-4 last:border-b-0 last:pb-0">
                      <p className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Última sessão</p>
                      <p className="mt-2 text-sm font-medium text-[#F7F3EE] tabular-nums">
                        {formatDateTime(latestSession?.created_at || null)}
                      </p>
                      <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">
                        tracking_id técnico
                      </p>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="break-all font-mono text-xs leading-5 text-[#D5C4AB]/62">
                          {latestSession?.tracking_id || "-"}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopy(latestSession?.tracking_id || null, "latest-session-tracking-id")}
                          disabled={!latestSession?.tracking_id}
                          className="w-fit rounded-full border border-white/10 px-3 py-1 text-[11px] font-medium text-[#F7F3EE] transition hover:border-[#FFDCA1]/35 hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {copiedKey === "latest-session-tracking-id" ? "Copiado" : "Copiar tracking_id"}
                        </button>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-[#D5C4AB]/58">
                        Use este tracking_id apenas para integrações e webhook custom. Ele nasce depois de um clique real no link rastreável. Para código OA, use o registro manual.
                      </p>
                    </div>
                    <TimelineItem
                      label="Última venda"
                      value={latestSaleValue}
                      meta={formatDateTime(latestSale?.confirmed_at || latestSale?.created_at || null)}
                    />
                    <TimelineItem
                      label="Última atribuição"
                      value={formatDateTime(latestAttribution?.created_at || latestAttribution?.computed_at || null)}
                      meta={`order_id: ${latestAttribution?.order_id || "-"}`}
                    />
                  </div>

                  <div className="rounded-[18px] border border-white/6 bg-black/18 p-5">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#CFC5B1]/42">Técnico</p>
                    <div className="mt-2">
                      <ContextLine label="Último sinal" value={latestSignalLabel} />
                      <ContextLine label="Investimento" value={formatMoney(investment?.value ?? null)} />
                      <ContextLine label="Sessão" value={latestSession?.tracking_id && !saleSessionExpired ? "Sessão ativa" : "Sem sessão válida"} />
                    </div>
                  </div>
                </div>
              </details>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
