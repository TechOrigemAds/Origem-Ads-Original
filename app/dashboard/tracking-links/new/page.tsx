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
import { usePlanCapabilities } from "@/hooks/usePlanCapabilities";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { CapabilityOverrides } from "@/lib/plans/planCapabilities";

type DestinationType = "whatsapp" | "url";

type TrackingLinkItem = {
  id: string;
  active: boolean | null;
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

export default function NewTrackingLinkPage() {
  const [name, setName] = useState("");
  const [destinationType, setDestinationType] =
    useState<DestinationType>("whatsapp");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [prefillMessage, setPrefillMessage] = useState(
    "Olá! Vim pelo anúncio e quero saber mais. Ref: {ref}"
  );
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

  const [trackingItems, setTrackingItems] = useState<TrackingLinkItem[]>([]);
  const [tenantPlanCode, setTenantPlanCode] = useState<string | null>(null);
  const [tenantCapabilities, setTenantCapabilities] =
    useState<CapabilityOverrides | null>(null);

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const previewSlug = useMemo(() => {
    const base = slugify(name);
    return base || "novo-link";
  }, [name]);

  const previewPublicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/r/${previewSlug}`
      : `/r/${previewSlug}`;

  const previewMessage = prefillMessage.replace(/\{ref\}/g, "ABC1234");

  const activeTrackedLinksCount = useMemo(
    () => trackingItems.filter((item) => item.active !== false).length,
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
          utm_source: utmSource,
          utm_medium: utmMedium,
          utm_campaign: utmCampaign,
          utm_content: utmContent,
          utm_term: utmTerm,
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
      await loadTrackingLinksState();
    } catch {
      setErrorMessage("Erro de conexão ao criar o link.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyCreatedUrl() {
    if (!createdUrl) {
      return;
    }

    try {
      await navigator.clipboard.writeText(createdUrl);
    } catch {
      setErrorMessage("Não foi possível copiar o link criado.");
    }
  }

  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className={authTheme.card}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={authTheme.overline}>
                Novo Tracking Link
              </p>
              <h1 className={`mt-3 ${authTheme.heading} sm:text-4xl`}>
                Crie sua próxima origem rastreável
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-[#D5C4AB]/85 sm:text-base">
                Cada link é uma nova origem que alimenta o radar. Quanto melhor você separar
                campanhas e criativos, mais clara fica a decisão do sistema.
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
            <div className={`mt-6 ${authTheme.errorBox}`}>
              {errorMessage}
            </div>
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
            <div className="mt-6 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-5">
              <p className="text-sm font-semibold text-emerald-200">
                Seu link está pronto
              </p>
              <p className="mt-2 break-all text-sm text-[#E5E2E1]">{createdUrl}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCopyCreatedUrl}
                  className="rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0E0E0E]"
                >
                  Copiar link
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
            className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]"
          >
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/55 p-5">
                <p className={authTheme.overline}>
                  Identificação
                </p>

                <label className="mt-4 block">
                  <span className="text-sm font-medium text-[#E5E2E1]">Nome do link</span>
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

              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/55 p-5">
                <p className={authTheme.overline}>
                  Destino
                </p>

                <div className="mt-4 flex gap-3">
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
                  <label className="mt-4 block">
                    <span className="text-sm font-medium text-[#E5E2E1]">
                      Número de WhatsApp
                    </span>
                    <input
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value)}
                      placeholder="Ex.: 5547999999999"
                      className="mt-2 h-11 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                      required
                    />
                    <span className="mt-2 block text-xs text-[#D5C4AB]/75">
                      Esse é o número que vai receber as conversas desse link.
                    </span>
                  </label>
                ) : (
                  <label className="mt-4 block">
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

                <label className="mt-4 block">
                  <span className="text-sm font-medium text-[#E5E2E1]">
                    Mensagem pré-preenchida
                  </span>
                  <textarea
                    value={prefillMessage}
                    onChange={(event) => setPrefillMessage(event.target.value)}
                    rows={4}
                    className="mt-2 w-full rounded-xl border border-[#514532]/70 bg-[#1C1B1B] px-4 py-3 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/40 focus:border-[#FFB800]"
                  />
                  <span className="mt-2 block text-xs text-[#D5C4AB]/75">
                    Use {"{ref}"} para inserir a referência única no texto da conversa.
                  </span>
                </label>
              </div>

              <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/55 p-5">
                <p className={authTheme.overline}>
                  Campanha
                </p>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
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

            <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/55 p-5">
              <p className={authTheme.overline}>
                Preview
              </p>

              <div className="mt-4 rounded-2xl border border-[#514532]/80 bg-[#2A2A2A] p-4">
                <p className="text-sm font-semibold text-[#D5C4AB]">
                  URL pública final
                </p>
                <p className="mt-2 break-all text-sm text-[#E5E2E1]">
                  {previewPublicUrl}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                <p className="text-sm font-semibold text-[#E5E2E1]">Destino real</p>
                <p className="mt-2 text-sm text-[#D5C4AB]/85">
                  {destinationType === "whatsapp"
                    ? phoneNumber || "Seu número com DDD"
                    : destinationUrl || "https://..."}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                <p className="text-sm font-semibold text-[#E5E2E1]">
                  Exemplo da mensagem
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#D5C4AB]/85">
                  {previewMessage}
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                <p className="text-sm font-semibold text-[#E5E2E1]">
                  Como isso ajuda o radar
                </p>
                <ul className="mt-3 space-y-2 text-sm text-[#D5C4AB]/85">
                  <li>• Cada link representa uma origem rastreável.</li>
                  <li>• O clique entra no tracking com referência única.</li>
                  <li>• A conversa começa a aparecer no radar com mais contexto.</li>
                </ul>
              </div>

              <div className="mt-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B] p-4">
                <p className="text-sm font-semibold text-[#E5E2E1]">Seu plano hoje</p>
                <ul className="mt-3 space-y-2 text-sm text-[#D5C4AB]/85">
                  <li>• Plano atual: {definition.label}</li>
                  <li>• Limite de links ativos: {maxTrackedLinksActive}</li>
                  <li>• Links ativos no momento: {activeTrackedLinksCount}</li>
                </ul>
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
