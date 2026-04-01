export default function HeroAppleMobile() {
  return (
    <section className="px-6 pb-16 pt-12 overflow-hidden">
      <div className="mx-auto max-w-md text-center">
        <h1 className="mb-4 text-3xl font-extrabold leading-tight tracking-tight text-zinc-100 sm:text-4xl" style={{ fontFamily: 'var(--font-landing-display, "Manrope", sans-serif)' }}>
          Veja quais anúncios trazem <span style={{ color: 'var(--oa-amber)' }}>clientes</span> — e quais estão{' '}
          <span style={{ color: 'var(--oa-red)' }}>queimando dinheiro.</span>
        </h1>

        <p className="mb-8 px-4 text-base text-zinc-400">
          Pare de adivinhar. O Origem Ads identifica em tempo real a origem exata do seu lucro.
        </p>

        <div className="flex flex-col gap-4">
          <button className="landing-cta w-full rounded-xl py-4 text-sm font-black uppercase tracking-wider">
            Ver minha primeira leitura
          </button>
        </div>
      </div>

      <div className="relative mx-auto mt-12 max-w-sm">
        <div className="landing-hero-glow absolute -inset-4 rounded-full" />

        <div className="landing-hero-card relative overflow-hidden rounded-2xl p-4">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.22em] text-zinc-400">
                Scanner ativo
              </span>
            </div>
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-r-lg border-l-4 border-red-500 bg-zinc-950 p-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-zinc-500">Meta Ads - Campanha 01</p>
                <p className="text-sm font-semibold text-red-500">ROI: 0.2x - QUEIMANDO</p>
              </div>
              <span className="rounded bg-red-500/10 px-2 py-1 text-[10px] font-black uppercase text-red-500">
                Pausar
              </span>
            </div>

            <div className="flex items-center justify-between rounded-r-lg border-l-4 border-amber-500 bg-zinc-950 p-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-zinc-500">Google Ads - Search</p>
                <p className="text-sm font-semibold text-amber-500">ROI: 1.8x - ESTÁVEL</p>
              </div>
              <span className="rounded bg-amber-500/10 px-2 py-1 text-[10px] font-black uppercase text-amber-500">
                Ajustar
              </span>
            </div>

            <div className="flex items-center justify-between rounded-r-lg border-l-4 border-green-500 bg-zinc-950 p-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-zinc-500">Tiktok - Creative B</p>
                <p className="text-sm font-semibold text-green-500">ROI: 6.4x - ESCALÁVEL</p>
              </div>
              <span className="rounded bg-green-500/10 px-2 py-1 text-[10px] font-black uppercase text-green-500">
                Escalar
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
