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
  created_at: string;
};

type SalesSourcesResponse = {
  items?: SalesSource[];
  item?: SalesSource;
  secret?: string;
};

const payloadExample = `{
  "tracking_id": "trk:UUID_DA_CONVERSA",
  "external_order_id": "pedido-123",
  "revenue": 197,
  "currency": "BRL"
}`;

const manualWebhookCurlExample = `curl -X POST "$APP_URL/api/webhooks/sale?provider=custom" \\
  -H "Content-Type: application/json" \\
  -H "X-Origem-Source-Token: <oa_src_...>" \\
  -d '{
    "tracking_id": "<uuid-real-ou-trk:uuid-real>",
    "external_order_id": "test-<referencia-unica>",
    "revenue": 1.00,
    "currency": "BRL"
  }'`;

function getErrorText(response: Response): string {
  if (response.status === 401 || response.status === 403) {
    return "Entre na sua conta para criar a fonte.";
  }
  return setupCopy.createErrorMessage;
}

function formatStatus(status: string): string {
  if (status === "active") return "Ativo";
  if (status === "inactive") return "Pausado";
  if (status === "revoked") return "Revogado";
  return status;
}

export default function SalesSourceSetup() {
  const [origin, setOrigin] = useState("");
  const [sources, setSources] = useState<SalesSource[]>([]);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [validateTrackingId, setValidateTrackingId] = useState("");
  const [validateTokenInput, setValidateTokenInput] = useState("");
  const [validatingConnection, setValidatingConnection] = useState(false);
  const [validateSuccessMessage, setValidateSuccessMessage] = useState<string | null>(null);
  const [validateErrorMessage, setValidateErrorMessage] = useState<string | null>(null);
  const [revokingIds, setRevokingIds] = useState<Set<string>>(new Set());
  const [expandedEndpointIds, setExpandedEndpointIds] = useState<Set<string>>(new Set());

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const endpoint = useMemo(
    () => `${origin || "https://origemads.com.br"}/api/webhooks/sale?provider=custom`,
    [origin]
  );

  const instructionsText = useMemo(() => {
    if (!createdSecret) return "";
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

    if (sessionError || !session?.access_token) return null;

    return { Authorization: `Bearer ${session.access_token}` };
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

      if (!response.ok) throw new Error(setupCopy.errorMessage);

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

  function toggleEndpoint(id: string) {
    setExpandedEndpointIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function revokeSource(id: string) {
    setRevokingIds((current) => new Set(current).add(id));

    try {
      const authHeaders = await getAuthHeaders();

      if (!authHeaders) {
        setError("Sessão expirada. Entre novamente.");
        return;
      }

      const response = await fetch("/api/sales-sources", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...authHeaders },
        body: JSON.stringify({ id, status: "revoked" }),
      });

      if (!response.ok) throw new Error("Não foi possível revogar a fonte.");

      setSources((current) => current.filter((s) => s.id !== id));
      setExpandedEndpointIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível revogar a fonte.");
    } finally {
      setRevokingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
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
        headers: { "content-type": "application/json", ...authHeaders },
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

  async function handleValidateConnection() {
    const trackingId = validateTrackingId.trim();
    const sourceToken = (createdSecret || validateTokenInput).trim();

    setValidateSuccessMessage(null);
    setValidateErrorMessage(null);

    if (!trackingId) {
      setValidateErrorMessage("tracking_id não informado.");
      return;
    }

    if (!sourceToken) {
      setValidateErrorMessage("O token só aparece ao criar ou rotacionar o canal.");
      return;
    }

    setValidatingConnection(true);

    try {
      const response = await fetch("/api/webhooks/sale/validate?provider=custom", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-origem-source-token": sourceToken,
        },
        body: JSON.stringify({
          tracking_id: trackingId,
          external_order_id: `validate-ui-${Date.now()}`,
          revenue: 1,
          currency: "BRL",
        }),
      });

      if (response.ok) {
        setValidateSuccessMessage(
          "Token válido. tracking_id reconhecido. Pronto para receber vendas reais."
        );
        return;
      }

      if (response.status === 400) {
        setValidateErrorMessage("Confira tracking_id, valor, moeda ou referência do pedido.");
        return;
      }

      if (response.status === 401) {
        setValidateErrorMessage("Token inválido ou ausente.");
        return;
      }

      if (response.status === 403) {
        setValidateErrorMessage(
          "Este token não pertence ao mesmo tenant do tracking_id ou está inativo."
        );
        return;
      }

      if (response.status === 404) {
        setValidateErrorMessage(
          "tracking_id não encontrado. Clique em um link rastreável antes de validar."
        );
        return;
      }

      setValidateErrorMessage("Não foi possível validar agora. Tente novamente.");
    } catch {
      setValidateErrorMessage("Não foi possível validar agora. Tente novamente.");
    } finally {
      setValidatingConnection(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#514532]/70 bg-[#171615]/80 p-5">

      {/* Header + CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#E5E2E1]">Fonte de vendas</h2>
          <p className="mt-1 text-sm leading-6 text-[#D5C4AB]/65">
            Envie pedidos confirmados ao Origem Ads via webhook.
          </p>
        </div>
        <button
          type="button"
          onClick={createSource}
          disabled={creating}
          className="shrink-0 self-start rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-semibold text-[#271900] transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
        >
          {creating ? setupCopy.creatingLabel : setupCopy.createLabel}
        </button>
      </div>

      {/* Erro */}
      {error ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-400/15 bg-amber-500/8 px-4 py-3 text-sm text-amber-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadSources()}
            className="shrink-0 rounded-lg border border-amber-300/25 px-3 py-1 text-xs font-semibold"
          >
            {setupCopy.retryLabel}
          </button>
        </div>
      ) : null}

      {/* Token recém-criado */}
      {createdSecret ? (
        <div className="mt-5 rounded-2xl border border-[#FFB800]/20 bg-[#FFB800]/8 p-4">
          <p className="text-sm font-semibold text-[#FFDCA1]">{setupCopy.createdTitle}</p>
          <p className="mt-1 text-sm text-[#EDE7DA]/75">{setupCopy.tokenWarning}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyValue("instructions", instructionsText)}
              className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
            >
              {copiedKey === "instructions" ? setupCopy.copiedLabel : setupCopy.copyInstructionsLabel}
            </button>
            <button
              type="button"
              onClick={() => setShowTechnicalDetails((c) => !c)}
              className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
            >
              {showTechnicalDetails ? setupCopy.hideTechnicalDetailsLabel : setupCopy.showTechnicalDetailsLabel}
            </button>
          </div>
        </div>
      ) : null}

      {/* Detalhes técnicos */}
      {createdSecret && showTechnicalDetails ? (
        <div className="mt-4 grid gap-2 rounded-xl border border-[#514532]/50 bg-[#111]/70 p-4">
          <CopyField label={setupCopy.endpointLabel} value={endpoint} copyKey="endpoint" copiedKey={copiedKey} onCopy={copyValue} />
          <CopyField label={setupCopy.headerLabel} value="X-Origem-Source-Token" copyKey="header" copiedKey={copiedKey} onCopy={copyValue} />
          <CopyField label={setupCopy.tokenLabel} value={createdSecret} copyKey="token" copiedKey={copiedKey} onCopy={copyValue} />
          <div className="rounded-lg border border-[#514532]/50 bg-[#080808] p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/50">{setupCopy.payloadLabel}</p>
              <button
                type="button"
                onClick={() => void copyValue("payload", payloadExample)}
                className="rounded-lg border border-[#514532]/60 px-3 py-1 text-xs text-[#E5E2E1]"
              >
                {copiedKey === "payload" ? setupCopy.copiedLabel : setupCopy.copyLabel}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#050505] p-3 text-xs leading-5 text-[#EDE7DA]">
              {payloadExample}
            </pre>
            <p className="mt-2 text-xs leading-5 text-[#D5C4AB]/50">
              <strong className="text-[#D5C4AB]/70">tracking_id</strong> aceita UUID puro ou{" "}
              <code className="text-[#FFDCA1]">trk:&lt;uuid&gt;</code>. Não use o código{" "}
              <code className="text-[#D5C4AB]/65">OA-XXXXX</code> — use o tracking_id do link após um clique real.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-5 rounded-lg border border-[#514532]/40 bg-[#0B0B0B]/60 p-3">
        <div className="mb-3 rounded-lg border border-[#514532]/40 bg-[#111]/70 p-3">
          <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/45">Validar conexão</p>
          <div className="mt-2 grid gap-2">
            <input
              type="text"
              value={validateTrackingId}
              onChange={(event) => setValidateTrackingId(event.target.value)}
              placeholder="tracking_id real (uuid ou trk:uuid)"
              className="min-h-10 w-full rounded-lg border border-[#514532]/60 bg-[#080808] px-3 text-xs text-[#EDE7DA] outline-none focus:border-[#FFB800]/60"
            />
            {!createdSecret ? (
              <input
                type="text"
                value={validateTokenInput}
                onChange={(event) => setValidateTokenInput(event.target.value)}
                placeholder="Cole o token oa_src_..."
                className="min-h-10 w-full rounded-lg border border-[#514532]/60 bg-[#080808] px-3 text-xs text-[#EDE7DA] outline-none focus:border-[#FFB800]/60"
              />
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#D5C4AB]/45">
                {createdSecret
                  ? "Usando token recém-criado desta sessão."
                  : "O token só aparece ao criar ou rotacionar o canal."}
              </p>
              <button
                type="button"
                onClick={() => void handleValidateConnection()}
                disabled={validatingConnection}
                className="shrink-0 rounded-lg bg-[#FFB800] px-3 py-2 text-xs font-semibold text-[#271900] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {validatingConnection ? "Validando..." : "Validar conexão"}
              </button>
            </div>
          </div>
          {validateSuccessMessage ? (
            <p className="mt-2 text-xs text-emerald-300">{validateSuccessMessage}</p>
          ) : null}
          {validateErrorMessage ? (
            <p className="mt-2 text-xs text-amber-200">{validateErrorMessage}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/45">Teste manual</p>
            <p className="mt-1 text-xs leading-5 text-[#D5C4AB]/55">
              Use um <code className="text-[#D5C4AB]/70">tracking_id</code> real e o token criado no canal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyValue("manual-curl", manualWebhookCurlExample)}
            className="shrink-0 rounded-lg border border-[#514532]/60 px-3 py-1 text-xs text-[#E5E2E1]"
          >
            {copiedKey === "manual-curl" ? setupCopy.copiedLabel : "Copiar exemplo curl"}
          </button>
        </div>

        <div className="rounded-lg border border-[#514532]/35 bg-[#080808]/55 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D5C4AB]/55">
            Usar com n8n
          </p>
          <p className="mt-2 text-xs leading-5 text-[#D5C4AB]/60">
            Use o n8n só para encaminhar a venda confirmada. Envie{" "}
            <code className="text-[#D5C4AB]/75">tracking_id</code> real do clique,{" "}
            <code className="text-[#D5C4AB]/75">external_order_id</code> único,
            valor e moeda para o webhook custom com o token da fonte. Não use{" "}
            <code className="text-[#D5C4AB]/75">OA-XXXXX</code> e não invente tracking.
          </p>
          <ul className="mt-3 space-y-1.5 text-xs leading-5 text-[#D5C4AB]/50">
            <li>• Não envie tenant_id no payload.</li>
            <li>• external_order_id é obrigatório para evitar duplicidade.</li>
            <li>• O n8n não calcula atribuição e não alimenta o Radar diretamente.</li>
          </ul>
        </div>
        <p className="mt-2 text-xs text-[#D5C4AB]/40">
          Este teste cria venda real no pipeline.
        </p>

        <details className="mt-3 rounded-lg border border-[#514532]/35 bg-[#080808]/70 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-[#FFB800] transition hover:text-[#FFD36A]">
            Ver exemplo curl
          </summary>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#050505] p-3 text-xs leading-5 text-[#EDE7DA]">
            {manualWebhookCurlExample}
          </pre>
          <p className="mt-2 text-xs leading-5 text-[#D5C4AB]/45">
            <code className="text-[#D5C4AB]/65">OA-XXXXX</code> não serve para webhook custom. O Radar pode demorar alguns instantes para refletir.
          </p>
        </details>
      </div>

      {/* Lista de fontes */}
      <div className="mt-6 border-t border-[#514532]/25 pt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D5C4AB]/40">
          {setupCopy.existingTitle}
        </p>

        {loading ? (
          <p className="mt-3 text-sm text-[#D5C4AB]/45">{setupCopy.loadingLabel}</p>
        ) : sources.length === 0 ? (
          <p className="mt-3 text-sm text-[#D5C4AB]/45">{setupCopy.emptyState}</p>
        ) : (
          <div className="mt-2 divide-y divide-[#514532]/20">
            {sources.map((source) => {
              const isExpanded = expandedEndpointIds.has(source.id);
              const isRevoking = revokingIds.has(source.id);
              const createdAt = source.created_at
                ? new Date(source.created_at).toLocaleDateString("pt-BR", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })
                : null;

              return (
                <div key={source.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#E5E2E1]">{source.name}</p>
                      {createdAt ? (
                        <p className="mt-0.5 text-xs text-[#D5C4AB]/40">Criado em {createdAt}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs ${
                          source.status === "active"
                            ? "border-emerald-400/20 text-emerald-400"
                            : "border-[#514532]/40 text-[#D5C4AB]/45"
                        }`}
                      >
                        {formatStatus(source.status)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleEndpoint(source.id)}
                        className="rounded-lg border border-[#514532]/55 px-2.5 py-1 text-xs text-[#D5C4AB]/60 transition-colors hover:border-[#6B5B43] hover:text-[#E5E2E1]"
                      >
                        {isExpanded ? "Ocultar" : "Endpoint"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void revokeSource(source.id)}
                        disabled={isRevoking}
                        className="rounded-lg border border-red-400/15 px-2.5 py-1 text-xs text-red-400/60 transition-colors hover:border-red-400/30 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isRevoking ? "..." : "Revogar"}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="mt-3 space-y-2 rounded-lg border border-[#514532]/35 bg-[#0A0A0A]/80 p-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.12em] text-[#D5C4AB]/40">Endpoint</p>
                        <div className="mt-1 flex items-center gap-2">
                          <code className="flex-1 break-all text-xs text-[#EDE7DA]/85">
                            {`${origin || "https://origemads.com.br"}/api/webhooks/sale?provider=custom`}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              void copyValue(
                                `ep-${source.id}`,
                                `${origin || "https://origemads.com.br"}/api/webhooks/sale?provider=custom`
                              )
                            }
                            className="shrink-0 rounded-lg border border-[#514532]/60 px-2 py-1 text-xs text-[#E5E2E1]"
                          >
                            {copiedKey === `ep-${source.id}` ? "Copiado" : "Copiar"}
                          </button>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.12em] text-[#D5C4AB]/40">Header</p>
                        <div className="mt-1 flex items-center gap-2">
                          <code className="flex-1 text-xs text-[#EDE7DA]/85">X-Origem-Source-Token</code>
                          <button
                            type="button"
                            onClick={() => void copyValue(`hd-${source.id}`, "X-Origem-Source-Token")}
                            className="shrink-0 rounded-lg border border-[#514532]/60 px-2 py-1 text-xs text-[#E5E2E1]"
                          >
                            {copiedKey === `hd-${source.id}` ? "Copiado" : "Copiar"}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#D5C4AB]/40">{setupCopy.savedTokenUnavailable}</p>
                    </div>
                  ) : null}
                </div>
              );
            })}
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
        <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/50">{label}</p>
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
