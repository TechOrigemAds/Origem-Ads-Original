# Preview Flow Golden Path

Fluxo oficial comercial:
1. `auth` concluido
2. `onboarding` curto
3. gate server-side (`evaluateOfficialFlowGateForCurrentTenant`)
4. elegivel -> `/preview`
5. bloqueado (`preview_block_reason`) -> `/paywall?entry=preview_blocked`
6. assinatura ativa -> `/dashboard`

## Comandos de auditoria

```bash
npx tsx scripts/preview_flow_audit.ts
```

## Comando de launch gate (smoke minimo)

```bash
npx tsx scripts/preview_flow_launch_gate.ts
```

## Queries SQL de auditoria (referencia)

```sql
-- previews iniciados
select tenant_id, preview_business_key, preview_started_at
from public.preview_state
where preview_started_at is not null
order by preview_started_at desc
limit 100;

-- previews consumidos
select tenant_id, preview_business_key, preview_consumed_at
from public.preview_state
where preview_consumed_at is not null
order by preview_consumed_at desc
limit 100;

-- previews bloqueados
select tenant_id, preview_business_key, preview_block_reason, preview_consumed_at
from public.preview_state
where preview_block_reason is not null
order by updated_at desc
limit 100;

-- distribuicao por motivo de bloqueio
select coalesce(preview_block_reason, 'none') as preview_block_reason, count(*) as total
from public.preview_state
group by 1
order by total desc;

-- tenants com assinatura ativa
select distinct tenant_id
from public.subscriptions
where active = true;

-- tenants bloqueados no paywall e sem assinatura ativa
select ps.tenant_id, ps.preview_business_key, ps.preview_block_reason
from public.preview_state ps
left join public.subscriptions s
  on s.tenant_id = ps.tenant_id
 and s.active = true
where ps.preview_block_reason is not null
  and s.tenant_id is null
order by ps.updated_at desc
limit 100;
```
