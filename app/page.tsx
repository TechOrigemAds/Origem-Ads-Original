"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";

type AdDecision = {
  ad_id: string;
  name: string;
  roas: number | string | null;
  decision: string;
  confidence: string;
};

type DashboardCacheRow = {
  ad_id: string;
  ad_name: string | null;
  roas_30d: number | null;
  decision: string | null;
  confidence: string | null;
};

export default function Home() {
  const [ads, setAds] = useState<AdDecision[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSpend, setNewSpend] = useState("");
  const [saleValues, setSaleValues] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  async function loadAds() {
    const { data, error } = await supabase
      .from("dashboard_cache")
      .select("ad_id, ad_name, roas_30d, decision, confidence")
      .order("updated_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    const mapped = ((data ?? []) as DashboardCacheRow[]).map((row) => ({
      ad_id: row.ad_id,
      name: row.ad_name ?? "Anúncio",
      roas: Number(row.roas_30d ?? 0),
      decision:
        (row.decision ?? "REDUCE").toLowerCase() === "scale"
          ? "Scale"
          : (row.decision ?? "REDUCE").toLowerCase() === "maintain"
          ? "Maintain"
          : "Reduce",
      confidence: (row.confidence ?? "low").toLowerCase(),
    }));

    setAds(mapped);
  }

  useEffect(() => {
    async function init() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.push("/login");
          return;
        }

        setUserEmail(session.user.email ?? null);

        const { error: ensureError } = await supabase.rpc("ensure_user_tenant");
        if (ensureError) throw ensureError;

        const { data: tenant } = await supabase.rpc("get_user_tenant");
        setTenantId(tenant ?? null);

        await loadAds();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Falha ao carregar dashboard.";
        setErrorMsg(message);
      } finally {
        setLoading(false);
      }
    }

    init();
  }, [router]);

  async function handleCreateAd() {
    if (busy) return;
    setErrorMsg(null);

    const name = newName.trim();
    const spend = Number(newSpend);

    if (!name) {
      setErrorMsg("Informe o nome da campanha.");
      return;
    }

    if (!Number.isFinite(spend) || spend <= 0) {
      setErrorMsg("Informe um gasto válido maior que zero.");
      return;
    }

    try {
      setBusy(true);

      const { error: ensureError } = await supabase.rpc("ensure_user_tenant");
      if (ensureError) throw ensureError;

      const { data: tenantId, error: tenantError } = await supabase.rpc("get_user_tenant");
      if (tenantError) throw tenantError;
      if (!tenantId) throw new Error("Tenant não encontrado para o usuário.");

      const { error: insertError } = await supabase.from("ads").insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        name,
        ad_spend: spend,
      });

      if (insertError) throw insertError;

      setShowModal(false);
      setNewName("");
      setNewSpend("");
      await loadAds();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Falha ao criar campanha.";
      setErrorMsg(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSale(adId: string) {
    if (busy) return;
    setErrorMsg(null);

    const value = Number(saleValues[adId]);
    if (!Number.isFinite(value) || value <= 0) {
      setErrorMsg("Informe um valor de venda válido maior que zero.");
      return;
    }

    const adExists = ads.some((ad) => ad.ad_id === adId);
    if (!adExists) {
      setErrorMsg("Campanha inválida.");
      return;
    }

    if (!tenantId) {
      setErrorMsg("Tenant não identificado para registrar venda.");
      return;
    }

    try {
      setBusy(true);

      const { error: insertError } = await supabase.from("sales").insert({
        tenant_id: tenantId,
        ad_id: adId,
        value,
        refund_amount: 0,
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        revenue: value,
        created_at: new Date().toISOString(),
      });

      if (insertError) throw insertError;

      setSaleValues((previous) => ({ ...previous, [adId]: "" }));
      await loadAds();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Falha ao adicionar venda.";
      setErrorMsg(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* HEADER */}
      <header className="bg-white border-b px-8 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Origem Ads
        </h1>

        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">
            {userEmail}
          </span>

          <button
            onClick={handleLogout}
            className="text-sm bg-black text-white px-4 py-2 rounded-lg hover:opacity-80 transition"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-8 py-12">
        <div className="flex justify-between mb-6 items-center">
          <h2 className="text-xl font-semibold">Campanhas</h2>
          <button
            onClick={() => setShowModal(true)}
            className="bg-black text-white px-4 py-2 rounded-lg hover:opacity-90"
          >
            Nova Campanha
          </button>
        </div>

        {errorMsg ? (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        ) : null}

        {ads.length === 0 ? (
          <div className="text-center text-gray-500">
            Nenhum anúncio encontrado.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {ads.map((ad) => {
              const trackingLink = `${window.location.origin}/api/track/${ad.ad_id}`;

              return (
                <div
                  key={ad.ad_id}
                  className="bg-white p-8 rounded-2xl shadow-sm border"
                >
                  <h2 className="text-lg font-medium text-gray-800">
                    {ad.name}
                  </h2>

                  <div className="mt-4 flex items-center gap-2 bg-gray-100 p-2 rounded-lg">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(trackingLink);
                        setCopiedId(ad.ad_id);
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="bg-black text-white text-xs px-3 py-1 rounded hover:opacity-80"
                    >
                      {copiedId === ad.ad_id ? "Copiado!" : "Copiar"}
                    </button>

                    <span title={trackingLink} className="text-xs text-gray-600 truncate">
                      {trackingLink}
                    </span>
                  </div>

                  <div className="mt-6">
                    <p className="text-sm text-gray-500">
                      ROAS
                    </p>
                    <p className="text-4xl font-semibold mt-1">
                      {Number(ad.roas).toFixed(2)}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium ${
                        ad.decision === "Scale"
                          ? "bg-green-100 text-green-700"
                          : ad.decision === "Maintain"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {ad.decision}
                    </span>

                    <span className="text-sm text-gray-500">
                      Confiança: {ad.confidence}
                    </span>
                  </div>

                  <div className="mt-5 flex gap-2">
                    <input
                      type="number"
                      placeholder="Valor da venda"
                      value={saleValues[ad.ad_id] || ""}
                      onChange={(event) =>
                        setSaleValues((previous) => ({
                          ...previous,
                          [ad.ad_id]: event.target.value,
                        }))
                      }
                      className="border p-2 rounded w-full"
                    />
                    <button
                      onClick={() => handleAddSale(ad.ad_id)}
                      className="bg-green-600 text-white px-3 rounded disabled:opacity-60"
                      disabled={busy}
                    >
                      +
                    </button>
                  </div>
                </div>

              );
            })}
          </div>
        )}
      </main>

      {showModal ? (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center px-4">
          <div className="bg-white p-8 rounded-xl w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Nova Campanha</h2>

            <input
              type="text"
              placeholder="Nome"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              className="border p-2 rounded w-full mb-3"
            />

            <input
              type="number"
              placeholder="Gasto"
              value={newSpend}
              onChange={(event) => setNewSpend(event.target.value)}
              className="border p-2 rounded w-full mb-4"
            />

            <div className="flex justify-end gap-3">
              <button onClick={() => setShowModal(false)}>Cancelar</button>
              <button
                onClick={handleCreateAd}
                className="bg-black text-white px-4 py-2 rounded disabled:opacity-60"
                disabled={busy}
              >
                Criar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}