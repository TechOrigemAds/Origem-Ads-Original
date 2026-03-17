import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

export const journeyCopy = {
  setup: {
    eyebrow: "Passo 1 de 3",
    title: "Vamos preparar o primeiro sinal.",
    subtitle:
      "Você não precisa configurar tudo agora. Basta abrir o caminho para um diagnóstico útil e para a primeira decisão com mais segurança.",
    points: [
      "Sem configuração longa.",
      "No próximo passo, você conecta suas campanhas.",
      "Depois disso, já faz sentido ver o que pede ação.",
    ],
    primaryCtaLabel: "Conectar campanhas",
    secondaryCtaLabel: "Voltar para a landing",
  },
  connectAds: {
    eyebrow: "Passo 2 de 3",
    title: "Conecte suas campanhas",
    subtitle:
      "Uma conexão real já basta para abrir um primeiro diagnóstico útil e mostrar o que merece atenção.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Use se suas campanhas rodam no Instagram, Facebook ou WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Em breve. Por enquanto, abra seu primeiro diagnóstico conectando Meta.",
        connectedDescription:
          "Google já aparece como fonte conectada nesta conta.",
        unavailableLabel: "Em breve",
        unavailableBody:
          "Ainda não existe conexão real de Google Ads neste fluxo. Quando estiver pronta, ela aparece aqui.",
      },
    },
    readyEyebrow: "Conexão confirmada",
    readyTitle: "Já dá para seguir",
    readyBody:
      "Pelo menos uma fonte já está conectada de verdade. Agora já faz sentido ver o primeiro sinal da conta.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirme uma conexão real",
    pendingBody:
      "Sem uma conexão de verdade, a próxima decisão vira chute. Conecte Meta primeiro.",
    pendingSteps: [
      "Conecte Meta.",
      "Confirme a conta conectada.",
      "Depois siga para ver o primeiro sinal.",
    ],
    connectedProvidersLabel: "Fontes já confirmadas",
    successMessage: "Conexão confirmada. Agora já dá para ver o primeiro sinal.",
    primaryCtaLabel: "Ver primeiro sinal",
    secondaryCtaLabel: "Preciso de ajuda",
    errors: {
      tenant_not_found:
        "Não foi possível identificar sua conta. Faça login de novo e tente mais uma vez.",
      ad_accounts_missing:
        "A conexão ainda não está pronta deste lado. Tente novamente em instantes.",
      save_failed:
        "Não conseguimos guardar a conexão agora. Tente novamente em instantes.",
      invalid_state:
        "A conexão voltou sem confirmação suficiente. Tente iniciar de novo.",
      oauth_denied:
        "A conexão foi cancelada antes de terminar.",
      token_exchange_failed:
        "Não foi possível concluir a conexão agora. Tente novamente em instantes.",
      token_validation_failed:
        "A conexão foi recebida, mas ainda não ficou pronta para seguir.",
      meta_env_missing:
        "A conexão Meta ainda não está pronta neste ambiente.",
      google_unavailable:
        "A conexão de Google Ads ainda não está disponível neste fluxo.",
      fallback: "Não foi possível concluir a conexão agora. Tente novamente.",
    },
  },
  analyzing: {
    eyebrow: "Passo 3 de 3",
    title: "Seu primeiro sinal já está chegando.",
    subtitle:
      "Sem espera encenada. Se quiser, você já pode seguir para ver o que pede atenção agora.",
    steps: [
      "Campanhas recebidas",
      "Primeiros sinais organizados",
      "Diagnóstico pronto",
    ],
    readyTitle: "Já dá para abrir",
    readyBody:
      "Já existe sinal suficiente para mostrar onde pode haver desperdício ou oportunidade.",
    waitingTitle: "Ainda estamos recebendo os primeiros sinais",
    waitingBody:
      "Os sinais iniciais podem levar um pouco mais para firmar. Mesmo assim, você já pode abrir e ver o que pede ação agora.",
    primaryCtaLabel: "Ver primeiro sinal",
    secondaryCtaLabel: "Voltar para conexões",
  },
  publicCtaReference: siteCommercialConstitution.ctaRules.dominantPublicCta,
} as const;

