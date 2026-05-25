"use client";

import Link from "next/link";

type UpgradeCardProps = {
  title?: string;
  description?: string;
  currentPlanLabel?: string;
  targetPlanLabel?: string;
  currentUsage?: number;
  currentLimit?: number;
  ctaHref?: string;
  ctaLabel?: string;
};

export default function UpgradeCard({
  title = "Você atingiu o limite do seu plano",
  description = "Faça upgrade para acompanhar mais links rastreáveis ativos e destravar recursos avançados.",
  currentPlanLabel = "Proteção",
  targetPlanLabel = "Lucro",
  currentUsage,
  currentLimit,
  ctaHref = "/paywall?entry=upgrade_card",
  ctaLabel = "Fazer upgrade",
}: UpgradeCardProps) {
  const showUsage =
    typeof currentUsage === "number" && typeof currentLimit === "number";

  return (
    <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-5 shadow-[0_16px_48px_rgba(8,145,178,0.16)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
            Upgrade recomendado
          </p>

          <h3 className="mt-2 text-xl font-semibold text-white">
            {title}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-300">
            {description}
          </p>

          {showUsage ? (
            <div className="mt-4 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200">
              {currentPlanLabel}: {currentUsage}/{currentLimit} links ativos
            </div>
          ) : null}
        </div>

        <div className="min-w-[220px] rounded-2xl border border-white/10 bg-slate-950/50 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
            Desbloqueie com {targetPlanLabel}
          </p>

          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            <li>• Mais links rastreáveis ativos</li>
            <li>• Detector de Vazamento</li>
            <li>• Receita Esperada</li>
            <li>• Alertas no WhatsApp</li>
          </ul>

          <div className="mt-4">
            <Link
              href={ctaHref}
              className="inline-flex w-full items-center justify-center rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
            >
              {ctaLabel}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
