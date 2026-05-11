"use client";

import { useEffect, useMemo, useState } from "react";
import { journeyCopy } from "@/lib/copy/journeyCopy";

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

const setupCopy = journeyCopy.connectAds.salesSetup;

const payloadExample = `{
  "tracking_id": "TRACKING_ID_DA_VENDA",
  "external_order_id": "pedido-123",
  "revenue": 197,
  "currency": "BRL"
}`;

function getErrorText(response: Response): string {
  if (response.status === 401 || response.status === 403) {
    return "Entre na sua conta para criar a fonte.";
  }

  return setupCopy.createErrorMessage;
}

export default function SalesSourceSetup() {
  const [origin, setOrigin] = useState("");
  const [sources, setSources] = useState<SalesSource[]>([]);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const endpoint = useMemo(
    () => `${origin || "https://origemads.com.br"}/api/webhooks/sale?provider=custom`,
    [origin]
  );

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSources() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/sales-sources", {
          method: "GET",
          credentials: "same-origin",
        });
        const payload = (await response.json().catch(() => ({}))) as SalesSourcesResponse;

        if (!response.ok) {
          throw new Error(setupCopy.errorMessage);
        }

        if (active) {
          setSources(Array.isArray(payload.items) ? payload.items : []);
        }
      } catch {
        if (active) {
          setError(setupCopy.errorMessage);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSources();

    return () => {
      active = false;
    };
  }, []);

  async function copyValue(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function createSource() {
    setCreating(true);
    setError(null);

    try {
      const response = await fetch("/api/sales-sources", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          source_type: "custom",
          provider: "custom",
          name: "Fonte de vendas",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as SalesSourcesResponse;

      if (!response.ok || !payload.item || typeof payload.secret !== "string") {
        throw new Error(getErrorText(response));
      }

      setSources((current) => [payload.item as SalesSource, ...current]);
      setCreatedSecret(payload.secret);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : setupCopy.createErrorMessage);
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#514532]/70 bg-[#171615]/80 p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold text-[#E5E2E1]">{setupCopy.title}</h2>
          <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
            {setupCopy.description}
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
          <li key={step} className="flex items-start gap-3 rounded-xl bg-[#111]/70 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#FFB800]/30 text-xs font-semibold text-[#FFDCA1]">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {error ? (
        <p className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      {createdSecret ? (
        <div className="mt-5 grid gap-3 rounded-xl border border-[#FFB800]/20 bg-[#FFB800]/10 p-4">
          <p className="text-sm font-semibold text-[#FFDCA1]">{setupCopy.tokenWarning}</p>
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
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
        <div className="rounded-xl border border-[#514532]/60 bg-[#111]/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#E5E2E1]">{setupCopy.payloadLabel}</p>
            <button
              type="button"
              onClick={() => copyValue("payload", payloadExample)}
              className="rounded-lg border border-[#514532]/70 px-3 py-1 text-xs text-[#E5E2E1]"
            >
              {copiedKey === "payload" ? setupCopy.copiedLabel : setupCopy.copyLabel}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#080808] p-3 text-xs leading-5 text-[#EDE7DA]">
            {payloadExample}
          </pre>
        </div>

        <div className="rounded-xl border border-[#514532]/60 bg-[#111]/70 p-4">
          <p className="text-sm font-semibold text-[#E5E2E1]">{setupCopy.existingTitle}</p>
          {loading ? (
            <p className="mt-3 text-sm text-[#D5C4AB]/70">{setupCopy.loadingLabel}</p>
          ) : sources.length === 0 ? (
            <p className="mt-3 text-sm text-[#D5C4AB]/70">{setupCopy.emptyState}</p>
          ) : (
            <div className="mt-3 space-y-3">
              {sources.map((source) => (
                <div key={source.id} className="rounded-lg border border-[#514532]/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#E5E2E1]">{source.name}</p>
                    <span className="rounded-full border border-[#FFB800]/20 px-2 py-1 text-xs text-[#FFDCA1]">
                      {source.status}
                    </span>
                  </div>
                  <dl className="mt-3 grid gap-2 text-xs text-[#D5C4AB]/75">
                    <div className="flex justify-between gap-3">
                      <dt>Tipo</dt>
                      <dd>{source.source_type}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Provider</dt>
                      <dd>{source.provider}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Health</dt>
                      <dd>{source.health_status}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Preview</dt>
                      <dd>{source.secret_preview ?? "-"}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-[#D5C4AB]/65">
                    {setupCopy.savedTokenUnavailable}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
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
    <div className="rounded-lg border border-[#514532]/60 bg-[#111]/70 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">{label}</p>
        <button
          type="button"
          onClick={() => onCopy(copyKey, value)}
          className="rounded-lg border border-[#514532]/70 px-3 py-1 text-xs text-[#E5E2E1]"
        >
          {copiedKey === copyKey ? setupCopy.copiedLabel : setupCopy.copyLabel}
        </button>
      </div>
      <code className="mt-2 block break-all text-xs leading-5 text-[#EDE7DA]">{value}</code>
    </div>
  );
}