const enJourneyCopy = {
  setup: {
    eyebrow: "Step 1 of 3",
    title: "Let's prepare the first signal.",
    subtitle:
      "You do not need to set up everything now. Just open the path to a useful diagnosis and a safer first decision.",
    points: [
      "No long setup.",
      "In the next step, you connect your campaigns.",
      "After that, it already makes sense to see what needs action.",
    ],
    primaryCtaLabel: "Connect campaigns",
    secondaryCtaLabel: "Back to landing",
  },
  connectAds: {
    eyebrow: "Step 2 of 3",
    title: "Connect your campaigns",
    subtitle:
      "One real connection is enough to open a useful first diagnosis and show what deserves attention.",
    providers: {
      meta: {
        title: "Connect Meta",
        description:
          "Use this if your campaigns run on Instagram, Facebook, or WhatsApp.",
      },
      google: {
        title: "Connect Google",
        description:
          "Coming soon. For now, open your first diagnosis by connecting Meta.",
        connectedDescription:
          "Google already appears as a connected source in this account.",
        unavailableLabel: "Coming soon",
        unavailableBody:
          "There is still no real Google Ads connection in this flow. When it is ready, it will show up here.",
      },
    },
    readyEyebrow: "Connection confirmed",
    readyTitle: "You can keep going",
    readyBody:
      "At least one source is already connected for real. Now it makes sense to see the account's first signal.",
    pendingEyebrow: "Before moving on",
    pendingTitle: "Confirm one real connection",
    pendingBody:
      "Without a real connection, the next decision becomes a guess. Connect Meta first.",
    pendingSteps: [
      "Connect Meta.",
      "Confirm the account appears as connected.",
      "Then move on to see the first signal.",
    ],
    connectedProvidersLabel: "Sources already confirmed",
    successMessage: "Connection confirmed. Now you can see the first signal.",
    primaryCtaLabel: "See first signal",
    secondaryCtaLabel: "I need help",
    errors: {
      tenant_not_found:
        "We could not identify your account. Sign in again and try one more time.",
      ad_accounts_missing:
        "The connection is not ready on this side yet. Try again in a moment.",
      save_failed:
        "We could not save the connection right now. Try again in a moment.",
      invalid_state:
        "The connection returned without enough confirmation. Start again.",
      oauth_denied:
        "The connection was canceled before it finished.",
      token_exchange_failed:
        "We could not finish the connection right now. Try again in a moment.",
      token_validation_failed:
        "The connection was received, but it is not ready to move on yet.",
      meta_env_missing:
        "The Meta connection is not ready in this environment yet.",
      google_unavailable:
        "The Google Ads connection is not available in this flow yet.",
      fallback: "We could not finish the connection right now. Try again.",
    },
  },
  analyzing: {
    eyebrow: "Step 3 of 3",
    title: "Your first signal is already coming together.",
    subtitle:
      "No staged waiting. If you want, you can already move on to see what needs attention now.",
    steps: [
      "Campaigns received",
      "First signals organized",
      "Diagnosis ready",
    ],
    readyTitle: "You can open it now",
    readyBody:
      "There is already enough signal to show where there may be waste or opportunity.",
    waitingTitle: "We are still receiving the first signals",
    waitingBody:
      "The first signals may take a little longer to settle. Even so, you can already open it and see what needs action now.",
    primaryCtaLabel: "See first signal",
    secondaryCtaLabel: "Back to connections",
  },
  publicCtaReference: "Start guided diagnosis",
} as const;

