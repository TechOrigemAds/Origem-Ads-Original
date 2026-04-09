import Link from "next/link";
import type { ConnectedAdsProvider, PostConnectSummary } from "@/lib/connect/post-connect";

type Props = {
  summary: PostConnectSummary | null;
  connectedProviders: ConnectedAdsProvider[];
  destination:
    | "/preview"
    | "/dashboard/tracking-links/new"
    | "/dashboard/tracking-links"
    | "/connect-ads"
    | null;
};

function primaryCtaLabel(summary: PostConnectSummary | null): string {
  if (!summary) return "Abrir ajuda";

  switch (summary.nextAction) {
    case "wait_for_processing":
      return "Atualizar status";
    case "retry_sync":
      return "Tentar novamente";
    case "create_first_link":
      return "Criar meu primeiro link";
    case "review_bindings":
      return "Revisar vínculos";
    case "open_preview":
      return "Abrir leitura com mais contexto";
  }
}

function secondaryCta(summary: PostConnectSummary | null): {
  href: string;
  label: string;
} | null {
  if (!summary) {
    return { href: "/help", label: "Abrir ajuda" };
  }

  if (summary.nextAction === "review_bindings") {
    return { href: "/preview", label: "Abrir leitura mesmo assim" };
  }

  if (summary.nextAction === "open_preview") {
    return { href: "/dashboard/tracking-links", label: "Ver meus links" };
  }

  return { href: "/help", label: "Abrir ajuda" };
}

export default function ConnectAdsStatusCard({
  summary,
  connectedProviders,
  destination,
}: Props) {
  const secondary = secondaryCta(summary);

  return (
    <aside className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5">
      <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
        {summary ? "Estado atual" : "Quando fizer sentido"}
      </p>

      <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
        {summary?.headline ?? "Conecte uma fonte para enriquecer a leitura"}
      </h2>

      <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
        {summary?.summary ??
          "Você já pode seguir com a jornada principal pelos links. Quando quiser mais contexto por campanha e conta, conecte Meta ou Google e depois volte para a leitura."}
      </p>

      {connectedProviders.length > 0 ? (
        <div className="mt-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
            Fontes conectadas
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {connectedProviders.map((provider) => (
              <span
                key={provider}
                className="rounded-full border border-[#FFB800]/20 bg-[#FFB800]/10 px-3 py-1 text-xs font-semibold text-[#FFDCA1]"
              >
                {provider === "meta" ? "Meta" : "Google"}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {summary ? (
        <div className="mt-5 space-y-3 rounded-xl border border-[#514532]/60 bg-[#151515] p-4 text-sm text-[#EDE7DA]">
          <div className="flex items-center justify-between">
            <span>Contas</span>
            <strong>{summary.inventory.adAccountsFound}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Campanhas</span>
            <strong>{summary.inventory.campaignsFound}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Anúncios</span>
            <strong>{summary.inventory.adsFound}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Origens reconhecidas</span>
            <strong>{summary.binding.matchedOrigins}</strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Campanhas sem vínculo</span>
            <strong>{summary.binding.unmatchedCampaigns}</strong>
          </div>
        </div>
      ) : null}

      {summary?.warnings?.length ? (
        <div className="mt-4 space-y-2">
          {summary.warnings.map((warning) => (
            <p
              key={warning}
              className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"
            >
              {warning}
            </p>
          ))}
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3">
        <Link
          href={destination ?? "/help"}
          className="rounded-xl bg-[#FFB800] px-4 py-2 text-center text-sm font-semibold text-[#271900]"
        >
          {primaryCtaLabel(summary)}
        </Link>

        {secondary ? (
          <Link
            href={secondary.href}
            className="rounded-xl border border-[#514532]/70 px-4 py-2 text-center text-sm text-[#E5E2E1]"
          >
            {secondary.label}
          </Link>
        ) : null}
      </div>
    </aside>
  );
}