import { journeyCopy as enJourneyCopy } from "@/lib/copy/locales/en";
import { journeyCopy as esJourneyCopy } from "@/lib/copy/locales/es";
import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

export const journeyCopy = {
  setup: {
    eyebrow: "Passo 1 de 3",
    title: "Vamos preparar o primeiro sinal.",
    subtitle:
      "Voce nao precisa configurar tudo agora. Basta abrir o caminho para um diagnostico util e para a primeira decisao com mais seguranca.",
    points: [
      "Sem configuracao longa.",
      "No proximo passo, voce conecta suas campanhas.",
      "Depois disso, ja faz sentido ver o que pede acao.",
    ],
    primaryCtaLabel: "Conectar campanhas",
    secondaryCtaLabel: "Voltar para a landing",
  },
  connectAds: {
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "Uma conexao real ja basta para abrir um primeiro diagnostico util e mostrar o que merece atencao.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use se suas campanhas rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Em breve. Por enquanto, abra seu primeiro diagnostico conectando Meta.",
        connectedDescription:
          "Google ja aparece como fonte conectada nesta conta.",
        unavailableLabel: "Em breve",
        unavailableBody:
          "Ainda nao existe conexao real de Google Ads neste fluxo. Quando estiver pronta, ela aparece aqui.",
      },
    },
    readyEyebrow: "Conexao confirmada",
    readyTitle: "Ja da para seguir",
    readyBody:
      "Pelo menos uma fonte ja esta conectada de verdade. Agora ja faz sentido ver o primeiro sinal da conta.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme uma conexao real",
    pendingBody:
      "Sem uma conexao de verdade, a proxima decisao vira chute. Conecte Meta primeiro.",
    pendingSteps: [
      "Conecte Meta.",
      "Confirme a conta conectada.",
      "Depois siga para ver o primeiro sinal.",
    ],
    connectedProvidersLabel: "Fontes ja confirmadas",
    successMessage: "Conexao confirmada. Agora ja da para ver o primeiro sinal.",
    primaryCtaLabel: "Ver primeiro sinal",
    secondaryCtaLabel: "Preciso de ajuda",
    errors: {
      tenant_not_found:
        "Nao foi possivel identificar sua conta. Faca login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexao ainda nao esta pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Nao conseguimos guardar a conexao agora. Tente novamente em instantes.",
      invalid_state:
        "A conexao voltou sem confirmacao suficiente. Tente iniciar de novo.",
      oauth_denied:
        "A conexao foi cancelada antes de terminar.",
      token_exchange_failed:
        "Nao foi possivel concluir a conexao agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexao foi recebida, mas ainda nao ficou pronta para seguir.",
      meta_env_missing:
        "A conexao Meta ainda nao esta pronta neste ambiente.",
      google_unavailable:
        "A conexao de Google Ads ainda nao esta disponivel neste fluxo.",
      fallback: "Nao foi possivel concluir a conexao agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Seu primeiro sinal ja esta chegando.",
    subtitle:
      "Sem espera encenada. Se quiser, voce ja pode seguir para ver o que pede atencao agora.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais organizados",
      "Diagnostico pronto",
    ],
    readyTitle: "Ja da para abrir",
    readyBody:
      "Ja existe sinal suficiente para mostrar onde pode haver desperdicio ou oportunidade.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Os sinais iniciais podem levar um pouco mais para firmar. Mesmo assim, voce ja pode abrir e ver o que pede acao agora.",
    primaryCtaLabel: "Ver primeiro sinal",
    secondaryCtaLabel: "Voltar para conexoes",
  },
  publicCtaReference: siteCommercialConstitution.ctaRules.dominantPublicCta,
} as const;

export type JourneyCopy = typeof journeyCopy;

const journeyCopyByLocale: Record<SiteLocale, JourneyCopy> = {
  "pt-BR": journeyCopy,
  en: enJourneyCopy,
  es: esJourneyCopy,
};

export function getJourneyCopy(locale: SiteLocale | string | null | undefined): JourneyCopy {
  return journeyCopyByLocale[normalizeLocale(locale)];
}
