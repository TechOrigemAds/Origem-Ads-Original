"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type Decision = {
  ad_id: string;
  ad_name: string | null;
  roas_7d: number;
  roas_30d: number;
  total_sales: number;
  approval_rate: number;
  net_revenue: number;
  fatigue_score: number;
  decision: string;
  confidence: string;
};

export default function Dashboard() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [ads, setAds] = useState<Decision[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadAds() {
    const { data, error } = await supabase
      .from("dashboard_cache")
      .select(
        "ad_id, ad_name, roas_7d, roas_30d, total_sales, approval_rate, net_revenue, fatigue_score, decision, confidence"
      )
      .order("roas_30d", { ascending: false });

    if (!error && data) {
      setAds(data as Decision[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAds();
  }, []);

  const scaleAds = ads.filter(a => a.decision?.toUpperCase() === "SCALE").length;
  const reduceAds = ads.filter(a => a.decision?.toUpperCase() === "REDUCE").length;
  const maintainAds = ads.filter(a => a.decision?.toUpperCase() === "MAINTAIN").length;

  const avgRoas =
    ads.reduce((sum, ad) => sum + (ad.roas_30d || 0), 0) /
    (ads.length || 1);

  if (loading) {
    return (
      <div className="p-10 text-white">Loading dashboard...</div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-white p-8">

      {/* Header */}
      <h1 className="text-3xl font-bold mb-8">
        Origem Ads Dashboard
      </h1>

      {/* Cards */}
      <div className="grid grid-cols-4 gap-6 mb-10">

        <Card title="ROAS médio" value={avgRoas.toFixed(2) + "x"} />

        <Card title="Escalar" value={scaleAds} color="green" />

        <Card title="Manter" value={maintainAds} color="yellow" />

        <Card title="Reduzir" value={reduceAds} color="red" />

      </div>

      <div className="mb-10">
        <Link
          href="/dashboard/calibration"
          className="block w-full sm:max-w-md group bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 p-6 rounded-xl shadow-lg transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 md:hover:scale-[1.02]"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">Lift Causal</h3>
              <p className="text-emerald-100 text-sm">Meta Ads Calibration</p>
            </div>
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center group-hover:rotate-12 transition-transform">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
          </div>
        </Link>
      </div>

      {/* Table */}
      <div className="bg-slate-800/60 backdrop-blur rounded-xl p-6">

        <h2 className="text-xl font-semibold mb-4">
          Ads Performance
        </h2>

        <table className="w-full text-left">

          <thead className="text-slate-400 border-b border-slate-700">

            <tr>
              <th className="py-3">Ad ID</th>
              <th>Nome</th>
              <th>ROAS</th>
              <th>Sales</th>
              <th>Fatigue</th>
              <th>Decision</th>
            </tr>

          </thead>

          <tbody>

            {ads.map(ad => (
              <tr
                key={ad.ad_id}
                className="border-b border-slate-700"
              >

                <td className="py-3">{ad.ad_id.slice(0, 8)}</td>

                <td>{ad.ad_name ?? "Anúncio"}</td>

                <td>{ad.roas_30d?.toFixed(2)}x</td>

                <td>{ad.total_sales}</td>

                <td>{ad.fatigue_score?.toFixed(2)}</td>

                <td>
                  <DecisionBadge decision={ad.decision} />
                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>
    </div>
  );
}

function Sparkles({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 3L13.8 8.2L19 10L13.8 11.8L12 17L10.2 11.8L5 10L10.2 8.2L12 3Z"
        fill="currentColor"
      />
      <path
        d="M18 15L18.9 17.1L21 18L18.9 18.9L18 21L17.1 18.9L15 18L17.1 17.1L18 15Z"
        fill="currentColor"
      />
      <path
        d="M6 14L6.6 15.4L8 16L6.6 16.6L6 18L5.4 16.6L4 16L5.4 15.4L6 14Z"
        fill="currentColor"
      />
    </svg>
  );
}

function Card({
  title,
  value,
  color
}: {
  title: string;
  value: string | number;
  color?: "green" | "red" | "yellow";
}) {

  const colorMap: Record<"green" | "red" | "yellow", string> = {
    green: "text-green-400",
    red: "text-red-400",
    yellow: "text-yellow-400"
  };

  const colorClass = color ? colorMap[color] : "";

  return (
    <div className="bg-slate-800/60 backdrop-blur rounded-xl p-6">

      <p className="text-slate-400 text-sm mb-2">
        {title}
      </p>

      <p className={`text-3xl font-bold ${colorClass}`}>
        {value}
      </p>

    </div>
  );
}

function DecisionBadge({ decision }: { decision: string }) {

  const styles: Record<string, string> = {
    SCALE: "bg-green-500/20 text-green-400",
    MAINTAIN: "bg-yellow-500/20 text-yellow-400",
    REDUCE: "bg-red-500/20 text-red-400"
  };

  const normalizedDecision = decision?.toUpperCase?.() ?? "REDUCE";

  return (
    <span
      className={`px-3 py-1 rounded-full text-sm ${styles[normalizedDecision] ?? styles.REDUCE}`}
    >
      {normalizedDecision}
    </span>
  );
}
