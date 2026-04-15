
"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import ProductNav from "@/components/layout/ProductNav";
import { authTheme } from "@/components/auth/authTheme";
import UpgradeCard from "@/components/plans/UpgradeCard";
import WhatsAppPhoneField from "@/components/forms/WhatsAppPhoneField";
import { usePlanCapabilities } from "@/hooks/usePlanCapabilities";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { CapabilityOverrides } from "@/lib/plans/planCapabilities";

type DestinationType = "whatsapp" | "url";

type TrackingLinkItem = {
  id: string;
  active: boolean | null;
  archived_at?: string | null;
  public_tracking_url?: string | null;
  slug?: string | null;
};

type TrackingLinksIndexResponse = {
  items?: TrackingLinkItem[];
  plan_code?: string | null;
  capabilities?: CapabilityOverrides | null;
  error?: string;
};

type TrackingLinkCreateResponse = {
  item?: {
    id: string;
    public_tracking_url?: string | null;
    slug?: string | null;
  };
  plan_code?: string | null;
  capabilities?: CapabilityOverrides | null;
  code?: string;
  limit?: number;
  activeCount?: number;
  remaining?: number;
  error?: string;
};

const DEFAULT_PREFILL_MESSAGE =
  "Olá! Vim pelo anúncio e quero saber mais sobre a opção {ref}.";

function buildMessageReferenceSuggestion(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function resolvePrefillMessage(template: string, reference: string): string {
  const safeReference = reference.trim() || "{ref}";
  return template.replace(/\{ref\}/g, safeReference);
}

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

function shortPublicPath(url: string | null): string {
  if (!url) return "—";

  try {
    const parsed = new URL(url);
    return parsed.pathname || url;
  } catch {
    return url;
  }
}

function NewTrackingLinkSkeleton() {
  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className={authTheme.shellGlowTop} />
      <div className={authTheme.shellGlowRight} />

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mb-4 h-[74px] rounded-[18px] border border-white/10 bg-[rgba(8,16,28,0.86)] shadow-[0_20px_60px_rgba(0,0,0,0.28)]" />

        <section
          className={`${authTheme.card} mt-4 overflow-hidden border-[#3E3426]/80 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.06),transparent_22%),linear-gradient(180deg,#121212_0%,#0C0C0D_100%)]`}
        >
          <div className="space-y-4">
            <div className="h-3 w-24 rounded-full bg-white/10" />
            <div className="h-10 w-full max-w-xl rounded-2xl bg-white/10" />
            <div className="h-4 w-full max-w-2xl rounded-full bg-white/10" />
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="h-[520px] rounded-[28px] border border-white/8 bg-white/[0.03]" />
            <div className="h-[520px] rounded-[28px] border border-white/8 bg-white/[0.02]" />
          </div>
        </section>
      </div>
    </main>
  );
}

function MetaChip({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.18em] text-[#C9BBA2]/46">
        {label}
      </p>
      <p className="mt-2 text-sm font-medium text-[#F7F3EE]">{value}</p>
    </div>
  );
}

