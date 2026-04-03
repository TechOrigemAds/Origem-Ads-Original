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
  "Olá! Vim pelo anúncio e quero saber mais. Ref: {ref}";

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

export default function NewTrackingLinkPage() {
  const [name, setName] = useState("");
  const [destinationType, setDestinationType] =
    useState<DestinationType>("whatsapp");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [prefillMessage, setPrefillMessage] = useState(DEFAULT_PREFILL_MESSAGE);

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
    loadTrackingLinksState();
  }, [loadTrackingLinksState]);

  useEffect(() => {
    if (copyFeedback !== "success") {
      return;
    }

    const timer = window.setTimeout(() => {
      setCopyFeedback("idle");
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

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
            destinationType === "whatsapp" ? prefillMessage : null,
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

  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className={authTheme.shellGlowTop} />
      <div className={authTheme.shellGlowRight} />

      <div className="relative z-10 mx-auto max-w-4xl">
        <ProductNav />

        <section
          className={`${authTheme.card} mt-4 overflow-hidden border-[#514532]/80 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_26%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)]`}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.32),transparent)]" />

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className={authTheme.overline}>Primeiro passo</p>
              <h1 className={`mt-3 ${authTheme.heading} sm:text-5xl`}>
                Criar link de rastreamento
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[#D5C4AB]/80 sm:text-base">
                Use um link diferente para cada anúncio, campanha ou canal. Depois
                disso, fica mais claro o que merece atenção na sua leitura.
              </p>
            </div>

            <Link
              href="/dashboard/tracking-links"
              className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
            >
              Ver meus links
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-[#514532]/80 bg-[#171717] px-3 py-1.5 text-xs font-medium text-[#E5E2E1]">
              Plano: {definition.label}
            </span>

            {!loadingPlanState ? (
              <span className="rounded-full border border-[#514532]/80 bg-[#1D1D1D] px-3 py-1.5 text-xs font-medium text-[#D5C4AB]">
                Links ativos: {activeTrackedLinksCount}/{maxTrackedLinksActive}
              </span>
            ) : null}
          </div>

          {errorMessage ? (
            <div className={`mt-6 ${authTheme.errorBox}`}>{errorMessage}</div>
          ) : null}

          {isLimitReached ? (
            <div className="mt-6">
              <UpgradeCard
                currentPlanLabel={planLimitLabel}
                targetPlanLabel="Lucro"
                currentUsage={activeTrackedLinksCount}
                currentLimit={maxTrackedLinksActive}
                description={`Seu plano atual chegou ao limite de ${maxTrackedLinksActive} links rastreáveis ativos. Faça upgrade para continuar expandindo o que a leitura consegue acompanhar.`}
                ctaHref="/pricing"
                ctaLabel="Desbloquear mais links"
              />
            </div>
          ) : null}

          {createdUrl ? (
            <div className="mt-6 rounded-[26px] border border-emerald-400/28 bg-[linear-gradient(180deg,rgba(16,185,129,0.14),rgba(16,185,129,0.05))] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.28)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="text-sm font-semibold text-emerald-200">
                    Seu link está pronto
                  </p>
                  <p className="mt-2 break-all text-sm text-[#E5E2E1]">
                    {createdUrl}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/82">
                    Use este link no anuncio, post ou bio que voce quer acompanhar.
                    Depois, acompanhe seus links e veja a primeira leitura quando os
                    sinais comecarem a chegar.
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/72">
                    A leitura e o proximo passo natural, mas ela fica melhor quando
                    esse link comeca a circular com mais contexto.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleCopyCreatedUrl}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                      copyFeedback === "success"
                        ? "bg-emerald-300 text-[#0E0E0E] shadow-[0_0_0_2px_rgba(110,231,183,0.22)]"
                        : "bg-emerald-400 text-[#0E0E0E] hover:bg-emerald-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-2 w-2 rounded-full bg-[#0E0E0E] transition-transform duration-200 ${
                        copyFeedback === "success" ? "scale-100" : "scale-0"
                      }`}
                    />
                    {copyFeedback === "success" ? "Link copiado" : "Copiar link"}
                  </button>

                  <Link
                    href="/dashboard/tracking-links"
                    className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                  >
                    Ir para meus links
                  </Link>

                  <Link
                    href="/preview"
                    className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                  >
                    Ver primeira leitura
                  </Link>

                  {createdId ? (
                    <Link
                      href={`/dashboard/tracking-links/${createdId}`}
                      className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#D5C4AB] transition-colors hover:bg-[#222222]"
                    >
                      Abrir detalhes
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 grid gap-3 rounded-[24px] border border-white/10 bg-[#111111]/80 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    O que você fez
                  </p>
                  <p className="mt-2 text-sm text-[#E5E2E1]">
                    Criou um link pronto para uso no anuncio, post ou bio.
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Próximo passo
                  </p>
                  <p className="mt-2 text-sm text-[#E5E2E1]">
                    Ir para seus links e acompanhar a primeira leitura quando os sinais comecarem a chegar.
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                    Caminho na jornada
                  </p>
                  <p className="mt-2 text-sm text-[#E5E2E1]">
                    Link criado, meus links, primeira leitura.
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#D5C4AB]">
                    {shortPublicPath(createdUrl)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-10">
            <div className="mx-auto max-w-3xl rounded-[30px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-6">
              <div className="space-y-6">
                <label className="block">
                  <span className="text-sm font-medium text-[#E5E2E1]">
                    Nome do link
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex.: Promo Maio"
                    className="mt-2 h-12 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
                    required
                  />
                  <p className="mt-2 text-xs text-[#D5C4AB]/65">
                    Use um nome simples para reconhecer esse link depois.
                  </p>
                </label>

                <div className="rounded-[24px] border border-[#514532]/60 bg-[#111111] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-medium text-[#E5E2E1]">
                      Destino do link
                    </span>

                    <div className="inline-flex rounded-full border border-[#514532]/70 bg-[#171717] p-1">
                      <button
                        type="button"
                        onClick={switchToWhatsApp}
                        className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                          destinationType === "whatsapp"
                            ? "bg-[#FFB800] text-[#2A1A00]"
                            : "text-[#D5C4AB]/80 hover:text-[#F2EEE7]"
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
                            : "text-[#D5C4AB]/80 hover:text-[#F2EEE7]"
                        }`}
                      >
                        URL
                      </button>
                    </div>
                  </div>

                  {destinationType === "whatsapp" ? (
                    <div className="mt-5 space-y-5">
                      <WhatsAppPhoneField
                        value={phoneNumber}
                        onChange={setPhoneNumber}
                        label="Número de WhatsApp"
                        id="tracking-whatsapp"
                        name="phone_number"
                      />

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
                          className="mt-2 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 py-3 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
                        />
                        <p className="mt-2 text-xs text-[#D5C4AB]/65">
                          Essa mensagem ajuda a manter a entrada mais clara quando a conversa começar.
                        </p>
                      </label>
                    </div>
                  ) : (
                    <label className="mt-5 block">
                      <span className="text-sm font-medium text-[#E5E2E1]">
                        URL de destino
                      </span>
                      <input
                        value={destinationUrl}
                        onChange={(event) =>
                          setDestinationUrl(event.target.value)
                        }
                        placeholder="https://..."
                        className="mt-2 h-12 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
                        required
                      />
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || loadingPlanState || isLimitReached}
                  className={`${authTheme.primaryButton} w-full justify-center px-8 py-3.5 text-base`}
                >
                  {submitting
                    ? "Criando link..."
                    : isLimitReached
                      ? "Limite atingido"
                      : "Criar link"}
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
