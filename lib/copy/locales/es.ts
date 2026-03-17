import type { SurfacePlan } from "@/lib/auth-redirect";
import {
  BILLING_BUCKET_CONFIG,
  detectCommercialBucket,
  type CommercialBucket,
  type CommercialPlan,
} from "@/lib/billingConfig";

export type AuthModeKey = "login" | "signup";

type AuthModeCopy = {
  tabLabel: string;
  pageHeading: string;
  pageBody: string;
  modalHeading: string;
  modalBody: string;
  helper: string | null;
  footerPrompt: string;
  footerAction: string;
  submitLabel: string;
};

export type PricingRegion = CommercialBucket;
export type PricingPlanId = CommercialPlan;

export type PricingPlanView = {
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  price: string;
  period: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  href: string;
  ctaLabel: string;
  className: string;
};

export type PricingPresentation = {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    valueStatement: string;
  };
  landing: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cardTitle: string;
    cardSubtitle: string;
    bullets: string[];
    ctaLabel: string;
  };
  plans: PricingPlanView[];
  shortcuts: {
    eyebrow: string;
    title: string;
    subtitle: string;
    signupCtaLabel: string;
    dashboardCtaLabel: string;
    helpCtaLabel: string;
  };
  region: PricingRegion;
};

type RegionPricing = {
  label: string;
  prices: Record<PricingPlanId, string>;
};

const PRICING_PERIOD = "/ mes";

export const sharedCopy = {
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
    openOnboarding: "Abrir primera lectura",
  },
  decisións: {
    scale: "Aumentar",
    adjust: "Ajustar",
    stop: "Pausar",
    watch: "Observar",
  },
  metrics: {
    salesFound: "Ventas encontradas",
    estimatedProfit: "Ganancia estimada",
  },
} as const;

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: sharedCopy.brand.subtitle,
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    integrations: sharedCopy.navigation.integrations,
    activation: sharedCopy.navigation.activation,
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
  },
  helpQuickLinks: {
    dashboard: {
      label: "Abrir dashboard",
      description: "Abre el dashboard para revisar lo que merece atención ahora.",
    },
    integrations: {
      label: "Abrir integraciones",
      description: "Conecta Meta o Google cuando necesites actualizar tu lectura.",
    },
    metaFallback: {
      label: "Revisar conexiones de Meta",
      description: "Usa está pantalla para revisar cuentas conectadas o volver a conectar Meta.",
    },
    activation: {
      label: "Continuar activación",
      description: "Vuelve a la activación si aún falta un paso antes de la primera lectura.",
    },
    onboarding: {
      label: "Abrir primera lectura",
      description: "Abre tu primera lectura para revisar la primera señal de la cuenta.",
    },
    plans: {
      label: "Ver planes",
      description: "Mira los planes cuando quieras comparar lo que cambia en la visión completa.",
    },
  },
  helpTopics: [
    {
      title: "Por dónde empezar",
      description:
        "Si tu cuenta aún no abrió la primera lectura, empieza en Activación y conecta tus campañas.",
    },
    {
      title: "Si la conexión se traba",
      description:
        "Integraciones te ayuda a conectar fuentes y confirmar si la cuenta aparece como conectada.",
    },
    {
      title: "Si la lectura se traba",
      description:
        "Preview muestra la primera señal. Dashboard profundiza en lo que merece atención.",
    },
  ],
} as const;

export const footerCopy = {
  copyright: "© 2026 Origem Ads. Todos los derechos reservados.",
  links: {
    pricing: "Planes",
    login: "Entrar",
    help: "Ayuda",
  },
} as const;

