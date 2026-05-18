"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { getSupabaseBrowserClient } from "@/lib/supabase";

const setupCopy = journeyCopy.connectAds.salesSetup;

type SalesSource = {
  id: string;
  source_type: string;
  provider: string;
  name: string;
  status: string;
  health_status: string;
  secret_preview: string | null;
};

type SalesSourcesResponse = {
  items?: SalesSource[];
  item?: SalesSource;
  secret?: string;
};

type SalesPathId = (typeof setupCopy.paths)[number]["id"] | "technical";

const payloadExample = `{
  "tracking_id": "trk:UUID_DA_CONVERSA",
  "external_order_id": "pedido-123",
  "revenue": 197,
  "currency": "BRL"
}`;

function getErrorText(response: Response): string {
  if (response.status === 401 || response.status === 403) {
    return "Entre na sua conta para criar o canal.";
  }

  return setupCopy.createErrorMessage;
}

function formatStatus(status: string): string {
  if (status === "active") {
    return "Ativo";
  }

  if (status === "inactive") {
    return "Pausado";
  }

  if (status === "revoked") {
    return "Revogado";
  }

  return status;
}

export default function SalesSourceSetup() {
  const [origin, setOrigin] = useState("");
  const [sources, setSources] = useState<SalesSource[]>([]);
  const [selectedPath, setSelectedPath] = useState<SalesPathId | null>(null);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const endpoint = useMemo(
    () => `${origin || "https://origemads.com.br"}/api/webhooks/sale?provider=custom`,
    [origin]
  );

  const selectedSalesPath = useMemo(
    () =>
      selectedPath === "technical" || selectedPath === null
        ? null
        : setupCopy.paths.find((path) => path.id === selectedPath) ?? null,
    [selectedPath]
  );

  const instructionsText = useMemo(() => {
    if (!createdSecret) {
      return "";
    }

    return `Olá! Preciso configurar o envio de vendas confirmadas para o Origem Ads.

Endpoint:
${endpoint}

Header:
X-Origem-Source-Token: ${createdSecret}

Formato:
POST JSON

Payload mínimo:
${payloadExample}

Importante:
- tracking_id aceita UUID puro ou trk:<uuid> — gerados pelo link do Origem Ads após um clique real.
- O código OA-XXXXX (código da conversa) não é aceito neste webhook. Use o tracking_id técnico.
- Para testar, clique no seu link, copie o tracking_id da URL e use neste payload.
- Não use código inventado.`;
  }, [createdSecret, endpoint]);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string> | null> => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      return null;
    }

    return {
      Authorization: `Bearer ${session.access_token}`,
    };
  }, [supabase]);

  const loadSources = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const authHeaders = await getAuthHeaders();

      if (!authHeaders) {
        setSources([]);
        setError("Sessão expirada. Entre novamente.");
        return;
      }

      const response = await fetch("/api/sales-sources", {
        method: "GET",
        cache: "no-store",
        headers: authHeaders,
      });
      const payload = (await response.json().catch(() => ({}))) as SalesSourcesResponse;

      if (!response.ok) {
        throw new Error(setupCopy.errorMessage);
      }

      setSources(Array.isArray(payload.items) ? payload.items : []);
    } catch {
      setError(setupCopy.errorMessage);
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  async function copyValue(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function createSource() {
    setCreating(true);
    setError(null);

    try {
      const authHeaders = await getAuthHeaders();

      if (!authHeaders) {
        setError("Sessão expirada. Entre novamente.");
        return;
      }

      const response = await fetch("/api/sales-sources", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          source_type: "custom",
          provider: "custom",
          name: "Canal de vendas",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as SalesSourcesResponse;

      if (!response.ok || !payload.item || typeof payload.secret !== "string") {
        throw new Error(getErrorText(response));
      }

      setSources((current) => [payload.item as SalesSource, ...current]);
      setCreatedSecret(payload.secret);
      setShowTechnicalDetails(false);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : setupCopy.createErrorMessage);
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#514532]/70 bg-[#171615]/80 p-5">
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
          {setupCopy.eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
          {setupCopy.title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D5C4AB]/80">
          {setupCopy.description}
        </p>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {setupCopy.paths.map((path) => {
          const isSelected = selectedPath === path.id;

          return (
            <button
              key={path.id}
              type="button"
              onClick={() => setSelectedPath(path.id)}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                isSelected
                  ? "border-[#FFB800]/70 bg-[#FFB800]/10"
                  : "border-[#514532]/60 bg-[#111]/70 hover:border-[#6B5B43]"
              }`}
            >
              <span className="block text-base font-semibold text-[#E5E2E1]">
                {path.title}
              </span>
              <span className="mt-2 block text-sm leading-5 text-[#D5C4AB]/75">
                {path.description}
              </span>
              <span className="mt-3 block text-xs text-[#D5C4AB]/60">
                {path.examples}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setSelectedPath("technical")}
        className="mt-4 text-sm text-[#D5C4AB]/75 underline underline-offset-4 transition-colors hover:text-[#E5E2E1]"
      >
        {setupCopy.technicalLinkLabel}
      </button>

      {selectedPath ? (
        <div className="mt-5 rounded-2xl border border-[#514532]/60 bg-[#111]/70 p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#E5E2E1]">
                {selectedPath === "technical"
                  ? setupCopy.technicalTitle
                  : selectedSalesPath?.actionTitle ?? setupCopy.actionTitle}
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#D5C4AB]/75">
                {selectedPath === "technical"
                  ? setupCopy.technicalDescription
                  : selectedSalesPath?.actionDescription ?? setupCopy.actionDescription}
              </p>
            </div>

            <button
              type="button"
              onClick={createSource}
              disabled={creating}
              className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900] transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? setupCopy.creatingLabel : setupCopy.createLabel}
            </button>
          </div>

          <ol className="mt-5 grid gap-3 text-sm text-[#EDE7DA] sm:grid-cols-2">
            {setupCopy.steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3 rounded-xl bg-[#0B0B0B]/70 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#FFB800]/30 text-xs font-semibold text-[#FFDCA1]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadSources()}
              className="rounded-lg border border-amber-300/30 px-3 py-1 text-xs font-semibold text-amber-100"
            >
              {setupCopy.retryLabel}
            </button>
          </div>
        </div>
      ) : null}

      {createdSecret ? (
        <div className="mt-5 rounded-2xl border border-[#FFB800]/25 bg-[#FFB800]/10 p-4">
          <p className="text-sm font-semibold text-[#FFDCA1]">
            {setupCopy.createdTitle}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#EDE7DA]">
            {setupCopy.tokenWarning}
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void copyValue("instructions", instructionsText)}
              className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
            >
              {copiedKey === "instructions"
                ? setupCopy.copiedLabel
                : setupCopy.copyInstructionsLabel}
            </button>

            <button
              type="button"
              onClick={() => setShowTechnicalDetails((current) => !current)}
              className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
            >
              {showTechnicalDetails
                ? setupCopy.hideTechnicalDetailsLabel
                : setupCopy.showTechnicalDetailsLabel}
            </button>
          </div>
        </div>
      ) : null}

      {createdSecret && showTechnicalDetails ? (
        <div className="mt-5 grid gap-3 rounded-xl border border-[#514532]/60 bg-[#111]/70 p-4">
          <CopyField
            label={setupCopy.endpointLabel}
            value={endpoint}
            copyKey="endpoint"
            copiedKey={copiedKey}
            onCopy={copyValue}
          />
          <CopyField
            label={setupCopy.headerLabel}
            value="X-Origem-Source-Token"
            copyKey="header"
            copiedKey={copiedKey}
            onCopy={copyValue}
          />
          <CopyField
            label={setupCopy.tokenLabel}
            value={createdSecret}
            copyKey="token"
            copiedKey={copiedKey}
            onCopy={copyValue}
          />

          <div className="rounded-lg border border-[#514532]/60 bg-[#080808] p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                {setupCopy.payloadLabel}
              </p>
              <button
                type="button"
                onClick={() => void copyValue("payload", payloadExample)}
                className="rounded-lg border border-[#514532]/70 px-3 py-1 text-xs text-[#E5E2E1]"
              >
                {copiedKey === "payload" ? setupCopy.copiedLabel : setupCopy.copyLabel}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#050505] p-3 text-xs leading-5 text-[#EDE7DA]">
              {payloadExample}
            </pre>
            <p className="mt-3 text-xs leading-5 text-[#D5C4AB]/60">
              <strong className="text-[#D5C4AB]/80">tracking_id</strong> aceita UUID puro ou{" "}
              <code className="text-[#FFDCA1]">trk:&lt;uuid&gt;</code>. O código{" "}
              <code className="text-[#D5C4AB]/80">OA-XXXXX</code> não é aceito aqui — use o
              tracking_id técnico gerado pelo link após um clique real. Não use código inventado.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-5 rounded-2xl border border-[#514532]/60 bg-[#111]/70 p-4">
        <p className="text-sm font-semibold text-[#E5E2E1]">
          {setupCopy.existingTitle}
        </p>

        {loading ? (
          <p className="mt-3 text-sm text-[#D5C4AB]/70">{setupCopy.loadingLabel}</p>
        ) : sources.length === 0 ? (
          <p className="mt-3 text-sm text-[#D5C4AB]/70">{setupCopy.emptyState}</p>
        ) : (
          <div className="mt-3 space-y-3">
            {sources.map((source) => (
              <div key={source.id} className="rounded-xl border border-[#514532]/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#E5E2E1]">{source.name}</p>
                  <span className="rounded-full border border-[#FFB800]/20 px-2 py-1 text-xs text-[#FFDCA1]">
                    {formatStatus(source.status)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-[#D5C4AB]/65">
                  {setupCopy.savedTokenUnavailable}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CopyField({
  label,
  value,
  copyKey,
  copiedKey,
  onCopy,
}: {
  label: string;
  value: string;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => Promise<void>;
}) {
  return (
    <div className="rounded-lg border border-[#514532]/60 bg-[#0B0B0B]/70 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">{label}</p>
        <button
          type="button"
          onClick={() => void onCopy(copyKey, value)}
          className="rounded-lg border border-[#514532]/70 px-3 py-1 text-xs text-[#E5E2E1]"
        >
          {copiedKey === copyKey ? setupCopy.copiedLabel : setupCopy.copyLabel}
        </button>
      </div>
      <code className="mt-2 block break-all text-xs leading-5 text-[#EDE7DA]">{value}</code>
    </div>
  );
}