const esJourneyCopy = {
  setup: {
    eyebrow: "Paso 1 de 3",
    title: "Vamos a preparar la primera señal.",
    subtitle:
      "No necesitas configurar todo ahora. Basta con abrir el camino a un diagnóstico útil y a la primera decisión con más seguridad.",
    points: [
      "Sin configuración larga.",
      "En el siguiente paso, conectas tus campañas.",
      "Después de eso, ya tiene sentido ver qué pide acción.",
    ],
    primaryCtaLabel: "Conectar campañas",
    secondaryCtaLabel: "Volver a la landing",
  },
  connectAds: {
    eyebrow: "Paso 2 de 3",
    title: "Conecta tus campañas",
    subtitle:
      "Una conexión real ya basta para abrir un primer diagnóstico útil y mostrar qué merece atención.",
    providers: {
      meta: {
        title: "Conectar Meta",
        description:
          "Usa esto si tus campañas corren en Instagram, Facebook o WhatsApp.",
      },
      google: {
        title: "Conectar Google",
        description:
          "Próximamente. Por ahora, abre tu primer diagnóstico conectando Meta.",
        connectedDescription:
          "Google ya aparece como fuente conectada en esta cuenta.",
        unavailableLabel: "Próximamente",
        unavailableBody:
          "Todavía no existe una conexión real de Google Ads en este flujo. Cuando esté lista, aparecerá aquí.",
      },
    },
    readyEyebrow: "Conexión confirmada",
    readyTitle: "Ya puedes seguir",
    readyBody:
      "Al menos una fuente ya está conectada de verdad. Ahora ya tiene sentido ver la primera señal de la cuenta.",
    pendingEyebrow: "Antes de seguir",
    pendingTitle: "Confirma una conexión real",
    pendingBody:
      "Sin una conexión real, la siguiente decisión se vuelve adivinanza. Conecta Meta primero.",
    pendingSteps: [
      "Conecta Meta.",
      "Confirma que la cuenta aparece como conectada.",
      "Después sigue para ver la primera señal.",
    ],
    connectedProvidersLabel: "Fuentes ya confirmadas",
    successMessage: "Conexión confirmada. Ahora ya puedes ver la primera señal.",
    primaryCtaLabel: "Ver primera señal",
    secondaryCtaLabel: "Necesito ayuda",
    errors: {
      tenant_not_found:
        "No pudimos identificar tu cuenta. Entra otra vez e intenta de nuevo.",
      ad_accounts_missing:
        "La conexión aún no está lista de este lado. Intenta otra vez en un momento.",
      save_failed:
        "No pudimos guardar la conexión ahora. Intenta otra vez en un momento.",
      invalid_state:
        "La conexión volvió sin confirmación suficiente. Inicia otra vez.",
      oauth_denied:
        "La conexión fue cancelada antes de terminar.",
      token_exchange_failed:
        "No pudimos completar la conexión ahora. Intenta otra vez en un momento.",
      token_validation_failed:
        "La conexión fue recibida, pero todavía no quedó lista para seguir.",
      meta_env_missing:
        "La conexión de Meta todavía no está lista en este entorno.",
      google_unavailable:
        "La conexión de Google Ads todavía no está disponible en este flujo.",
      fallback: "No pudimos completar la conexión ahora. Intenta otra vez.",
    },
  },
  analyzing: {
    eyebrow: "Paso 3 de 3",
    title: "Tu primera señal ya está llegando.",
    subtitle:
      "Sin espera fingida. Si quieres, ya puedes seguir para ver qué pide atención ahora.",
    steps: [
      "Campañas recibidas",
      "Primeras señales organizadas",
      "Diagnóstico listo",
    ],
    readyTitle: "Ya puedes abrirla",
    readyBody:
      "Ya existe señal suficiente para mostrar dónde puede haber desperdicio u oportunidad.",
    waitingTitle: "Todavía estamos recibiendo las primeras señales",
    waitingBody:
      "Las señales iniciales pueden tardar un poco más en afirmarse. Aun así, ya puedes abrirla y ver qué pide acción ahora.",
    primaryCtaLabel: "Ver primera señal",
    secondaryCtaLabel: "Volver a conexiones",
  },
  publicCtaReference: "Empezar diagnóstico guiado",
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
