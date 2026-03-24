# Radar dashboard — adaptação do HTML bonito

Arquivos incluídos:
- page.tsx (app/dashboard/radar/page.tsx)
- ProductNav.tsx
- OpportunityBanner.tsx
- ProfitRadar.tsx
- DecisionTable.tsx
- InsightFeed.tsx
- RadarPanel.tsx
- types.ts

## O que mudou
- shell da página no estilo frame/app do HTML aprovado
- navegação superior alinhada ao mesmo idioma visual
- stack do radar corrigido para usar as props reais dos componentes
- semáforo de decisão mais próximo do HTML, com menos ruído textual
- tabela e alertas no mesmo sistema visual
- RadarPanel alinhado ao novo visual para manter consistência com landing/hero

## Observação
O `route.ts` não precisou ser alterado. O contrato atual (`radar`, `projection`, `insights`) já é suficiente.
