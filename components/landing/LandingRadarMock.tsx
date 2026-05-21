type RadarCard = {
  title: string;
  line1: string;
  line2: string;
  color: string;
};

const radarCards: RadarCard[] = [
  {
    title: "Anúncio Fraco",
    line1: "Não está convertendo em vendas.",
    line2: "Pause ou reduza o investimento.",
    color: "#FF5A6E",
  },
  {
    title: "Sinal de Atenção",
    line1: "Muitos cliques, poucas vendas.",
    line2: "Aguarde ou ajuste a comunicação.",
    color: "#C9972B",
  },
  {
    title: "Anúncio Forte",
    line1: "Trazendo vendas de forma consistente.",
    line2: "Mantenha e considere aumentar.",
    color: "#00D7FE",
  },
  {
    title: "Insight do Sistema",
    line1: "Chamadas para WhatsApp performaram melhor",
    line2: "no seu segmento nos últimos dias.",
    color: "#8B98A8",
  },
];

export default function LandingRadarMock() {
  return (
    <div
      className="relative overflow-hidden rounded-[24px] border px-5 py-4 sm:px-6 sm:py-5 lg:px-6 lg:py-5"
      style={{
        background:
          "linear-gradient(180deg, rgba(5,5,5,0.985) 0%, rgba(11,11,11,0.985) 100%)",
        borderColor: "rgba(255,255,255,0.07)",
        boxShadow:
          "0 18px 48px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 84% -12%, rgba(0,215,254,0.10) 0%, transparent 34%), radial-gradient(circle at 12% 115%, rgba(255,184,0,0.04) 0%, transparent 38%)",
        }}
      />

      <div className="relative">
        <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: "rgba(229,226,225,0.48)" }}
          >
            Exemplo de leitura do Radar
          </p>

          <span
            className="inline-flex w-fit items-center rounded-full px-3 py-1 text-[10px] font-semibold"
            style={{
              color: "rgba(229,226,225,0.62)",
              background: "rgba(255,255,255,0.03)",
            }}
          >
            O radar mostra onde proteger, corrigir e acelerar.
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {radarCards.map((card) => (
            <article
              key={card.title}
              className="relative overflow-hidden rounded-[16px] p-4 sm:p-5"
              style={{
                background:
                  "linear-gradient(180deg, rgba(13,13,13,0.76) 0%, rgba(8,8,8,0.76) 100%)",
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.02), 0 10px 24px rgba(0,0,0,0.24)`,
              }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${card.color} 50%, transparent 100%)`,
                }}
              />

              <p
                className="text-[11px] font-black uppercase tracking-[0.16em]"
                style={{ color: card.color }}
              >
                {card.title}
              </p>

              <p
                className="mt-2 text-[13px] font-medium leading-snug"
                style={{ color: "rgba(229,226,225,0.88)" }}
              >
                {card.line1}
              </p>

              <p
                className="mt-1 text-[12px] leading-snug"
                style={{ color: "rgba(229,226,225,0.52)" }}
              >
                {card.line2}
              </p>
            </article>
          ))}
        </div>

        <p
          className="mt-5 text-center text-sm"
          style={{ color: "rgba(229,226,225,0.70)" }}
        >
          Exemplo ilustrativo. Seus anúncios reais aparecem após criar sua conta.
        </p>
      </div>
    </div>
  );
}
