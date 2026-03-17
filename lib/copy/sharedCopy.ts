import { sharedCopy as enSharedCopy } from "@/lib/copy/locales/en";
import { sharedCopy as esSharedCopy } from "@/lib/copy/locales/es";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

export const sharedCopy = {
  brand: {
    name: "Origem Ads",
    subtitle: "Veja o que merece atenção",
  },
  navigation: {
    dashboard: "Dashboard",
    activation: "Ativação",
    integrations: "Integrações",
    whatsappLinks: "WhatsApp Links",
    radar: "Leituras",
    help: "Ajuda",
    plans: "Planos",
    account: "Conta",
  },
  actions: {
    connect: "Conectar",
    continue: "Continuar",
    back: "Voltar",
    nextStep: "Próximo passo",
    whatNow: "O que fazer agora",
    openDashboard: "Abrir dashboard",
    openHelp: "Abrir ajuda",
    continueActivation: "Continuar ativação",
    openOnboarding: "Abrir primeira leitura",
  },
  decisions: {
    scale: "Aumentar",
    adjust: "Ajustar",
    stop: "Parar",
    watch: "Observar",
  },
  metrics: {
    salesFound: "Vendas encontradas",
    estimatedProfit: "Lucro estimado",
  },
} as const;

export type SharedCopy = typeof sharedCopy;

const sharedCopyByLocale: Record<SiteLocale, SharedCopy> = {
  "pt-BR": sharedCopy,
  en: enSharedCopy,
  es: esSharedCopy,
};

export function getSharedCopy(locale: SiteLocale | string | null | undefined): SharedCopy {
  return sharedCopyByLocale[normalizeLocale(locale)];
}
