type RadarCard = {
  title: string;
  text: string;
  color: string;
};

const radarCards: RadarCard[] = [
  {
    title: "Anúncio Fraco",
    text: "Este anúncio não está convertendo em vendas. Reduza o investimento ou pause para evitar desperdício.",
    color: "#FF5A6E",
  },
  {
    title: "Sinal de Atenção",
    text: "Muitos cliques, poucas vendas. Aguarde mais alguns sinais antes de decidir ou ajuste a comunicação.",
    color: "#C9972B",
  },
  {
    title: "Anúncio Forte",
    text: "Este anúncio está trazendo conversas e vendas de forma consistente. Mantenha e considere aumentar o investimento.",
    color: "#00D7FE",
  },
  {
    title: "Insight do Sistema",
    text: "Nos últimos dias, anúncios com chamadas diretas para WhatsApp performaram melhor no seu segmento.",
    color: "#927236",
  },
];

export default function LandingRadarMock() {
  return (
    <div
      className="relative overflow-hidden rounded-[30px] border px-5 py-4 sm:px-6 sm:py-5 lg:px-6 lg:py-5"
      style={{
        background:
          "linear-gradient(180deg, rgba(5,5,5,0.985) 0%, rgba(11,11,11,0.985) 100%)",
        borderColor: "rgba(146,114,54,0.42)",
        boxShadow:
          "0 30px 80px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.04), 0 0 0 1px rgba(146,114,54,0.14)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 84% -12%, rgba(0,215,254,0.12) 0%, transparent 34%), radial-gradient(circle at 12% 115%, rgba(255,184,0,0.10) 0%, transparent 38%)",
        }}
      />

      <div className="relative">
        <div className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p
              className="text-[10px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: "#927236" }}
            >
              Exemplo de leitura do Radar
            </p>
          </div>

          <span
            className="inline-flex w-fit items-center rounded-full border px-3 py-1 text-[10px] font-semibold"
            style={{
              color: "#FFB800",
              borderColor: "rgba(146,114,54,0.50)",
              background: "rgba(146,114,54,0.14)",
            }}
          >
             O radar mostra onde proteger, corrigir e acelerar.
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {radarCards.map((card) => (
            <article
              key={card.title}
              className="relative overflow-hidden rounded-[22px] border p-4 sm:p-5"
              style={{
                borderColor: `${card.color}44`,
                background:
                  "linear-gradient(180deg, rgba(13,13,13,0.98) 0%, rgba(8,8,8,0.98) 100%)",
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.03), 0 18px 38px ${card.color}12`,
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
                className="mt-3 text-[14px] leading-relaxed"
                style={{ color: "rgba(229,226,225,0.80)" }}
              >
                {card.text}
              </p>
            </article>
          ))}
        </div>

        <p
          className="mt-4 text-center text-[11px]"
          style={{ color: "rgba(229,226,225,0.38)" }}
        >
          Exemplo ilustrativo. Seus anúncios reais aparecem após criar sua conta.
        </p>
      </div>
    </div>
  );
}
