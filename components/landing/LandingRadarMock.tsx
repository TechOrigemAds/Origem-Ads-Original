type RadarCard = {
  action: "PAUSAR" | "AJUSTAR" | "ESCALAR";
  diagnosis: string;
  proof: string;
  color: string;
};

const radarCards: RadarCard[] = [
  {
    action: "PAUSAR",
    diagnosis: "Gasto alto, retorno fraco",
    proof: "R$ 890 sem retorno",
    color: "#FF5A6E",
  },
  {
    action: "AJUSTAR",
    diagnosis: "Muito clique, pouca conversa",
    proof: "458 cliques x poucos leads",
    color: "#C9972B",
  },
  {
    action: "ESCALAR",
    diagnosis: "Conversa qualificada subindo",
    proof: "R$ 12,40 por venda",
    color: "#00D7FE",
  },
];

export default function LandingRadarMock() {
  return (
    <div
      className="relative overflow-hidden rounded-[30px] border px-5 py-5 sm:px-6 sm:py-6 lg:px-7 lg:py-7"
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
        <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p
              className="text-[10px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: "#927236" }}
            >
              Radar de lucro
            </p>
            <p
              className="mt-1 text-xs"
              style={{ color: "rgba(229,226,225,0.72)" }}
            >
              Últimos 7 dias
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
            Atualizado agora
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {radarCards.map((card) => (
            <article
              key={card.action}
              className="relative overflow-hidden rounded-[22px] border p-5 sm:p-6"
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
                {card.action}
              </p>

              <p
                className="mt-3 text-[15px] font-medium leading-snug sm:text-base"
                style={{ color: "rgba(229,226,225,0.92)" }}
              >
                {card.diagnosis}
              </p>

              <p
                className="mt-5 text-lg font-bold sm:text-[1.25rem]"
                style={{ color: card.color }}
              >
                {card.proof}
              </p>
            </article>
          ))}
        </div>

        <p
          className="mt-5 text-center text-sm"
          style={{ color: "rgba(229,226,225,0.72)" }}
        >
          O radar mostra onde proteger, corrigir e acelerar.
        </p>
      </div>
    </div>
  );
}