export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Cómo funciona" },
      { href: "#precos", label: "Planes" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Empezar diagnóstico guiado",
  },
  hero: {
    eyebrow: "Para quien anuncia y vende por WhatsApp",
    titleLines: [
      "Ve qué anuncios",
      "realmente traen clientes",
      "por WhatsApp.",
    ],
    subtitle:
      "En pocos minutos, entiende dónde invertir más, dónde parar y qué ajustar primero.",
    primaryCtaLabel: "Empezar diagnóstico guiado",
    supportingNote: "Primera señal en pocos minutos. Sin depender de reportes técnicos.",
  },
  product: {
    eyebrow: "El problema no es falta de datos",
    titleLines: ["Clic no es cliente.", "Conversación no es lucro."],
    subtitle:
      "Lo que importa es saber qué anuncios realmente traen clientes y cuáles solo parecen buenos en el reporte.",
    cards: [
      {
        id: "clientes",
        title: "Volumen no es respuesta",
        description: "Una campaña puede llamar atención y aun así no traer clientes.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads no muestra todo por sí sola",
        description: "Clic, conversación y venta no cuentan la misma historia.",
      },
      {
        id: "revisao",
        title: "Decidir bien empieza por la señal correcta",
        description: "Necesitas ver dónde parar, ajustar, aumentar o solo observar.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Demostración de valor",
    title: "Una señal útil cambia la decisión.",
    subtitle:
      "No siempre el anuncio que más aparece es el que más ayuda a vender.",
    leadingCard: {
      eyebrow: "Parece bueno",
      title: "Llama atención, pero casi no se convierte en conversación.",
      body: "Cuando el anuncio trae clics, pero no acerca al cliente, el dinero empieza a escapar sin parecer obvio.",
      metricLabel: "Señal visible",
      metricValue: "Muchos clics",
      footnote: "Parece volumen. No entrega respuesta.",
    },
    supportingCard: {
      eyebrow: "Merece más atención",
      title: "Recibe menos clics, pero trae conversación calificada.",
      body: "A veces el anuncio menos llamativo es el que más acerca la venta real.",
      metricLabel: "Señal útil",
      metricValue: "Más conversación correcta",
      footnote: "Menos vanidad. Más dirección.",
    },
    decisions: {
      eyebrow: "Qué hacer ahora",
      title: "El sistema muestra la próxima acción sin rodeos.",
      items: [
        { label: "Parar", description: "cuando el anuncio solo consume presupuesto" },
        { label: "Ajustar", description: "cuando hay señal, pero todavía falta respuesta" },
        { label: "Aumentar", description: "cuando el anuncio realmente trae clientes" },
        { label: "Observar", description: "cuando conviene mirar un poco más antes de mover" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "Cómo funciona",
    titleLines: ["Conecta. Mira.", "Decide."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecta tus campañas",
        desc: "Conecta lo básico para abrir un primer diagnóstico útil.",
      },
      {
        id: "step2",
        num: "02",
        title: "Recibe la primera señal",
        desc: "Ve qué está ayudando y qué pide revisión.",
      },
      {
        id: "step3",
        num: "03",
        title: "Ve dónde actuar primero",
        desc: "Entiende qué parar, ajustar, aumentar o solo acompañar.",
      },
    ],
  },
  finalCta: {
    titleLines: ["Ve qué anuncios realmente", "traen clientes por WhatsApp."],
    subtitle:
      "Empieza por el diagnóstico guiado y entiende dónde invertir más, dónde parar y qué ajustar primero.",
    primaryCtaLabel: "Empezar diagnóstico guiado",
    note: "Primera señal antes de poner más dinero en riesgo.",
  },
  mockup: {
    eyebrow: "Tu primera señal está lista",
    title: "Encontramos un patrón en tus campañas.",
    insight:
      'El anuncio "Promo Maio - Criativo 1" llama mucha atención, pero casi no genera conversación.',
    highLabel: "Clics",
    lowLabel: "Conversaciones",
    interpretation: "Esto puede indicar curiosidad sin intención de compra.",
    question: "Entonces, ¿qué anuncio realmente trae clientes?",
    lockedItems: [
      "qué anuncio realmente genera conversación",
      "dónde puede haber desperdicio",
      "qué merece más inversión",
    ],
    ctaLabel: "Empezar diagnóstico guiado",
    footerNote: "Empieza por el diagnóstico guiado para ver esta comparación completa.",
  },
} as const;

export const authCopy = {
  page: {
    eyebrow: "Entrar o crear cuenta",
    title: "Ve de forma simple lo que realmente trae clientes por WhatsApp.",
    subtitle: "Crea tu cuenta o entra para abrir tu primera lectura.",
  },
  common: {
    nameLabel: "Nombre",
    namePlaceholder: "Tu nombre",
    emailLabel: "Correo",
    emailPlaceholder: "tu@email.com",
    passwordLabel: "Contraseña",
    passwordPlaceholder: "Mínimo 8 caracteres",
    dividerLabel: "o continúa con correo y contraseña",
    googleButtons: {
      login: {
        label: "Entrar con Google",
        pendingLabel: "Entrando con Google...",
      },
      signup: {
        label: "Crear cuenta con Google",
        pendingLabel: "Creando cuenta con Google...",
      },
    },
    googleSignupHint:
      "Para crear tu cuenta con Google, acepta los Términos de Uso y la Política de Privacidad.",
    processingLabel: "Procesando...",
    emptyCredentialsError: "Completa correo y contraseña para continuar.",
    missingNameError: "Completa tu nombre para continuar.",
    legalNoticePrefix: "Al crear tu cuenta, aceptas los",
    termsLabel: "Términos de Uso",
    legalNoticeConnector: "y la",
    privacyLabel: "Política de Privacidad",
    legalRequiredError: "Acepta los Términos de Uso y la Política de Privacidad para continuar.",
    confirmationMessage:
      "Cuenta creada. Revisa tu correo y después entra para abrir tu primera lectura.",
    authErrors: {
      missing_oauth_code: "No pudimos completar la entrada con Google. Intenta otra vez.",
      oauth_exchange_failed: "No pudimos completar la entrada con Google. Intenta otra vez.",
    },
    authNotices: {
      continue_google_signup:
        "Tu cuenta aún no fue creada. Revisa la aceptación y continúa el registro.",
      legal_acceptance_required:
        "Revisa la aceptación de los Términos de Uso y la Política de Privacidad para continuar.",
    },
  },
  modes: {
    login: {
      tabLabel: "Entrar",
      pageHeading: "Entra para continuar",
      pageBody: "Vuelve a tu lectura y mira qué pide atención ahora.",
      modalHeading: "Entra para continuar",
      modalBody: "Vuelve a tu lectura y mira qué pide atención ahora.",
      helper: null,
      footerPrompt: "Todavia no tienes cuenta?",
      footerAction: "Crear cuenta",
      submitLabel: "Continuar",
    },
    signup: {
      tabLabel: "Crear cuenta",
      pageHeading: "Crea tu cuenta",
      pageBody: "Abre tu primera lectura y descubre que merece tu dinero.",
      modalHeading: "Crea tu cuenta",
      modalBody: "Abre tu primera lectura y descubre que merece tu dinero.",
      helper: "Flujo simple: crea tu cuenta, conecta lo básico y abre tu primera lectura.",
      footerPrompt: "Ya tienes cuenta?",
      footerAction: "Entrar",
      submitLabel: "Continuar",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,
  planHint(plan: SurfacePlan) {
    switch (plan) {
      case "diagnóstico":
        return "Plan elegido: Gratis. Continúa para abrir tu primera lectura.";
      case "protecao":
        return "Plan elegido: Protección. Continúa para ver temprano dónde puede haber desperdicio.";
      case "lucro":
        return "Plan elegido: Ganancia. Continúa para acompañar tus campañas con más contexto.";
      default:
        return null;
    }
  },
} as const;

export function getAuthErrorMessage(error: string | null | undefined): string | null {
  if (!error) {
    return null;
  }

  return authCopy.common.authErrors[error as keyof typeof authCopy.common.authErrors] ?? error;
}

export function getAuthNoticeMessage(notice: string | null | undefined): string | null {
  if (!notice) {
    return null;
  }

  return authCopy.common.authNotices[notice as keyof typeof authCopy.common.authNotices] ?? notice;
}

export const pricingRegionMap: Record<PricingRegion, RegionPricing> = {
  br: {
    label: BILLING_BUCKET_CONFIG.br.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.br.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.br.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.br.plans.lucro.displayPrice,
    },
  },
  emerging: {
    label: BILLING_BUCKET_CONFIG.emerging.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.emerging.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.emerging.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.emerging.plans.lucro.displayPrice,
    },
  },
  us: {
    label: BILLING_BUCKET_CONFIG.us.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.us.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.us.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.us.plans.lucro.displayPrice,
    },
  },
  eu: {
    label: BILLING_BUCKET_CONFIG.eu.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.eu.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.eu.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.eu.plans.lucro.displayPrice,
    },
  },
};

const planDefinitions: Array<{
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
  href: string;
  className: string;
}> = [
  {
    id: "diagnóstico",
    name: "Gratis",
    role: "Primera lectura",
    description: "Para ver la primera señal sin complicacion.",
    gain: "Entiende que campañas traen conversación y cuáles piden revisión.",
    features: [
      "Hasta 10 anuncios",
      "Primera lectura de la cuenta",
      "Una primera señal de posible desperdicio",
    ],
    ctaLabel: "Ver mi diagnóstico",
    href: "/signup?plan=diagnóstico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Protección",
    role: "Plan principal",
    description: "Para proteger tu presupuesto con más claridad.",
    gain: "Mira qué ajustar, qué pausar y qué merece atención primero.",
    badge: "El más elegido",
    featured: true,
    features: [
      "Hasta 25 anuncios",
      "Detector de dinero perdido",
      "Decisiones simples: pausar, ajustar o aumentar",
      "Acompañamiento principal",
    ],
    ctaLabel: "Quiero más claridad",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Ganancia",
    role: "Mas contexto",
    description: "Para acompañar más campañas sin perder claridad.",
    gain: "Mira dónde puedes crecer con más contexto a lo largo del tiempo.",
    features: [
      "Hasta 100 anuncios",
      "Todo lo del plan Protección",
      "Oportunidades de aumento",
      "Vision más completa y comparativos",
    ],
    ctaLabel: "Quiero acompañar mejor",
    href: "/signup?plan=lucro",
    className: "border-white/10 bg-white/[0.03]",
  },
];

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingPresentation {
  const region = detectCommercialBucket({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });
  const regionConfig = pricingRegionMap[region];

  return {
    hero: {
      eyebrow: sharedCopy.navigation.plans,
      title: "Elige cómo acompañar tus campañas.",
      subtitle:
        "Empieza con la primera lectura. Sigue si quieres acompañar tus campañas con más claridad.",
      valueStatement:
        "Descubrir un anuncio flojo temprano ya ayuda a proteger tu presupuesto.",
    },
    landing: {
      eyebrow: "Desbloquea la visión completa",
      title: "Elige cómo seguir",
      subtitle:
        "Empieza con la primera lectura. Sigue si quieres acompañar tus campañas con más claridad.",
      cardTitle: "Protección",
      cardSubtitle: "Acompañamiento principal + decisiónes claras",
      bullets: [
        "Hasta 25 anuncios",
        "Detector de dinero perdido",
        "Decisiones simples: pausar, ajustar o aumentar",
        "Acompañamiento principal",
      ],
      ctaLabel: "Ver mi diagnóstico",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnóstico" ? "" : PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entra al flujo principal sin complicarte",
      subtitle: "Crea tu cuenta para abrir tu primera lectura.",
      signupCtaLabel: "Ver mi diagnóstico",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}

export const journeyCopy = {
  setup: {
    eyebrow: "Paso 1 de 3",
    title: "Vamos a preparar la primera señal correcta.",
    subtitle:
      "No necesitas configurar todo ahora. Basta con conectar lo básico para abrir un primer diagnóstico útil y una primera decisión más segura.",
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
        "La conexión volvió sin confirmacion suficiente. Inicia otra vez.",
      oauth_denied:
        "La conexión fue cancelada antes de terminar.",
      token_exchange_failed:
        "No pudimos completar la conexión ahora. Intenta otra vez en un momento.",
      token_validation_failed:
        "La conexión fue recibida, pero aún no está lista para seguir.",
      meta_env_missing:
        "La conexión de Meta aún no está lista en este entorno.",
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
  publicCtaReference: "Comecar diagnostico guiado",
} as const;

export const previewCopy = {
  hero: {
    eyebrow: "Primera señal",
    title: "Algo aquí pide atención ahora.",
    subtitle:
      "Este es el primer aha de la cuenta. Puede haber dinero escapando. Puede haber espacio para aumentar. El punto ahora es decidir con más seguridad.",
  },
  labels: {
    observed: "Lo que apareció",
    meaning: "Lo que esto puede costar",
    nextAction: "Qué hacer ahora",
    lockedTitle: "Al continuar, también ves",
  },
  lockedItems: [
    "dónde el dinero puede estar escapando",
    "dónde conviene ajustar antes de insistir",
    "dónde puede haber espacio para aumentar",
  ],
  primaryCtaLabel: "Continuar para proteger presupuesto",
  secondaryCtaLabel: "Volver a conexiones",
  publicCtaReference: "Comecar diagnostico guiado",
} as const;

export const paywallCopy = {
  hero: {
    eyebrow: "Proteger presupuesto y buscar lucro",
    title: "Ya viste una señal real.",
    subtitle:
      "Desde aquí, el producto ayuda a defender lo que se está escapando y encontrar dónde vale invertir más. Sin adivinar. Sin exceso.",
  },
  note: {
    title: "Lo que sigue desde aquí",
    body:
      "La primera señal ya mostró que existe una decisión real por tomar. El siguiente paso es seguir con más base para parar, ajustar o aumentar.",
  },
  bullets: [
    "ver dónde cortar desperdicio primero",
    "ver qué merece ajuste antes de insistir",
    "ver dónde puede haber más lucro",
  ],
  primaryCtaLabel: "Seguir para proteger presupuesto y buscar lucro",
  secondaryCtaLabel: "Volver a la primera señal",
  publicCtaReference: "Comecar diagnostico guiado",
} as const;

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Necesitas destrabar algo?",
    subtitle: "Encuentra ayuda para conexión, lectura y cobro.",
  },
  sections: {
    quickLinksEyebrow: "Atajos",
    quickLinksTitle: "Abre la ayuda correcta",
    productMapEyebrow: "Si te trabas",
    recommendedFlowEyebrow: "Primeros pasos",
    returnLoopEyebrow: "Después de la primera lectura",
    returnLoopTitle: "Cómo seguir con claridad",
  },
  recommendedFlow: {
    steps: [
      "Si aún falta una conexión, empieza conectando tus campañas.",
      "Si la primera lectura ya se abrió, usa preview para entender la primera señal.",
      "Después usa el dashboard para seguir lo que mantener, ajustar, pausar u observar.",
      "Si tienes dudas sobre los planes, compara lo que cambia entre Gratis, Protección y Ganancia.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
  returnLoop: {
    steps: [
      "Usa la primera lectura como punto de partida.",
      "Cuando cambies las campañas, vuelve para ver si la lectura cambió.",
      "En el dashboard, revisa qué merece crecer, que pide ajuste y que perdió fuerza.",
    ],
  },
} as const;

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Abriendo tu lectura",
    subtitle:
      "Buscando las señales más recientes para mostrar lo que merece atención.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "No pudimos abrir tu lectura",
    fallbackMessage: "Los datos de la lectura no llegaron como esperábamos.",
    sessionRequired: "Entra para abrir el dashboard.",
    invalidResponse: "Respuestá inesperada del dashboard.",
    loadFailed: "Error al cargar datos del dashboard.",
    serverContextMessage:
      "No pudimos cargar el contexto inicial del dashboard en el servidor.",
    retryLabel: "Intentar otra vez",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    eyebrow: "Vision completa",
    title: "Lo que merece atención ahora",
    subtitle:
      "Mira qué pide atención primero y decide el siguiente ajuste con más claridad.",
    monitoredAdsLabel: "Anuncios acompanados",
    summaryEyebrow: "Lectura rápida",
    summaryTitle: "Empieza por estas tres respuestas",
    summaryCards: [
      {
        title: "Lo que parece funcionar",
        body: "Mira dónde tus campañas muestran la señal más fuerte.",
      },
      {
        title: "Donde puede haber desperdicio",
        body: "Descubre qué merece revisión antes de invertir más.",
      },
      {
        title: "Qué hacer ahora",
        body: "Recibe una direccion clara para el siguiente ajuste.",
      },
    ],
  },
  banner: {
    eyebrow: "Lectura principal",
    fallbackPrimary: "Tu cuenta ya muestra un camino",
    impactLabel: "Dinero en riesgo",
    impactDescription:
      "Este valor muestra cuanto puede estar en riesgo en este grupo.",
  },
  handoff: {
    eyebrow: "Tu primera lectura",
    dismissLabel: "Cerrar",
    meaningLabel: "Lo que vimos",
    actionLabel: "Qué hacer ahora",
    continúationLabel: "Siguiente paso",
    continúationBody:
      "Usa está lectura como punto de partida y vuelve aquí para seguir lo que cambió.",
    confidenceLabels: {
      high: "Confianza alta",
      medium: "Confianza moderada",
      low: "Confianza inicial",
      fallback: "Confianza inicial",
    },
  },
  activation: {
    eyebrow: "Acción sugerida ahora",
    goalLabels: {
      increaseSales: "Meta actual: aumentar con más claridad",
      reduceWaste: "Meta actual: cortar desperdicio",
      fallback: "Meta actual: ganar claridad",
    },
    confidenceLabels: {
      high: "Confianza alta",
      medium: "Confianza moderada",
      low: "Confianza inicial",
    },
    fields: {
      ad: "Anuncio",
      campaign: "Campaña",
      revenue: "Ventas encontradas",
      profit: "Ganancia estimada",
    },
    actions: {
      primaryScale: "Marcar para aumentar",
      secondaryReview: "Marcar para revisar",
      primaryReview: "Marcar para revisar",
      secondaryScale: "Marcar para aumentar",
    },
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    title: "Todavia faltan señales para abrir la lectura completa",
    description:
      "Apenas tus campañas traigan señales suficientes, mostraremos lo que merece atención.",
    primaryCtaLabel: "Conectar anuncios",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "Mientras tanto, conecta lo básico y vuelve aquí para seguir la lectura.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Empieza por lo que pide atención",
      hint: "Elige un grupo para enfocar la siguiente decisión.",
      clearFilterLabel: "Limpiar filtro",
    },
    kpis: {
      eyebrow: "Resumen del momento",
      title: "Números de apoyo",
      labels: {
        spend: "Invertido",
        revenue: "Ventas encontradas",
        profit: "Ganancia estimada",
        avgReturn: "Retorno medio",
        totalAds: "Anuncios",
      },
    },
    table: {
      eyebrow: "Lista principal",
      title: "Anuncios que piden decisión",
      activeFilterPrefix: "Filtro activo:",
      emptyLabel: "No encontramos anuncios para este filtro.",
      headers: {
        ad: "Anuncio",
        campaign: "Campaña",
        spend: "Invertido",
        revenue: "Ventas",
        profit: "Ganancia",
        result: "Retorno",
        action: "Hacer ahora",
        reason: "Motivo",
      },
    },
    insights: {
      eyebrow: "Lecturas",
      title: "Lecturas del momento",
      emptyLabel: "No hay lecturas disponibles ahora.",
    },
  },
  radarZoneLabels: {
    money_leak: "Puede haber desperdicio",
    losing_money: "Pide ajuste",
    keep_watching: "Vale observar",
    scale_opportunity: "Muestra una buena señal",
  },
  decisiónLabels: {
    PAUSE: sharedCopy.decisións.stop,
    ADJUST: sharedCopy.decisións.adjust,
    SCALE: sharedCopy.decisións.scale,
    OBSERVE: sharedCopy.decisións.watch,
  },
} as const;

export const integrationsCopy = {
  ads: {
    loading: "Cargando tus conexiones...",
    unauth: {
      title: "Conexiones de campañas",
      subtitle: "Entra para conectar tus cuentas y seguir a la primera lectura.",
      loginLabel: "Entrar",
      backLabel: "Volver al dashboard",
    },
    header: {
      eyebrow: sharedCopy.navigation.integrations,
      title: "Conecta y revisa tus cuentas de Meta Ads",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Actualizar conexiones",
    },
    empty: {
      title: "Ninguna cuenta conectada",
      subtitle: "Conecta tu cuenta para alimentar la primera lectura.",
      primaryCtaLabel: "Conectar Meta Ads",
      secondaryCtaLabel: sharedCopy.actions.openHelp,
    },
    connected: {
      title: "Cuentas conectadas",
      syncLabel: "Actualizar cuentas",
      reconnectLabel: "Reconectar Meta Ads",
    },
    statusLabels: {
      active: "Activa",
      disabled: "Desactivada",
      pendingRiskReview: "En revisión",
      closed: "Cerrada",
      unknown: "Indefinida",
    },
    oauthErrors: {
      meta_env_missing: "La conexión de Meta aún no está lista en este entorno.",
      unauthorized: "Sesion vencida. Entra otra vez.",
      tenant_not_found: "No encontramos tu cuenta para terminar la conexión.",
      invalid_state: "La conexión volvió sin confirmacion suficiente. Inicia otra vez.",
      token_exchange_failed: "No pudimos completar la conexión ahora.",
      save_failed: "No pudimos guardar la conexión ahora.",
      oauth_denied: "La conexión fue cancelada antes de terminar.",
    },
    messages: {
      syncWarning:
        "Cuenta conectada localmente. Haz una nueva conexión si necesitas actualizar los datos de Meta.",
      loadFailed: "Fallo al consultar las cuentas conectadas.",
      connectionError: "Error de conexión al consultar las cuentas de Meta.",
    },
    tableHeaders: {
      name: "Nombre",
      id: "ID",
      currency: "Moneda",
      status: "Estado",
    },
  },
  radar: {
    loading: "Cargando tus lecturas...",
    unauth: {
      title: "Entra para abrir tus lecturas",
      subtitle: "Entra para ver lo que merece atención ahora.",
      loginLabel: "Entrar",
    },
    error: {
      title: "No pudimos abrir tus lecturas",
      retryLabel: "Intentar otra vez",
    },
    header: {
      eyebrow: sharedCopy.navigation.radar,
      title: "Lo que merece atención ahora",
      subtitle: "Usa está página para revisar señales importantes sin entrar en demásiado detalle.",
      backLabel: "Volver al dashboard",
      refreshLabel: "Actualizar",
    },
    metrics: {
      wastedLabel: "En riesgo",
      confidenceLabel: "Claridad de la lectura",
      projectedRevenueLabel: "Potencial de retorno",
    },
    insights: {
      title: "Lecturas de hoy",
      emptyTitle: "Nada urgente por ahora.",
      emptySubtitle:
        "Vuelve después de nuevas ventas o cambiós en las campañas para comparar lo que cambió.",
      impactPrefix: "En riesgo",
      confidencePrefix: "Claridad",
      potentialPrefix: "Potencial en 7 dias",
      footerHint: "Usa el dashboard para comparar está lectura con el resto de la cuenta.",
      autoFallbackMessage: "Lectura generada automaticamente.",
      tenantReadyLabel: "Cuenta conectada lista para revisión.",
    },
    errors: {
      sessionRequired: "Entra para acceder a tus lecturas.",
      tenantMissing: "No pudimos identificar la cuenta de está sesión.",
      loadFailed: "Error de conexión al cargar las lecturas.",
    },
    decisiónLabels: {
      stop: "Pausar",
      scale: "Aumentar",
      adjust: "Ajustar",
      observe: "Observar",
    },
    readingCount(count: number) {
      return `${count} ${count === 1 ? "lectura para revisar" : "lecturas para revisar"}`;
    },
  },
} as const;






