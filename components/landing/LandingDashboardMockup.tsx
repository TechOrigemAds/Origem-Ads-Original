const rows = [
  {
    id: "criativo-3",
    icon: "UP",
    iconClass: "bg-emerald-400/15 text-emerald-300",
    name: "Criativo 3",
    roi: "3.2x",
    roiClass: "text-emerald-300",
    sales: "12 vendas",
    decision: "Escalar",
    decisionClass: "bg-emerald-400/15 text-emerald-300",
  },
  {
    id: "anuncio-a",
    icon: "AT",
    iconClass: "bg-amber-400/15 text-amber-300",
    name: "Anuncio A",
    roi: "1.6x",
    roiClass: "text-amber-300",
    sales: "7 vendas",
    decision: "Ajustar",
    decisionClass: "bg-amber-400/15 text-amber-300",
  },
  {
    id: "banner-2",
    icon: "DN",
    iconClass: "bg-red-400/15 text-red-300",
    name: "Banner 2",
    roi: "0.7x",
    roiClass: "text-red-300",
    sales: "4 vendas",
    decision: "Pausar",
    decisionClass: "bg-red-400/15 text-red-300",
  },
];

export default function LandingDashboardMockup() {
  return (
    <div className="w-full max-w-[900px] overflow-hidden rounded-[20px] border border-white/10 bg-[#0a1228]/90 shadow-[0_0_0_1px_rgba(59,130,246,0.12),0_40px_80px_rgba(0,0,0,0.6),0_0_120px_rgba(59,130,246,0.1)]">
      <div className="flex items-center gap-3 border-b border-white/10 bg-white/5 px-5 py-3.5">
        <div className="flex gap-2">
          <span className="h-3 w-3 rounded-full bg-red-400" />
          <span className="h-3 w-3 rounded-full bg-amber-400" />
          <span className="h-3 w-3 rounded-full bg-emerald-400" />
        </div>
        <div className="flex-1 rounded-md border border-white/10 bg-white/5 px-3 py-1 text-center text-xs text-slate-400">
          app.origemads.com/dashboard
        </div>
      </div>

      <div className="p-6">
        <div className="mb-5">
          <p className="font-[var(--font-landing-display)] text-2xl font-bold text-white">Dashboard de ROI</p>
          <p className="text-xs text-slate-400">Ultimos 7 dias - Atualizado agora</p>
        </div>

        <div className="mb-5 flex flex-wrap items-baseline gap-3">
          <p className="font-[var(--font-landing-display)] text-4xl font-extrabold tracking-tight text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
            R$ 18.420
          </p>
          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
            +85% ROI
          </span>
        </div>

        <div className="mb-5 h-20 overflow-hidden rounded-xl border border-blue-500/10 bg-gradient-to-r from-blue-500/10 to-emerald-500/10">
          <svg viewBox="0 0 900 80" preserveAspectRatio="none" className="h-full w-full">
            <defs>
              <linearGradient id="landingChartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0,65 C50,60 100,55 150,50 C200,45 250,48 300,42 C350,36 400,30 450,28 C500,26 550,20 600,15 C650,10 700,8 750,5 C800,2 850,4 900,3"
              stroke="#3b82f6"
              strokeWidth="2.5"
              fill="none"
            />
            <path
              d="M0,65 C50,60 100,55 150,50 C200,45 250,48 300,42 C350,36 400,30 450,28 C500,26 550,20 600,15 C650,10 700,8 750,5 C800,2 850,4 900,3 L900,80 L0,80 Z"
              fill="url(#landingChartGrad)"
            />
          </svg>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <div className="hidden grid-cols-[2fr_1fr_1fr_1fr] border-b border-white/10 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 md:grid">
            <span>Anuncio</span>
            <span>ROI</span>
            <span>Vendas</span>
            <span>Decisao</span>
          </div>

          {rows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-2 gap-x-3 gap-y-2 border-b border-white/10 px-4 py-3 text-sm last:border-b-0 hover:bg-white/[0.03] md:grid-cols-[2fr_1fr_1fr_1fr] md:items-center md:px-5"
            >
              <div className="col-span-2 flex items-center gap-2 font-medium text-slate-100 md:col-span-1">
                <span className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-bold ${row.iconClass}`}>
                  {row.icon}
                </span>
                {row.name}
              </div>
              <div className={`font-semibold ${row.roiClass}`}>{row.roi}</div>
              <div className="text-slate-300">{row.sales}</div>
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.05em] ${row.decisionClass}`}
                >
                  {row.decision}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
