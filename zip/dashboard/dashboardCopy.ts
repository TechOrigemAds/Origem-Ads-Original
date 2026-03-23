export type DashboardLocale = "pt" | "en" | "es";

type DashboardCopyTree = {
  banner: {
    allGood: string;
    estimatedLoss: string;
    authority: string;
  };
  wow: {
    moneyLeak: string;
    clean: string;
  };
  quickActions: {
    fixLeak: string;
    increaseBudget: string;
    justObserve: string;
    clear: string;
  };
  radar: {
    clearFilter: string;
  };
  kpis: {
    invested: string;
    sales: string;
    profit: string;
    result: string;
    ads: string;
  };
  table: {
    title: string;
    headers: {
      ad: string;
      invested: string;
      profit: string;
      actionNow: string;
      impact: string;
      confidence: string;
      reason: string;
    };
  };
  decisions: Record<string, string>;
  confidence: Record<string, string>;
  insights: {
    title: string;
    empty: string;
  };
  states: {
    loading: string;
    dashboardError: string;
    noAdsForFilter: string;
    noAttributionTitle: string;
    noAttributionHint: string;
    demoLabel: string;
    demoHint: string;
  };
  actions: {
    retry: string;
  };
};

export const dashboardCopy: Record<DashboardLocale, DashboardCopyTree> = {
  pt: {
    banner: {
      allGood: "Tudo certo por aqui",
      estimatedLoss: "Prejuízo estimado",
      authority: "Atualizado com dados reais do /api/radar.",
    },
    wow: {
      moneyLeak: "Hoje você tem {count} anúncios pedindo ação imediata.",
      clean: "Bom sinal: sem vazamento crítico no momento.",
    },
    quickActions: {
      fixLeak: "Corrigir vazamento",
      increaseBudget: "Aumentar orçamento",
      justObserve: "Apenas observar",
      clear: "Limpar",
    },
    radar: {
      clearFilter: "Limpar filtro",
    },
    kpis: {
      invested: "Investido",
      sales: "Vendas",
      profit: "Lucro",
      result: "Situação",
      ads: "Anúncios",
    },
    table: {
      title: "Decisões recomendadas",
      headers: {
        ad: "Anúncio",
        invested: "Investido",
        profit: "Lucro",
        actionNow: "Fazer agora",
        impact: "Impacto",
        confidence: "Confiança",
        reason: "Motivo",
      },
    },
    decisions: {
      PAUSE: "Parar",
      ADJUST: "Ajustar",
      SCALE: "Aumentar",
      OBSERVE: "Observar",
    },
    confidence: {
      high: "Alta",
      medium: "Média",
      low: "Baixa",
      unknown: "Sem dados",
    },
    insights: {
      title: "Insights rápidos",
      empty: "Nenhuma recomendação disponível no momento.",
    },
    states: {
      loading: "Carregando painel...",
      dashboardError: "Erro ao carregar dados do painel.",
      noAdsForFilter: "Nenhum anúncio encontrado para este filtro.",
      noAttributionTitle: "Sem dados de atribuição ainda.",
      noAttributionHint: "Conecte uma integração e aguarde a primeira sincronização para receber decisões reais.",
      demoLabel: "Demonstração",
      demoHint: "Exemplo de recomendação até seu primeiro sync real.",
    },
    actions: {
      retry: "Tentar novamente",
    },
  },
  en: {
    banner: {
      allGood: "Everything looks good",
      estimatedLoss: "Estimated loss",
      authority: "Updated with real data from /api/radar.",
    },
    wow: {
      moneyLeak: "You have {count} ads that need action now.",
      clean: "Good signal: no critical leak right now.",
    },
    quickActions: {
      fixLeak: "Fix leak",
      increaseBudget: "Increase budget",
      justObserve: "Just observe",
      clear: "Clear",
    },
    radar: {
      clearFilter: "Clear filter",
    },
    kpis: {
      invested: "Invested",
      sales: "Sales",
      profit: "Profit",
      result: "Status",
      ads: "Ads",
    },
    table: {
      title: "Recommended actions",
      headers: {
        ad: "Ad",
        invested: "Invested",
        profit: "Profit",
        actionNow: "Do now",
        impact: "Impact",
        confidence: "Confidence",
        reason: "Reason",
      },
    },
    decisions: {
      PAUSE: "Stop",
      ADJUST: "Adjust",
      SCALE: "Increase",
      OBSERVE: "Observe",
    },
    confidence: {
      high: "High",
      medium: "Medium",
      low: "Low",
      unknown: "No data",
    },
    insights: {
      title: "Quick insights",
      empty: "No recommendations available right now.",
    },
    states: {
      loading: "Loading dashboard...",
      dashboardError: "Could not load dashboard data.",
      noAdsForFilter: "No ads found for this filter.",
      noAttributionTitle: "No attribution data yet.",
      noAttributionHint: "Connect an integration and wait for first sync to receive real decisions.",
      demoLabel: "Demo",
      demoHint: "Sample recommendation until your first real sync.",
    },
    actions: {
      retry: "Retry",
    },
  },
  es: {
    banner: {
      allGood: "Todo está bien",
      estimatedLoss: "Pérdida estimada",
      authority: "Actualizado con datos reales de /api/radar.",
    },
    wow: {
      moneyLeak: "Hoy tienes {count} anuncios que requieren acción inmediata.",
      clean: "Buena señal: sin fuga crítica por ahora.",
    },
    quickActions: {
      fixLeak: "Corregir fuga",
      increaseBudget: "Aumentar presupuesto",
      justObserve: "Solo observar",
      clear: "Limpiar",
    },
    radar: {
      clearFilter: "Limpiar filtro",
    },
    kpis: {
      invested: "Invertido",
      sales: "Ventas",
      profit: "Ganancia",
      result: "Situación",
      ads: "Anuncios",
    },
    table: {
      title: "Decisiones recomendadas",
      headers: {
        ad: "Anuncio",
        invested: "Invertido",
        profit: "Ganancia",
        actionNow: "Hacer ahora",
        impact: "Impacto",
        confidence: "Confianza",
        reason: "Motivo",
      },
    },
    decisions: {
      PAUSE: "Parar",
      ADJUST: "Ajustar",
      SCALE: "Aumentar",
      OBSERVE: "Observar",
    },
    confidence: {
      high: "Alta",
      medium: "Media",
      low: "Baja",
      unknown: "Sin datos",
    },
    insights: {
      title: "Insights rápidos",
      empty: "No hay recomendaciones por ahora.",
    },
    states: {
      loading: "Cargando panel...",
      dashboardError: "Error al cargar el panel.",
      noAdsForFilter: "No se encontraron anuncios para este filtro.",
      noAttributionTitle: "Aún sin datos de atribución.",
      noAttributionHint: "Conecta una integración y espera la primera sincronización para recibir decisiones reales.",
      demoLabel: "Demostración",
      demoHint: "Ejemplo de recomendación hasta tu primer sync real.",
    },
    actions: {
      retry: "Reintentar",
    },
  },
};

export function getDashboardCopy(locale: DashboardLocale = "pt") {
  return dashboardCopy[locale] ?? dashboardCopy.pt;
}
