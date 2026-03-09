"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type DestinationType = "whatsapp" | "url";

type FormState = {
  name: string;
  destination_type: DestinationType;
  phone_number: string;
  destination_url: string;
  prefill_message: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  ad_account_id: string;
  campaign_id: string;
  adset_id: string;
  ad_id: string;
  active: boolean;
};

type DetailResponse = {
  id: string;
  slug: string;
  name: string;
  destination_type: DestinationType;
  destination_url: string | null;
  phone_number: string | null;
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
  active: boolean;
  tenant_path_segment: string;
  public_tracking_url: string;
  error?: string;
};

type ListResponse = {
  tenant_path_segment?: string;
  error?: string;
};

type SaveResponse = {
  id?: string;
  slug?: string;
  error?: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

type ToastState = {
  type: "success" | "error";
  message: string;
};

const DEFAULT_FORM: FormState = {
  name: "",
  destination_type: "whatsapp",
  phone_number: "",
  destination_url: "",
  prefill_message: "",
  utm_source: "",
  utm_medium: "",
  utm_campaign: "",
  utm_content: "",
  utm_term: "",
  ad_account_id: "",
  campaign_id: "",
  adset_id: "",
  ad_id: "",
  active: true,
};

function normalizeHttpUrl(raw: string): string {
  const url = new URL(raw);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("URL deve iniciar com http:// ou https://");
  }

  return url.toString();
}

function slugifyName(value: string): string {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "tracking-link";
}

function normalizePhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  return `+${digits.startsWith("55") ? digits : `55${digits}`}`;
}

function composePreviewMessage(prefillMessage: string): string {
  const raw = prefillMessage.trim();
  const template = raw || "Ola! {ref} quero saber mais";
  const replaced = template.includes("{ref}")
    ? template.split("{ref}").join("EXEMPLO1234")
    : template;

  if (/\[ref:\s*[A-Za-z0-9]{4,}\]/i.test(replaced)) {
    return replaced;
  }

  return `${replaced} [ref: EXEMPLO1234]`;
}

function guessFieldErrors(message: string): FieldErrors {
  const lowered = message.toLowerCase();
  const fieldErrors: FieldErrors = {};

  if (lowered.includes("name")) {
    fieldErrors.name = message;
  }

  if (lowered.includes("phone_number")) {
    fieldErrors.phone_number = message;
  }

  if (lowered.includes("destination_url")) {
    fieldErrors.destination_url = message;
  }

  if (lowered.includes("destination_type")) {
    fieldErrors.destination_type = message;
  }

  return fieldErrors;
}

function TrackingLinksNewPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [existingSlug, setExistingSlug] = useState<string | null>(null);
  const [tenantPathSegment, setTenantPathSegment] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [importedFromAds, setImportedFromAds] = useState(false);

  const prefillAppliedRef = useRef(false);

  const editId = searchParams.get("edit_id")?.trim() || null;
  const isEditMode = Boolean(editId);

  const baseTrackingUrl = useMemo(() => {
    const env = process.env.NEXT_PUBLIC_TRACKING_BASE_URL?.trim();

    if (env) {
      return env.replace(/\/+$/, "");
    }

    if (typeof window !== "undefined") {
      return window.location.origin;
    }

    return "";
  }, []);

  const previewSlug = useMemo(() => {
    if (isEditMode && existingSlug) {
      return existingSlug;
    }

    return `${slugifyName(form.name)}-xxxx`;
  }, [existingSlug, form.name, isEditMode]);

  const previewPublicTrackingUrl = useMemo(() => {
    const fallbackBase = baseTrackingUrl || "https://track.origemads.com.br";
    const tenantPath = tenantPathSegment || "tenant";

    return `${fallbackBase}/r/${encodeURIComponent(tenantPath)}/${encodeURIComponent(previewSlug)}`;
  }, [baseTrackingUrl, previewSlug, tenantPathSegment]);

  const previewMessage = useMemo(() => composePreviewMessage(form.prefill_message), [form.prefill_message]);

  const previewDestination = useMemo(() => {
    if (form.destination_type === "whatsapp") {
      const digits = form.phone_number.replace(/\D/g, "");
      const waNumber = digits || "5511999999999";
      const target = new URL(`https://wa.me/${waNumber}`);
      target.searchParams.set("text", previewMessage);
      return target.toString();
    }

    if (!form.destination_url.trim()) {
      return "https://seu-destino.exemplo";
    }

    try {
      return normalizeHttpUrl(form.destination_url.trim());
    } catch {
      return "URL invalida";
    }
  }, [form.destination_type, form.destination_url, form.phone_number, previewMessage]);

  const fetchAccessToken = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    return session?.access_token || null;
  }, [supabase]);

  const loadTenantPathSegment = useCallback(async () => {
    const token = await fetchAccessToken();

    if (!token) {
      throw new Error("Sessao expirada. Faca login novamente.");
    }

    const response = await fetch("/api/tracking-links", {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const payload = (await response.json().catch(() => null)) as ListResponse | null;

    if (!response.ok) {
      throw new Error(payload?.error || "Erro ao carregar dados do tenant.");
    }

    setTenantPathSegment(payload?.tenant_path_segment || null);
  }, [fetchAccessToken]);

  const loadEditData = useCallback(async () => {
    if (!editId) {
      return;
    }

    const token = await fetchAccessToken();

    if (!token) {
      throw new Error("Sessao expirada. Faca login novamente.");
    }

    const response = await fetch(`/api/tracking-links/${editId}`, {
      method: "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const payload = (await response.json().catch(() => null)) as DetailResponse | null;

    if (!response.ok || !payload) {
      throw new Error(payload?.error || "Erro ao carregar detalhes do link.");
    }

    setForm({
      name: payload.name || "",
      destination_type: payload.destination_type,
      phone_number: payload.phone_number || "",
      destination_url: payload.destination_url || "",
      prefill_message: payload.prefill_message || "",
      utm_source: payload.utm_source || "",
      utm_medium: payload.utm_medium || "",
      utm_campaign: payload.utm_campaign || "",
      utm_content: payload.utm_content || "",
      utm_term: payload.utm_term || "",
      ad_account_id: payload.ad_account_id || "",
      campaign_id: payload.campaign_id || "",
      adset_id: payload.adset_id || "",
      ad_id: payload.ad_id || "",
      active: payload.active,
    });

    setExistingSlug(payload.slug);
    setTenantPathSegment(payload.tenant_path_segment || null);
  }, [editId, fetchAccessToken]);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      setLoadingInitial(true);
      setInitialError(null);

      try {
        if (isEditMode) {
          await loadEditData();
        } else {
          await loadTenantPathSegment();
        }
      } catch (error) {
        if (!mounted) {
          return;
        }

        setInitialError(
          error instanceof Error ? error.message : "Erro ao carregar configuracao inicial."
        );
      } finally {
        if (mounted) {
          setLoadingInitial(false);
        }
      }
    };

    run();

    return () => {
      mounted = false;
    };
  }, [isEditMode, loadEditData, loadTenantPathSegment]);

  useEffect(() => {
    if (isEditMode || prefillAppliedRef.current) {
      return;
    }

    const source = searchParams.get("source")?.trim() || "";
    const campaign = searchParams.get("campaign")?.trim() || "";
    const utmSource = searchParams.get("utm_source")?.trim() || "";
    const utmMedium = searchParams.get("utm_medium")?.trim() || "";
    const utmCampaign = searchParams.get("utm_campaign")?.trim() || campaign;

    const hasImportedData = Boolean(source || utmSource || utmMedium || utmCampaign);

    if (!hasImportedData) {
      prefillAppliedRef.current = true;
      return;
    }

    setImportedFromAds(true);

    setForm((current) => ({
      ...current,
      name: current.name || (utmCampaign ? `Meta - ${utmCampaign}` : current.name),
      utm_source: utmSource || current.utm_source,
      utm_medium: utmMedium || current.utm_medium,
      utm_campaign: utmCampaign || current.utm_campaign,
    }));

    prefillAppliedRef.current = true;
  }, [isEditMode, searchParams]);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validateForm = (): FieldErrors => {
    const nextErrors: FieldErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = "Nome e obrigatorio.";
    }

    if (!form.destination_type) {
      nextErrors.destination_type = "Destino obrigatorio.";
    }

    if (form.destination_type === "whatsapp") {
      if (!form.phone_number.trim()) {
        nextErrors.phone_number = "phone_number e obrigatorio para destino WhatsApp.";
      }
    }

    if (form.destination_type === "url") {
      if (!form.destination_url.trim()) {
        nextErrors.destination_url = "destination_url e obrigatorio para destino URL.";
      } else {
        try {
          normalizeHttpUrl(form.destination_url.trim());
        } catch {
          nextErrors.destination_url = "destination_url invalido (use http:// ou https://).";
        }
      }
    }

    return nextErrors;
  };

  const copyPreviewUrl = async () => {
    try {
      await navigator.clipboard.writeText(previewPublicTrackingUrl);
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      setCopiedPreview(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGeneralError(null);

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setToast({ type: "error", message: "Corrija os campos obrigatorios antes de salvar." });
      return;
    }

    setSubmitting(true);

    try {
      const token = await fetchAccessToken();

      if (!token) {
        throw new Error("Sessao expirada. Faca login novamente.");
      }

      const payload = {
        name: form.name.trim(),
        destination_type: form.destination_type,
        phone_number: form.destination_type === "whatsapp" ? form.phone_number.trim() : null,
        destination_url: form.destination_type === "url" ? form.destination_url.trim() : null,
        prefill_message: form.prefill_message.trim() || null,
        utm_source: form.utm_source.trim() || null,
        utm_medium: form.utm_medium.trim() || null,
        utm_campaign: form.utm_campaign.trim() || null,
        utm_content: form.utm_content.trim() || null,
        utm_term: form.utm_term.trim() || null,
        ad_account_id: form.ad_account_id.trim() || null,
        campaign_id: form.campaign_id.trim() || null,
        adset_id: form.adset_id.trim() || null,
        ad_id: form.ad_id.trim() || null,
        active: form.active,
      };

      const response = await fetch(isEditMode ? `/api/tracking-links/${editId}` : "/api/tracking-links", {
        method: isEditMode ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const responsePayload = (await response.json().catch(() => null)) as SaveResponse | null;

      if (!response.ok) {
        const message = responsePayload?.error || "Erro ao salvar link.";
        setGeneralError(message);
        setFieldErrors((current) => ({
          ...current,
          ...guessFieldErrors(message),
        }));
        setToast({ type: "error", message });
        return;
      }

      setToast({ type: "success", message: isEditMode ? "Link atualizado!" : "Link criado!" });
      router.push("/dashboard/tracking-links");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro inesperado ao salvar.";
      setGeneralError(message);
      setToast({ type: "error", message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInitial) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
        <div className="mx-auto max-w-5xl space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="h-6 w-56 animate-pulse rounded bg-slate-800" />
          <div className="h-24 animate-pulse rounded bg-slate-800" />
          <div className="h-24 animate-pulse rounded bg-slate-800" />
        </div>
      </main>
    );
  }

  if (initialError) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-100">
          <p className="text-lg font-semibold">Erro ao carregar tela de link</p>
          <p className="mt-2 text-sm">{initialError}</p>
          <Link
            href="/dashboard/tracking-links"
            className="mt-4 inline-flex rounded-lg border border-red-300/40 px-4 py-2 text-sm font-medium"
          >
            Voltar para Tracking Links
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-slate-400">Tracking Links</p>
            <h1 className="mt-1 text-3xl font-bold">
              {isEditMode ? "Editar link" : "Novo link rastreavel"}
            </h1>
          </div>

          <Link
            href="/dashboard/tracking-links"
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
          >
            Voltar
          </Link>
        </header>

        {importedFromAds ? (
          <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Dados importados do seu anuncio Meta.
          </div>
        ) : null}

        {toast ? (
          <div
            className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
              toast.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-red-500/30 bg-red-500/10 text-red-200"
            }`}
          >
            {toast.message}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <details open className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.08em] text-slate-300">
              1. Identificacao
            </summary>
            <div className="mt-4">
              <label className="text-xs uppercase tracking-[0.08em] text-slate-400">Nome *</label>
              <input
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Link principal da campanha"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:ring"
              />
              {fieldErrors.name ? (
                <p className="mt-1 text-xs text-red-300">{fieldErrors.name}</p>
              ) : null}
            </div>
          </details>

          <details open className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.08em] text-slate-300">
              2. Destino
            </summary>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateField("destination_type", "whatsapp")}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                  form.destination_type === "whatsapp"
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 text-slate-300 hover:border-slate-500"
                }`}
              >
                WhatsApp
              </button>

              <button
                type="button"
                onClick={() => updateField("destination_type", "url")}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                  form.destination_type === "url"
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 text-slate-300 hover:border-slate-500"
                }`}
              >
                URL
              </button>
            </div>

            {form.destination_type === "whatsapp" ? (
              <div className="mt-4 grid gap-4">
                <div>
                  <label className="text-xs uppercase tracking-[0.08em] text-slate-400">
                    phone_number (E.164) *
                  </label>
                  <input
                    value={form.phone_number}
                    onChange={(event) => updateField("phone_number", normalizePhoneInput(event.target.value))}
                    placeholder="+5511999999999"
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:ring"
                  />
                  {fieldErrors.phone_number ? (
                    <p className="mt-1 text-xs text-red-300">{fieldErrors.phone_number}</p>
                  ) : null}
                </div>

                <div>
                  <label className="text-xs uppercase tracking-[0.08em] text-slate-400">
                    prefill_message
                  </label>
                  <textarea
                    value={form.prefill_message}
                    onChange={(event) => updateField("prefill_message", event.target.value)}
                    placeholder="Ola! {ref} quero saber mais"
                    rows={3}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:ring"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <label className="text-xs uppercase tracking-[0.08em] text-slate-400">destination_url *</label>
                <input
                  value={form.destination_url}
                  onChange={(event) => updateField("destination_url", event.target.value)}
                  placeholder="https://sualoja.com/oferta"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:ring"
                />
                {fieldErrors.destination_url ? (
                  <p className="mt-1 text-xs text-red-300">{fieldErrors.destination_url}</p>
                ) : null}
              </div>
            )}
          </details>

          <details open className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.08em] text-slate-300">
              3. Campanha
            </summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <input
                value={form.utm_source}
                onChange={(event) => updateField("utm_source", event.target.value)}
                placeholder="utm_source"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
              />
              <input
                value={form.utm_medium}
                onChange={(event) => updateField("utm_medium", event.target.value)}
                placeholder="utm_medium"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
              />
              <input
                value={form.utm_campaign}
                onChange={(event) => updateField("utm_campaign", event.target.value)}
                placeholder="utm_campaign"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
              />
              <input
                value={form.utm_content}
                onChange={(event) => updateField("utm_content", event.target.value)}
                placeholder="utm_content"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
              />
              <input
                value={form.utm_term}
                onChange={(event) => updateField("utm_term", event.target.value)}
                placeholder="utm_term"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
              />
            </div>
          </details>

          <details open className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.08em] text-slate-300">
              4. Preview
            </summary>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-slate-400">URL publica</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    value={previewPublicTrackingUrl}
                    readOnly
                    className="min-w-[280px] flex-1 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={copyPreviewUrl}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-slate-500"
                  >
                    {copiedPreview ? "Copiado!" : "Copiar URL publica"}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-slate-400">Destino real</p>
                <p className="mt-1 break-all rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200">
                  {previewDestination}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-slate-400">Mensagem</p>
                <p className="mt-1 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200">
                  {previewMessage}
                </p>
              </div>
            </div>
          </details>

          {generalError ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {generalError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : null}
              {submitting ? "Salvando..." : isEditMode ? "Salvar alteracoes" : "Criar link"}
            </button>

            <Link
              href="/dashboard/tracking-links"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
            >
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}

function TrackingLinksNewPageFallback() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-5xl space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="h-6 w-56 animate-pulse rounded bg-slate-800" />
        <div className="h-24 animate-pulse rounded bg-slate-800" />
        <div className="h-24 animate-pulse rounded bg-slate-800" />
      </div>
    </main>
  );
}

export default function TrackingLinksNewPage() {
  return (
    <Suspense fallback={<TrackingLinksNewPageFallback />}>
      <TrackingLinksNewPageContent />
    </Suspense>
  );
}
