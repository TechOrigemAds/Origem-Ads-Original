## Contrato canônico de receita atribuída

No caminho determinístico oficial, `attribution_results.attributed_revenue` deve sair correto já na fonte SQL.

Regra:
- a fonte canônica é `orders.revenue`
- se `orders.revenue` estiver ausente, usar fallback para `orders.order_value`
- a função SQL canônica `public.deterministic_attribution` deve persistir `attributed_revenue` no próprio `INSERT`
- workers podem reconciliar por segurança operacional, mas não devem ser a única proteção do contrato

É proibido depender de serving layer ou fallback de dashboard/radar para “corrigir” receita atribuída zerada.

Validação mínima obrigatória:
- `orders.revenue`
- `attribution_results.attributed_revenue`
- valor servido no radar

Os três devem permanecer alinhados no fluxo de smoke.

Chamadas diretas da RPC canônica também devem respeitar esse contrato.
