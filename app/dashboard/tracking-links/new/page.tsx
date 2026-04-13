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

function StepChip({
  index,
  title,
  description,
}: {
  index: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-[#514532]/65 bg-[#141414]/90 p-4">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#7B5D1D]/70 bg-[#FFB800]/10 text-xs font-semibold text-[#F7D77A]">
          {index}
        </span>
        <p className="text-sm font-semibold text-[#F7F3EE]">{title}</p>
      </div>
      <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/78">{description}</p>
    </div>
  );
}

function NewTrackingLinkSkeleton() {
  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className={authTheme.shellGlowTop} />
      <div className={authTheme.shellGlowRight} />

      <div className="relative z-10 mx-auto max-w-5xl">
        <div className="mb-4 h-[74px] rounded-[18px] border border-white/10 bg-[rgba(8,16,28,0.86)] shadow-[0_20px_60px_rgba(0,0,0,0.28)]" />

        <section
          className={`${authTheme.card} mt-4 overflow-hidden border-[#514532]/80 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_26%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)]`}
        >
          <div className="space-y-4">
            <div className="h-3 w-28 rounded-full bg-white/10" />
            <div className="h-12 w-full max-w-2xl rounded-2xl bg-white/10" />
            <div className="h-4 w-full max-w-3xl rounded-full bg-white/10" />
            <div className="h-4 w-full max-w-xl rounded-full bg-white/5" />
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            <div className="h-24 rounded-2xl border border-[#514532]/65 bg-[#141414]/70" />
            <div className="h-24 rounded-2xl border border-[#514532]/65 bg-[#141414]/70" />
            <div className="h-24 rounded-2xl border border-[#514532]/65 bg-[#141414]/70" />
          </div>

          <div className="mt-10 mx-auto max-w-3xl rounded-[30px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-6">
            <div className="space-y-6">
              <div className="h-24 rounded-2xl border border-[#514532]/60 bg-[#111111]/60" />
              <div className="h-64 rounded-[24px] border border-[#514532]/60 bg-[#111111]/60" />
              <div className="h-12 rounded-xl bg-white/10" />
            </div>
          </div>
        </section>
      </div>
    </main>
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

      <div className="relative z-10 mx-auto max-w-5xl">
        <ProductNav />

        <section
          className={`${authTheme.card} mt-4 overflow-hidden border-[#514532]/80 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_26%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)]`}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.32),transparent)]" />

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className={authTheme.overline}>
                {createdUrl ? "Link criado" : "Primeiro passo"}
              </p>
              <h1 className={`mt-3 ${authTheme.heading} sm:text-5xl`}>
                {createdUrl
                  ? "Seu link está pronto para circular"
                  : "Criar link de rastreamento"}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#D5C4AB]/80 sm:text-base">
                {createdUrl
                  ? "Agora o passo certo é colocar esse link em uso. A leitura só começa quando ele gerar clique, conversa ou venda."
                  : "Use um link diferente para cada anúncio, campanha ou canal. Depois de criar, copie o link e use no seu anúncio, post ou bio."}
              </p>
              
              <p className="mt-5 text-sm text-[#D5C4AB]/72">
                {loadingPlanState
                  ? `Plano ${definition.label}`
                  : `Plano ${definition.label} · ${activeTrackedLinksCount} de ${maxTrackedLinksActive} links ativos`}
              </p>
            </div>

            <Link

              href="/dashboard/tracking-links"
              className="text-sm text-[#D5C4AB]/78 transition-colors hover:text-[#F7F3EE]"
            >
              Ver meus links
            </Link>
          </div>

          {!createdUrl ? (
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              <StepChip
                index="1"
                title="Dê um nome para o link"
                description="Use um nome simples para reconhecer esse link depois."
              />
              <StepChip
                index="2"
                title="Crie e copie o link"
                description="Depois de criar, ele fica pronto para entrar em circulação."
              />
              <StepChip
                index="3"
                title="Coloque no canal certo"
                description="A leitura só nasce quando esse link começa a gerar sinal real."
              />
            </div>
          ) : null}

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
            <div className="mt-8 space-y-6">
              <div className="rounded-[28px] border border-emerald-400/28 bg-[linear-gradient(180deg,rgba(16,185,129,0.14),rgba(16,185,129,0.05))] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.28)]">
                <div className="flex flex-col gap-5">
                  <div>
                    <p className="text-sm font-semibold text-emerald-200">
                      Link pronto para uso
                    </p>
                    <p className="mt-3 break-all rounded-2xl border border-white/10 bg-[#111111]/80 px-4 py-4 text-sm text-[#F7F3EE]">
                      {createdUrl}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#111111]/70 p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Caminho do link
                      </p>
                      <p className="mt-2 font-mono text-xs text-[#D5C4AB]">
                        {shortPublicPath(createdUrl)}
                      </p>
                    </div>

                    {destinationType === "whatsapp" ? (
                      <div className="rounded-2xl border border-white/10 bg-[#111111]/70 p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                          Mensagem que abre a conversa
                        </p>
                        <p className="mt-2 text-sm leading-6 text-[#E5E2E1]">
                          {resolvedPrefillMessage}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-[#111111]/70 p-4">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                          Destino final
                        </p>
                        <p className="mt-2 break-all text-sm leading-6 text-[#E5E2E1]">
                          {destinationUrl || "—"}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-2xl border border-white/10 bg-[#111111]/70 p-5">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-200/75">
                        Próximo passo recomendado
                      </p>
                      <h2 className="mt-3 text-2xl font-semibold text-[#F7F3EE]">
                        Colocar esse link em circulação
                      </h2>
                      <p className="mt-3 max-w-3xl text-sm leading-6 text-[#E5E2E1]/82">
                        Primeiro copie e publique o link no anúncio, post, bio ou canal certo. Sem uso real, ainda não existe leitura para abrir.
                      </p>

                      <div className="mt-5 flex flex-wrap gap-3">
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

                        {createdId ? (
                          <Link
                            href={`/dashboard/tracking-links/${createdId}`}
                            className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#D5C4AB] transition-colors hover:bg-[#222222]"
                          >
                            Abrir detalhes
                          </Link>
                        ) : null}

                        <Link
                          href="/dashboard/tracking-links"
                          className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                        >
                          Ver meus links
                        </Link>
                      </div>

                      <div className="mt-4 rounded-2xl border border-white/10 bg-[#0F1110]/80 p-4">
                        <p className="text-sm font-medium text-[#E5E2E1]">
                          Quando a leitura aparece?
                        </p>
                        <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/82">
                          Quando esse link começar a gerar clique, conversa ou venda. Antes disso, ele está pronto, mas ainda sem sinal real.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#6E5520]/70 bg-[linear-gradient(180deg,rgba(255,184,0,0.08),rgba(255,184,0,0.03))] p-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#F7D77A]/85">
                        Etapa opcional · enriquecer a leitura
                      </p>
                      <p className="mt-2 text-sm text-[#E8D8BF]/90">
                        Depois que o link estiver em uso, você pode conectar Meta e Google para trazer mais contexto para a leitura.
                      </p>
                      <div className="mt-3">
                        <Link
                          href="/connect-ads"
                          className="inline-flex rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00] transition-colors hover:brightness-105"
                        >
                          Conectar Meta e Google
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={resetForAnotherLink}
                  className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#D5C4AB] transition-colors hover:bg-[#222222] hover:text-[#F7F3EE]"
                >
                  Criar outro link
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-10">
              <div className="mx-auto max-w-3xl rounded-[30px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(24,24,24,0.94),rgba(16,16,16,0.94))] p-4 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-6">
                <div className="space-y-8">
                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                        Identificação
                      </p>
                      <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                        Como você vai reconhecer esse link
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
                        className="mt-2 h-12 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
                        required
                      />
                      <p className="mt-2 text-xs text-[#D5C4AB]/65">
                        Use um nome simples para reconhecer essa origem depois.
                      </p>
                    </label>
                  </div>

                  <div className="rounded-[24px] border border-[#514532]/60 bg-[#111111] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm font-medium text-[#E5E2E1]">
                        Para onde esse link vai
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
                      <div className="mt-5 space-y-6">
                        <WhatsAppPhoneField
                          value={phoneNumber}
                          onChange={setPhoneNumber}
                          label="Número de WhatsApp"
                          id="tracking-whatsapp"
                          name="phone_number"
                        />

                        <div className="rounded-[22px] border border-[#514532]/60 bg-[#151515] p-4 sm:p-5">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                              Como a conversa vai começar
                            </p>
                            <h3 className="mt-2 text-lg font-semibold text-[#F7F3EE]">
                              Defina a mensagem que vai abrir o WhatsApp
                            </h3>
                          </div>

                          <div className="mt-5 space-y-5">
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
                                Use {"{ref}"} no texto quando quiser inserir a referência curta automaticamente.
                              </p>
                            </label>

                            <details
                              open={advancedOpen}
                              onToggle={(event) =>
                                setAdvancedOpen(event.currentTarget.open)
                              }
                              className="rounded-2xl border border-[#514532]/60 bg-[#111111]/70 p-4"
                            >
                              <summary className="cursor-pointer list-none text-sm font-medium text-[#F7F3EE]">
                                Personalização opcional
                              </summary>

                              <div className="mt-4 space-y-4">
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
                                    className="mt-2 h-12 w-full rounded-2xl border border-[#514532]/70 bg-[#171717] px-4 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/35 focus:border-[#FFB800]"
                                  />
                                  <p className="mt-2 text-xs text-[#D5C4AB]/65">
                                    Esse texto entra automaticamente na mensagem. Se não editar, ele é sugerido com base no nome do link.
                                  </p>
                                </label>
                              </div>
                            </details>

                            <div className="rounded-2xl border border-[#6E5520]/70 bg-[linear-gradient(180deg,rgba(255,184,0,0.08),rgba(255,184,0,0.03))] p-4">
                              <p className="text-[11px] uppercase tracking-[0.16em] text-[#F7D77A]/80">
                                Como a mensagem vai ficar
                              </p>
                              <p className="mt-3 text-sm leading-6 text-[#F7F3EE]">
                                {resolvedPrefillMessage}
                              </p>
                            </div>
                          </div>
                        </div>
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

                  <div className="space-y-3">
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

                    <div className="flex justify-center">
                      <Link
                        href="/dashboard/tracking-links"
                        className="text-sm text-[#D5C4AB]/75 transition-colors hover:text-[#F7F3EE]"
                      >
                        Ver meus links
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}