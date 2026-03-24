import Reveal from "@/components/landing/Reveal";

const pillars = [
  {
    title: "Meta + Google + WhatsApp",
    body: "O centro da leitura não é clique isolado. É o caminho inteiro até a conversa e o pedido.",
  },
  {
    title: "Sem planilha como tela principal",
    body: "Você não entra para interpretar relatório cru. Entra para saber o que merece decisão agora.",
  },
  {
    title: "Rastreamento antes de opinião",
    body: "A promessa é simples: enxergar mais cedo onde existe desperdício, ajuste ou oportunidade real.",
  },
  {
    title: "Decisão antes de vaidade",
    body: "Menos painel bonito que exige leitura. Mais clareza operacional para quem precisa agir rápido.",
  },
];

export default function SocialProofSection() {
  return (
    <section className="relative z-10 px-6 py-12 lg:py-14">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="rounded-[28px] border border-white/10 bg-white/[0.03] px-6 py-6 sm:px-7">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {pillars.map((item, index) => (
                <article
                  key={item.title}
                  className="rounded-2xl border border-white/8 bg-[#0b1220]/70 p-5 shadow-[0_10px_30px_rgba(2,6,23,0.18)]"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-200/80">
                    0{index + 1}
                  </p>
                  <h3 className="mt-3 text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