export default function NewTrackingLinkPage() {
  const [hasMounted, setHasMounted] = useState(false);

  const [name, setName] = useState("");
  const [destinationType, setDestinationType] =
    useState<DestinationType>("whatsapp");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [prefillMessage, setPrefillMessage] = useState(DEFAULT_PREFILL_MESSAGE);
  const [messageReference, setMessageReference] = useState("");
  const [messageReferenceEdited, setMessageReferenceEdited] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [loadingPlanState, setLoadingPlanState] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "success">("idle");

  const [trackingItems, setTrackingItems] = useState<TrackingLinkItem[]>([]);
  const [tenantPlanCode, setTenantPlanCode] = useState<string | null>(null);
  const [tenantCapabilities, setTenantCapabilities] =
    useState<CapabilityOverrides | null>(null);

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const activeTrackedLinksCount = useMemo(
    () => trackingItems.filter((item) => isOperationalTrackingLink(item)).length,
    [trackingItems]
  );

  const resolvedPrefillMessage = useMemo(
    () => resolvePrefillMessage(prefillMessage, messageReference),
    [prefillMessage, messageReference]
  );

  const { definition, maxTrackedLinksActive, isLucro, isProtecao } =
    usePlanCapabilities({
      planCode: tenantPlanCode,
      capabilities: tenantCapabilities,
    });

  const isLimitReached =
    activeTrackedLinksCount >= maxTrackedLinksActive &&
    maxTrackedLinksActive > 0;

  const planLimitLabel = isProtecao
    ? "Proteção"
    : isLucro
      ? "Lucro"
      : definition.label;

  const loadTrackingLinksState = useCallback(async () => {
    setLoadingPlanState(true);
    setErrorMessage(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setTrackingItems([]);
        setTenantPlanCode(null);
        setTenantCapabilities(null);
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
        (await response.json().catch(
          () => null
        )) as TrackingLinksIndexResponse | null;

      if (!response.ok) {
        setErrorMessage(
          payload?.error || "Não foi possível carregar o estado do plano."
        );
        return;
      }

      setTrackingItems(Array.isArray(payload?.items) ? payload.items : []);
      setTenantPlanCode(payload?.plan_code ?? null);
      setTenantCapabilities(payload?.capabilities ?? null);
    } catch {
      setErrorMessage("Erro ao carregar o estado do plano e dos links.");
    } finally {
      setLoadingPlanState(false);
    }
  }, [supabase]);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    if (!hasMounted) return;
    void loadTrackingLinksState();
  }, [hasMounted, loadTrackingLinksState]);

  useEffect(() => {
    if (copyFeedback !== "success") {
      return;
    }

    const timer = window.setTimeout(() => {
      setCopyFeedback("idle");
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  useEffect(() => {
    if (messageReferenceEdited) {
      return;
    }

    setMessageReference(buildMessageReferenceSuggestion(name));
  }, [name, messageReferenceEdited]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLimitReached) {
      setErrorMessage(
        `Seu plano atual permite até ${maxTrackedLinksActive} links rastreáveis ativos.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setCreatedUrl(null);
    setCreatedId(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setErrorMessage("Sessão expirada. Faça login novamente.");
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name,
          destination_type: destinationType,
          phone_number: destinationType === "whatsapp" ? phoneNumber : null,
          destination_url: destinationType === "url" ? destinationUrl : null,
          prefill_message:
            destinationType === "whatsapp" ? resolvedPrefillMessage : null,
          utm_source: "meta",
          utm_medium: "paid-social",
          utm_campaign: null,
          utm_content: null,
          utm_term: null,
          campaign_id: null,
          ad_id: null,
        }),
      });

      const payload =
        (await response.json().catch(
          () => null
        )) as TrackingLinkCreateResponse | null;

      if (!response.ok) {
        if (payload?.plan_code !== undefined) {
          setTenantPlanCode(payload.plan_code ?? null);
        }

        if (payload?.capabilities !== undefined) {
          setTenantCapabilities(payload.capabilities ?? null);
        }

        if (payload?.code === "TRACKING_LINK_LIMIT_REACHED") {
          setErrorMessage(
            payload.error ||
              `Seu plano atual permite até ${
                payload?.limit ?? maxTrackedLinksActive
              } links rastreáveis ativos.`
          );
          await loadTrackingLinksState();
          return;
        }

        setErrorMessage(payload?.error || "Não foi possível criar o link.");
        return;
      }

      if (payload?.plan_code !== undefined) {
        setTenantPlanCode(payload.plan_code ?? null);
      }

      if (payload?.capabilities !== undefined) {
        setTenantCapabilities(payload.capabilities ?? null);
      }

      setCreatedUrl(payload?.item?.public_tracking_url || null);
      setCreatedId(payload?.item?.id || null);
      setCopyFeedback("idle");
      await loadTrackingLinksState();
    } catch {
      setErrorMessage("Erro de conexão ao criar o link.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyCreatedUrl() {
    if (!createdUrl) return;

    try {
      await navigator.clipboard.writeText(createdUrl);
      setCopyFeedback("success");
    } catch {
      setErrorMessage("Não foi possível copiar o link criado.");
    }
  }

  function switchToWhatsApp() {
    setDestinationType("whatsapp");
    setDestinationUrl("");
  }

  function switchToUrl() {
    setDestinationType("url");
    setPhoneNumber("");
  }

  function resetForAnotherLink() {
    setCreatedUrl(null);
    setCreatedId(null);
    setCopyFeedback("idle");
    setErrorMessage(null);
    setAdvancedOpen(false);

    setName("");
    setDestinationType("whatsapp");
    setPhoneNumber("");
    setDestinationUrl("");
    setPrefillMessage(DEFAULT_PREFILL_MESSAGE);
    setMessageReference("");
    setMessageReferenceEdited(false);
  }

  if (!hasMounted) {
    return <NewTrackingLinkSkeleton />;
  }

  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className={authTheme.shellGlowTop} />
      <div className={authTheme.shellGlowRight} />

      <div className="relative z-10 mx-auto max-w-6xl">
        <ProductNav />

        <section
          className={`${authTheme.card} mt-4 overflow-hidden border-[#3E3426]/80 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.06),transparent_22%),linear-gradient(180deg,#121212_0%,#0C0C0D_100%)]`}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.20),transparent)]" />

          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-3xl">
              <p className={authTheme.overline}>
                {createdUrl ? "Link criado" : "Novo link"}
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
                {createdUrl
                  ? "Seu link está pronto"
                  : "Criar link de rastreamento"}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/78 sm:text-base">
                {createdUrl
                  ? "Agora ele precisa circular no canal certo. A leitura só nasce quando esse link gera clique, conversa ou venda."
                  : "Use um link por campanha, anúncio ou canal. Menos explicação, mais uso real."}
              </p>
            </div>

            <Link
              href="/dashboard/tracking-links"
              className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-2.5 text-sm text-[#D5C4AB]/82 transition-colors hover:bg-white/[0.06] hover:text-[#F7F3EE]"
            >
              Ver meus links
            </Link>
          </div>

          <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
            {createdUrl ? (
              <div className="space-y-6">
                <div className="rounded-[32px] border border-emerald-400/18 bg-[linear-gradient(180deg,rgba(10,20,17,0.96),rgba(11,14,13,0.96))] p-6 shadow-[0_28px_80px_rgba(0,0,0,0.34)] sm:p-8">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-200/74">
                    Link pronto para uso
                  </p>

                  <p className="mt-4 break-all rounded-[24px] border border-white/8 bg-black/20 px-5 py-5 text-base leading-7 text-[#F7F3EE]">
                    {createdUrl}
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <MetaChip
                      label="Caminho"
                      value={shortPublicPath(createdUrl)}
                    />
                    <MetaChip
                      label={destinationType === "whatsapp" ? "Mensagem inicial" : "Destino final"}
                      value={
                        destinationType === "whatsapp"
                          ? resolvedPrefillMessage
                          : destinationUrl || "—"
                      }
                    />
                  </div>

                  <div className="mt-8 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleCopyCreatedUrl}
                      className={`inline-flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-semibold transition ${
                        copyFeedback === "success"
                          ? "bg-emerald-300 text-[#0E0E0E]"
                          : "bg-[#FFB800] text-[#2A1A00] hover:brightness-105"
                      }`}
                    >
                      {copyFeedback === "success" ? "Link copiado" : "Copiar link"}
                    </button>

                    {createdId ? (
                      <Link
                        href={`/dashboard/tracking-links/${createdId}`}
                        className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-5 text-sm text-[#E5E2E1] transition-colors hover:bg-white/[0.06]"
                      >
                        Abrir detalhes
                      </Link>
                    ) : null}

                    <button
                      type="button"
                      onClick={resetForAnotherLink}
                      className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/8 bg-transparent px-5 text-sm text-[#D5C4AB]/82 transition-colors hover:border-white/14 hover:text-[#F7F3EE]"
                    >
                      Criar outro link
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="min-w-0">
                <div className="rounded-[34px] border border-white/8 bg-[linear-gradient(180deg,rgba(20,20,21,0.96),rgba(11,11,12,0.96))] p-6 shadow-[0_30px_90px_rgba(0,0,0,0.34)] sm:p-8">
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#C9BBA2]/50">
                          Identificação
                        </p>
                        <h2 className="mt-2 text-2xl font-semibold text-[#F7F3EE]">
                          Como você vai reconhecer essa origem
                        </h2>
                      </div>

                      <label className="block">
                        <span className="text-sm font-medium text-[#E5E2E1]">
                          Nome do link
                        </span>
                        <input
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          placeholder="Ex.: Promo Maio"
                          className="mt-2 h-13 w-full rounded-[21px] border border-white/8 bg-white/[0.03] px-5 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/30 focus:border-[#C49B39]"
                          required
                        />
                      </label>
                    </div>

                    <div className="space-y-5 border-t border-white/6 pt-8">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#C9BBA2]/50">
                            Destino
                          </p>
                          <h3 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                            Para onde esse link vai
                          </h3>
                        </div>

                        <div className="inline-flex rounded-full border border-white/8 bg-white/[0.03] p-1">
                          <button
                            type="button"
                            onClick={switchToWhatsApp}
                            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                              destinationType === "whatsapp"
                                ? "bg-[#FFB800] text-[#2A1A00]"
                                : "text-[#D5C4AB]/75 hover:text-[#F2EEE7]"
                            }`}
                          >
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={switchToUrl}
                            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                              destinationType === "url"
                                ? "bg-[#FFB800] text-[#2A1A00]"
                                : "text-[#D5C4AB]/75 hover:text-[#F2EEE7]"
                            }`}
                          >
                            URL
                          </button>
                        </div>
                      </div>

                      {destinationType === "whatsapp" ? (
                        <div className="space-y-6">
                          <WhatsAppPhoneField
                            value={phoneNumber}
                            onChange={setPhoneNumber}
                            label="Número de WhatsApp"
                            id="tracking-whatsapp"
                            name="phone_number"
                          />

                          <div className="space-y-5">
                            <label className="block">
                              <span className="text-sm font-medium text-[#E5E2E1]">
                                Mensagem pronta
                              </span>
                              <textarea
                                value={prefillMessage}
                                onChange={(event) =>
                                  setPrefillMessage(event.target.value)
                                }
                                rows={4}
                                className="mt-2 w-full rounded-[21px] border border-white/8 bg-white/[0.03] px-5 py-4 text-sm leading-6 text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/30 focus:border-[#C49B39]"
                              />
                              <p className="mt-2 text-xs leading-6 text-[#C9BBA2]/58">
                                Use {"{ref}"} quando quiser inserir a referência curta automaticamente.
                              </p>
                            </label>

                            <div className="rounded-[21px] border border-white/8 bg-white/[0.02] px-5 py-5">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#C9BBA2]/50">
                                    Personalização opcional
                                  </p>
                                  <p className="mt-2 text-sm text-[#D5C4AB]/78">
                                    Edite só se quiser controlar a referência que vai entrar na mensagem.
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setAdvancedOpen((current) => !current)}
                                  className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-white/[0.05]"
                                >
                                  {advancedOpen ? "Fechar" : "Editar"}
                                </button>
                              </div>

                              {advancedOpen ? (
                                <div className="mt-5">
                                  <label className="block">
                                    <span className="text-sm font-medium text-[#E5E2E1]">
                                      Referência curta
                                    </span>
                                    <input
                                      value={messageReference}
                                      onChange={(event) => {
                                        setMessageReference(event.target.value);
                                        setMessageReferenceEdited(true);
                                      }}
                                      placeholder="Ex.: promo-maio"
                                      maxLength={40}
                                      className="mt-2 h-13 w-full rounded-[21px] border border-white/8 bg-white/[0.03] px-5 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/30 focus:border-[#C49B39]"
                                    />
                                  </label>
                                </div>
                              ) : null}
                            </div>

                            <div className="rounded-[21px] border border-[#4F4126] bg-[linear-gradient(180deg,rgba(255,184,0,0.06),rgba(255,184,0,0.02))] px-5 py-5">
                              <p className="text-[11px] uppercase tracking-[0.16em] text-[#E6C36B]/72">
                                Prévia da conversa
                              </p>
                              <p className="mt-3 text-sm leading-7 text-[#F7F3EE]">
                                {resolvedPrefillMessage}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className="block">
                          <span className="text-sm font-medium text-[#E5E2E1]">
                            URL de destino
                          </span>
                          <input
                            value={destinationUrl}
                            onChange={(event) =>
                              setDestinationUrl(event.target.value)
                            }
                            placeholder="https://..."
                            className="mt-2 h-13 w-full rounded-[21px] border border-white/8 bg-white/[0.03] px-5 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/30 focus:border-[#C49B39]"
                            required
                          />
                        </label>
                      )}
                    </div>

                    <div className="border-t border-white/6 pt-7">
                      <button
                        type="submit"
                        disabled={submitting || loadingPlanState || isLimitReached}
                        className={`${authTheme.primaryButton} min-h-13 w-full justify-center rounded-[21px] px-8 text-base`}
                      >
                        {submitting
                          ? "Criando link..."
                          : isLimitReached
                            ? "Limite atingido"
                            : "Criar link"}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            <aside className="space-y-5">
              <div className="rounded-[34px] border border-white/8 bg-[linear-gradient(180deg,rgba(17,17,18,0.94),rgba(10,10,11,0.94))] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.26)]">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#C9BBA2]/48">
                  Plano atual
                </p>
                <p className="mt-3 text-2xl font-semibold text-[#F7F3EE]">
                  {definition.label}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/78">
                  {loadingPlanState
                    ? "Carregando limites e estado atual."
                    : `${activeTrackedLinksCount} de ${maxTrackedLinksActive} links ativos.`}
                </p>

                <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/[0.05]">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#C49B39,#FFB800)]"
                    style={{
                      width:
                        maxTrackedLinksActive > 0
                          ? `${Math.min(
                              100,
                              (activeTrackedLinksCount / maxTrackedLinksActive) * 100
                            )}%`
                          : "0%",
                    }}
                  />
                </div>
              </div>

              {!createdUrl ? (
                <div className="rounded-[34px] border border-white/8 bg-white/[0.02] p-6">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#C9BBA2]/48">
                    Como usar bem
                  </p>
                  <div className="mt-4 space-y-4 text-sm leading-7 text-[#D5C4AB]/80">
                    <p>Crie um link por origem real.</p>
                    <p>Publique esse link no anúncio, bio ou post certo.</p>
                    <p>A leitura só aparece depois do primeiro sinal real.</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-[34px] border border-white/8 bg-white/[0.02] p-6">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#C9BBA2]/48">
                      Próximo passo
                    </p>
                    <h2 className="mt-3 text-2xl font-semibold text-[#F7F3EE]">
                      Coloque esse link em circulação
                    </h2>
                    <p className="mt-3 text-sm leading-7 text-[#D5C4AB]/78">
                      Sem clique, conversa ou venda, ele ainda é só estrutura pronta.
                    </p>
                  </div>

                  <div className="rounded-[34px] border border-[#4F4126] bg-[linear-gradient(180deg,rgba(255,184,0,0.06),rgba(255,184,0,0.02))] p-6">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#E6C36B]/74">
                      Opcional
                    </p>
                    <h3 className="mt-3 text-xl font-semibold text-[#F7F3EE]">
                      Enriquecer a leitura
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-[#D5C4AB]/82">
                      Depois que o link estiver em uso, conecte Meta e Google para trazer mais contexto.
                    </p>

                    <div className="mt-5">
                      <Link
                        href="/connect-ads"
                        className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[#FFB800] px-4 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
                      >
                        Conectar Meta e Google
                      </Link>
                    </div>
                  </div>
                </>
              )}

              {errorMessage ? (
                <div className={`${authTheme.errorBox} !mt-5`}>{errorMessage}</div>
              ) : null}

              {isLimitReached ? (
                <UpgradeCard
                  currentPlanLabel={planLimitLabel}
                  targetPlanLabel="Lucro"
                  currentUsage={activeTrackedLinksCount}
                  currentLimit={maxTrackedLinksActive}
                  description={`Seu plano atual chegou ao limite de ${maxTrackedLinksActive} links rastreáveis ativos. Faça upgrade para continuar expandindo o que a leitura consegue acompanhar.`}
                  ctaHref="/pricing"
                  ctaLabel="Desbloquear mais links"
                />
              ) : null}
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}
