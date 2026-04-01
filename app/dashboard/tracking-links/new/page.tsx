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

function isOperationalTrackingLink(item: TrackingLinkItem): boolean {
  return item.active !== false && item.archived_at == null;
}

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

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);
}

function buildMessagePreview(message: string, linkName: string): string {
  const fallback = `Olá! Vim pelo anúncio e quero saber mais. Ref: ${linkName || "origem"}`;
  return message.trim() ? message.replace(/\{ref\}/g, "ABC1234") : fallback;
}

export default function NewTrackingLinkPage() {
  const [name, setName] = useState("");
  const [destinationType, setDestinationType] =
    useState<DestinationType>("whatsapp");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [prefillMessage, setPrefillMessage] = useState(
    "Olá! Vim pelo anúncio e quero saber mais. Ref: {ref}"
  );

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [utmSource, setUtmSource] = useState("meta");
  const [utmMedium, setUtmMedium] = useState("paid-social");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [utmContent, setUtmContent] = useState("");
  const [utmTerm, setUtmTerm] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [adId, setAdId] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [loadingPlanState, setLoadingPlanState] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "success">("idle");

  const [trackingItems, setTrackingItems] = useState<TrackingLinkItem[]>([]);
  const [tenantPlanCode, setTenantPlanCode] = useState<string | null>(null);
  const [tenantCapabilities, setTenantCapabilities] =
    useState<CapabilityOverrides | null>(null);

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const previewSlug = useMemo(() => {
    const base = slugify(name);
    return base || "novo-link";
  }, [name]);

  const previewPublicPath = useMemo(() => `/r/${previewSlug}`, [previewSlug]);

  const previewMessage = useMemo(
    () => buildMessagePreview(prefillMessage, name),
    [prefillMessage, name]
  );

  const activeTrackedLinksCount = useMemo(
    () => trackingItems.filter((item) => isOperationalTrackingLink(item)).length,
    [trackingItems]
  );

  const {
    definition,
    maxTrackedLinksActive,
    isLucro,
    isProtecao,
  } = usePlanCapabilities({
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
        (await response.json().catch(() => null)) as TrackingLinksIndexResponse | null;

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
          prefill_message: prefillMessage,
          utm_source: utmSource || null,
          utm_medium: utmMedium || null,
          utm_campaign: utmCampaign || null,
          utm_content: utmContent || null,
          utm_term: utmTerm || null,
          campaign_id: campaignId || null,
          ad_id: adId || null,
        }),
      });

      const payload =
        (await response.json().catch(() => null)) as TrackingLinkCreateResponse | null;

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

  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className={authTheme.shellGlowTop} />
      <div className={authTheme.shellGlowRight} />

      <div className="relative z-10 mx-auto max-w-6xl">
        <ProductNav />

        <section className={`${authTheme.card} mt-4 border-[#514532]/80 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)]`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={authTheme.overline}>Novo Tracking Link</p>
              <h1 className={`mt-3 ${authTheme.heading} sm:text-4xl`}>
                Crie um link pronto para rastrear
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/85 sm:text-base">
                Organize a origem da conversa com clareza e veja o impacto no radar.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links"
                className="rounded-xl border border-[#514532]/80 bg-[#1C1B1B] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#2A2A2A]"
              >
                Voltar para lista
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-[#514532]/80 bg-[#1C1B1B] px-3 py-1.5 text-xs font-medium text-[#E5E2E1]">
              Plano: {definition.label}
            </span>

            {!loadingPlanState ? (
              <span className="rounded-full border border-[#514532]/80 bg-[#2A2A2A] px-3 py-1.5 text-xs font-medium text-[#D5C4AB]">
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
                description={`Seu plano atual chegou ao limite de ${maxTrackedLinksActive} links rastreáveis ativos. Faça upgrade para continuar expandindo o que o radar consegue acompanhar.`}
                ctaHref="/pricing"
                ctaLabel="Desbloquear mais links"
              />
            </div>
          ) : null}

          {createdUrl ? (
            <div className="mt-6 rounded-2xl border border-emerald-400/35 bg-[linear-gradient(180deg,rgba(16,185,129,0.14),rgba(16,185,129,0.06))] p-5">
              <p className="text-sm font-semibold text-emerald-200">
                Seu link está pronto
              </p>
              <p className="mt-2 break-all text-sm text-[#E5E2E1]">{createdUrl}</p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCopyCreatedUrl}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                    copyFeedback === "success"
                      ? "bg-emerald-300 text-[#0E0E0E] shadow-[0_0_0_2px_rgba(110,231,183,0.25)]"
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
                  className="rounded-xl border border-[#514532]/80 bg-[#1C1B1B] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#2A2A2A]"
                >
                  Ver todos os links
                </Link>
              </div>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start"
          >
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                <label className="block">
                  <span className="text-sm font-medium text-[#E5E2E1]">
                    Nome do link
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex.: Promo Maio, Instagram Bio, Google Produto X"
                    className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                    required
                  />
                  <span className="mt-2 block text-xs text-[#D5C4AB]/75">
                    Use um nome simples para reconhecer essa origem depois.
                  </span>
                </label>
              </div>

              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDestinationType("whatsapp")}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                      destinationType === "whatsapp"
                        ? "bg-[#FFB800] text-[#271900]"
                        : "border border-[#514532]/80 bg-[#1C1B1B] text-[#E5E2E1]"
                    }`}
                  >
                    WhatsApp
                  </button>

                  <button
                    type="button"
                    onClick={() => setDestinationType("url")}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                      destinationType === "url"
                        ? "bg-[#FFB800] text-[#271900]"
                        : "border border-[#514532]/80 bg-[#1C1B1B] text-[#E5E2E1]"
                    }`}
                  >
                    URL
                  </button>
                </div>

                {destinationType === "whatsapp" ? (
                  <div className="mt-5">
                    <WhatsAppPhoneField
                      value={phoneNumber}
                      onChange={setPhoneNumber}
                      label="Número de WhatsApp"
                      id="tracking-whatsapp"
                      name="phone_number"
                    />
                  </div>
                ) : (
                  <label className="mt-5 block">
                    <span className="text-sm font-medium text-[#E5E2E1]">
                      URL de destino
                    </span>
                    <input
                      value={destinationUrl}
                      onChange={(event) => setDestinationUrl(event.target.value)}
                      placeholder="https://..."
                      className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      required
                    />
                  </label>
                )}

                {destinationType === "whatsapp" ? (
                  <label className="mt-5 block">
                    <span className="text-sm font-medium text-[#E5E2E1]">
                      Mensagem pronta
                    </span>
                    <textarea
                      value={prefillMessage}
                      onChange={(event) => setPrefillMessage(event.target.value)}
                      rows={4}
                      className="mt-2 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 py-3 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                    />
                    <span className="mt-2 block text-xs text-[#D5C4AB]/75">
                      Isso ajuda a iniciar a conversa já com contexto.
                    </span>
                  </label>
                ) : null}
              </div>

              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-sm font-medium text-[#E5E2E1]">
                    Opções avançadas
                  </span>
                  <span className="text-xs uppercase tracking-[0.18em] text-[#D5C4AB]/55">
                    {advancedOpen ? "fechar" : "abrir"}
                  </span>
                </button>

                {advancedOpen ? (
                  <div className="grid gap-4 border-t border-[#514532]/70 px-5 pb-5 pt-4 md:grid-cols-2">
                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">utm_source</span>
                      <input
                        value={utmSource}
                        onChange={(event) => setUtmSource(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">utm_medium</span>
                      <input
                        value={utmMedium}
                        onChange={(event) => setUtmMedium(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">utm_campaign</span>
                      <input
                        value={utmCampaign}
                        onChange={(event) => setUtmCampaign(event.target.value)}
                        placeholder="Ex.: promo-maio"
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">utm_content</span>
                      <input
                        value={utmContent}
                        onChange={(event) => setUtmContent(event.target.value)}
                        placeholder="Ex.: criativo-1"
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">utm_term</span>
                      <input
                        value={utmTerm}
                        onChange={(event) => setUtmTerm(event.target.value)}
                        placeholder="Opcional"
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm font-medium text-[#E5E2E1]">campaign_id</span>
                      <input
                        value={campaignId}
                        onChange={(event) => setCampaignId(event.target.value)}
                        placeholder="Opcional"
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>

                    <label className="block md:col-span-2">
                      <span className="text-sm font-medium text-[#E5E2E1]">ad_id</span>
                      <input
                        value={adId}
                        onChange={(event) => setAdId(event.target.value)}
                        placeholder="Opcional"
                        className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting || loadingPlanState || isLimitReached}
                className={authTheme.primaryButton}
              >
                {submitting
                  ? "Criando link..."
                  : isLimitReached
                    ? "Limite atingido"
                    : "Criar link"}
              </button>
            </div>

            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                <p className={authTheme.overline}>Preview</p>

                <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#D5C4AB]/55">
                    URL final
                  </p>
                  <p className="mt-2 break-all text-sm text-[#E5E2E1]">
                    {previewPublicPath}
                  </p>
                </div>

                <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#D5C4AB]/55">
                    Mensagem pronta
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-[#E5E2E1]">
                    {previewMessage}
                  </p>
                </div>

                <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#D5C4AB]/55">
                    O que acontece depois
                  </p>
                  <ul className="mt-2 space-y-2 text-sm text-[#D5C4AB]/85">
                    <li>• você copia o link</li>
                    <li>• usa nas campanhas</li>
                    <li>• os sinais começam a aparecer no painel</li>
                  </ul>
                </div>
              </div>

              {!loadingPlanState ? (
                <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                  <p className={authTheme.overline}>Seu plano hoje</p>
                  <ul className="mt-4 space-y-2 text-sm text-[#D5C4AB]/85">
                    <li>• Plano atual: {definition.label}</li>
                    <li>• Limite de links ativos: {maxTrackedLinksActive}</li>
                    <li>• Links ativos no momento: {activeTrackedLinksCount}</li>
                  </ul>
                </div>
              ) : null}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
