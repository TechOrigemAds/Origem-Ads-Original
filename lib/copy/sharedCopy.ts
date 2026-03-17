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
    openOnboarding: "Abrir primeiro diagnóstico",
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

const enSharedCopy = {
  brand: {
    name: "Origem Ads",
    subtitle: "See what deserves attention",
  },
  navigation: {
    dashboard: "Dashboard",
    activation: "Activation",
    integrations: "Integrations",
    whatsappLinks: "WhatsApp Links",
    radar: "Readings",
    help: "Help",
    plans: "Plans",
    account: "Account",
  },
  actions: {
    connect: "Connect",
    continue: "Continue",
    back: "Back",
    nextStep: "Next step",
    whatNow: "What to do now",
    openDashboard: "Open dashboard",
    openHelp: "Open help",
    continueActivation: "Continue activation",
    openOnboarding: "Open first diagnosis",
  },
  decisions: {
    scale: "Increase",
    adjust: "Adjust",
    stop: "Stop",
    watch: "Watch",
  },
  metrics: {
    salesFound: "Sales found",
    estimatedProfit: "Estimated profit",
  },
} as const;

const esSharedCopy = {
  brand: {
    name: "Origem Ads",
    subtitle: "Ve lo que merece atención",
  },
  navigation: {
    dashboard: "Dashboard",
    activation: "Activación",
    integrations: "Integraciones",
    whatsappLinks: "WhatsApp Links",
    radar: "Lecturas",
    help: "Ayuda",
    plans: "Planes",
    account: "Cuenta",
  },
  actions: {
    connect: "Conectar",
    continue: "Continuar",
    back: "Volver",
    nextStep: "Siguiente paso",
    whatNow: "Qué hacer ahora",
    openDashboard: "Abrir dashboard",
    openHelp: "Abrir ayuda",
    continueActivation: "Continuar activación",
    openOnboarding: "Abrir primer diagnóstico",
  },
  decisions: {
    scale: "Aumentar",
    adjust: "Ajustar",
    stop: "Parar",
    watch: "Observar",
  },
  metrics: {
    salesFound: "Ventas encontradas",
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
