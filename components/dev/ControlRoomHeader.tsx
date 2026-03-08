type ControlRoomHeaderProps = {
  adminEmail: string;
  generatedAt: string;
};

export default function ControlRoomHeader({ adminEmail, generatedAt }: ControlRoomHeaderProps) {
  return (
    <header className="rounded-xl border border-cyan-400/30 bg-card/85 p-6 shadow-[0_0_35px_rgba(34,211,238,0.18)] backdrop-blur">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">Mission Control</p>
          <h1 className="mt-2 text-2xl font-semibold text-white md:text-3xl">
            Origem Ads Network Operations Center
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Founder access only. Observability layer: tracking, pipeline, decisions, and alerts.
          </p>
        </div>

        <div className="space-y-2 text-right">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
            Secure Link Active
          </div>
          <p className="text-xs text-slate-400">admin: {adminEmail}</p>
          <p className="text-xs text-slate-400">snapshot: {new Date(generatedAt).toLocaleString()}</p>
        </div>
      </div>
    </header>
  );
}
