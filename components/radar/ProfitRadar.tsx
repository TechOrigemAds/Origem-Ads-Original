import { ProjectionItem, RadarItem } from "@/components/radar/types";

type ProfitRadarProps = {
  radar: RadarItem[];
  projection?: ProjectionItem[];
};

type Tone = "green" | "amber" | "red";

function toNumber(value: number | null | undefined): number {
  return Number.isFinite(Number(value ?? 0)) ? Number(value ?? 0) : 0;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatRatio(value: number): string {
  return `${value.toFixed(2)}x`;
}

function toneFromDecision(decision: string, roi: number): Tone {
  const normalized = decision.toUpperCase();
  if (normalized === "SCALE" || roi >= 3) return "green";
  if (normalized === "ADJUST" || normalized === "MAINTAIN" || roi >= 1.8) return "amber";
  return "red";
}

function toneClasses(tone: Tone): string {
  if (tone === "green") {
    return "border-emerald-400/20 bg-emerald-500/[0.07]";
  }
  if (tone === "amber") {
    return "border-amber-300/20 bg-amber-400/[0.07]";
  }
  return "border-rose-400/20 bg-rose-500/[0.07]";
}

function dotClasses(tone: Tone): string {
  if (tone === "green") return "bg-emerald-400";
  if (tone === "amber") return "bg-amber-300";
  return "bg-rose-400";
}

function labelClasses(tone: Tone): string {
  if (tone === "green") return "text-emerald-300";
  if (tone === "amber") return "text-amber-300";
  return "text-rose-300";
}

function actionLabel(tone: Tone): string {
  if (tone === "green") return "escalar agora";
  if (tone === "amber") return "ajustar agora";
  return "pausar agora";
}

function descriptionLabel(tone: Tone): string {
  if (tone === "green") return "sinal forte de lucro";
  if (tone === "amber") return "precisa correção antes de subir";
  return "perda ou vazamento ativo";
}

export default function ProfitRadar({ radar, projection = [] }: ProfitRadarProps) {
  if (radar.length === 0) {
    return (
      <section className="rounded-[14px] border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm text-slate-300">Nenhuma conta encontrada no radar.</p>
      </section>
    );
  }

  const projectionByAccount = new Map<string, ProjectionItem>();
  for (const item of projection) {
    const key = String(item.ad_account_id ?? "");
    if (key) projectionByAccount.set(key, item);
  }

  const sorted = [...radar].sort((left, right) => {
    const leftRoi = toNumber(left.roi_30d);
    const rightRoi = toNumber(right.roi_30d);
    const leftDecision = String(left.decision ?? "");
    const rightDecision = String(right.decision ?? "");
    const leftScore = toneFromDecision(leftDecision, leftRoi) === "green" ? 2 : toneFromDecision(leftDecision, leftRoi) === "amber" ? 1 : 0;
    const rightScore = toneFromDecision(rightDecision, rightRoi) === "green" ? 2 : toneFromDecision(rightDecision, rightRoi) === "amber" ? 1 : 0;

    if (rightScore !== leftScore) return rightScore - leftScore;
    return toNumber(right.profit_30d) - toNumber(left.profit_30d);
  });

  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-white">Semáforo de decisão</h2>
          <p className="mt-1 text-sm text-slate-400">O que pausar, ajustar ou escalar agora.</p>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-3">
        {sorted.slice(0, 6).map((row, index) => {
          const roi = toNumber(row.roi_30d);
          const tone = toneFromDecision(String(row.decision ?? ""), roi);
          const accountId = String(row.ad_account_id ?? "");
          const projectionRow = projectionByAccount.get(accountId);

          return (
            <article
              key={`${accountId}-${index}`}
              className={`rounded-[10px] border p-4 transition-transform hover:-translate-y-0.5 ${toneClasses(
                tone
              )}`}
            >
              <div className="mb-3 flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${dotClasses(tone)}`} />
                <span className={`text-[11px] font-bold uppercase tracking-[0.12em] ${labelClasses(tone)}`}>
                  {actionLabel(tone)}
                </span>
              </div>

              <p className="text-[15px] font-bold text-white">
                {row.account_name ?? `Conta ${accountId.slice(0, 8)}`}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">{descriptionLabel(tone)}</p>

              <div className="mt-4 space-y-2 text-xs text-slate-300">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">ROI</span>
                  <span className="font-semibold text-white">{formatRatio(roi)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Lucro</span>
                  <span className="font-semibold text-white">{formatMoney(toNumber(row.profit_30d))}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Conversões</span>
                  <span className="font-semibold text-white">{toNumber(row.conversions_30d).toFixed(0)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Projeção</span>
                  <span className="font-semibold text-white">
                    {formatMoney(toNumber(projectionRow?.projected_profit_30d))}
                  </span>
                </div>
              </div>

              <div
                className={`mt-4 rounded-[8px] px-3 py-2 text-center text-xs font-bold uppercase tracking-[0.08em] ${
                  tone === "green"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : tone === "amber"
                      ? "bg-amber-400/12 text-amber-300"
                      : "bg-rose-500/12 text-rose-300"
                }`}
              >
                {actionLabel(tone)}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
