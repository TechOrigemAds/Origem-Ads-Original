"use client";

import type { ApiTrafficData } from "@/components/dev/types";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

type ApiTrafficRadarProps = {
  data: ApiTrafficData[];
};

export default function ApiTrafficRadar({ data }: ApiTrafficRadarProps) {
  const chartData = data.map((item) => ({
    endpoint: item.endpoint.replace("/api/", ""),
    rps: Number(item.rps.toFixed(2)),
  }));

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_30px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">API Traffic</h2>
      <div className="mt-4 h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData}>
            <PolarGrid stroke="#1e293b" />
            <PolarAngleAxis dataKey="endpoint" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <PolarRadiusAxis tick={{ fill: "#64748b", fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                background: "rgba(15, 23, 42, 0.95)",
                border: "1px solid rgba(56, 189, 248, 0.45)",
                borderRadius: "10px",
                color: "#e2e8f0",
              }}
              formatter={(value) => [`${value} rps`, "Throughput"]}
            />
            <Radar
              name="RPS"
              dataKey="rps"
              stroke="#22d3ee"
              fill="#0891b2"
              fillOpacity={0.45}
              strokeWidth={2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 grid gap-2 text-xs text-slate-300">
        {data.map((item) => (
          <div
            key={item.endpoint}
            className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2"
          >
            <span>{item.endpoint}</span>
            <span className="font-mono text-cyan-300">{item.rps.toFixed(2)} rps</span>
          </div>
        ))}
      </div>
    </section>
  );
}
