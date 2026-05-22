# N8N_QA_REPORT — QA operacional validate-only

Data: 2026-05-22
Ambiente: n8n Cloud trial + Origem Ads produção
Escopo: n8n -> Origem Ads validate-only
Estado final: APROVADO COM RESSALVAS

## 1. Objetivo

Validar que o n8n Cloud consegue chamar o endpoint validate-only do Origem Ads sem enviar venda real, sem gravar orders, sem criar tracking_events, sem alimentar attribution/Radar e sem enviar tenant_id vindo do cliente.

Endpoint testado:

```txt
POST https://origemads.com.br/api/webhooks/sale/validate?provider=custom
```

Endpoint proibido nesta etapa:

```txt
POST https://origemads.com.br/api/webhooks/sale?provider=custom
```

## 2. Pré-checagem do workflow

- Manual Trigger conectado ao node Preparar payload Origem Ads.
- Preparar payload Origem Ads conectado ao node Validar conexão Origem Ads.
- Node de venda real permaneceu desativado/desconectado.
- O fluxo executado chamou somente o endpoint validate-only.
- Nenhum payload continha tenant_id.
- Nenhum teste usou OA-XXXXX como tracking_id.
- Token real não deve ser mantido em print, export ou documentação.

## 3. Configuração correta validada no n8n

Headers:

```txt
X-Origem-Source-Token: <TOKEN_REDIGIDO>
Content-Type: application/json
```

Body validate-only usado no teste 200:

```json
{
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "external_order_id": "n8n-validate-test-001",
  "revenue": 197,
  "currency": "BRL"
}
```

## 4. Cenários executados

| Cenário | Resultado esperado | Resultado obtido | Status |
|---|---|---|---|
| tracking_id inexistente | 404 | tracking_id not found for attribution. | PASS |
| tracking_id ausente | 400 | tracking_id is required. | PASS |
| token inválido | 401 | Unauthorized sales source. | PASS |
| tracking_id real + token válido | 200 | ok=true, valid=true, tenant_matched=true | PASS |

## 5. Evidência do cenário 200

```json
{
  "ok": true,
  "valid": true,
  "tracking_id": "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
  "tenant_matched": true,
  "message": "Token válido. tracking_id reconhecido. Pronto para receber vendas reais."
}
```

## 6. Problemas encontrados durante o QA

- Payload foi colocado em Headers em uma tentativa intermediária. Correção: Headers devem conter apenas token e Content-Type.
- O modo Using Fields Below causou erro de revenue em uma tentativa. Correção validada: usar Body em modo Using JSON e revenue numérico.
- Token criado em localhost não funciona contra produção. Correção: criar token em https://origemads.com.br/connect-ads.

## 7. Contratos preservados

- n8n não enviou tenant_id.
- n8n não usou OA-XXXXX.
- n8n não gerou tracking_id fake para o cenário de sucesso.
- n8n não calculou atribuição.
- n8n não alimentou Radar diretamente.
- n8n não escreveu no Supabase.
- Origem Ads permaneceu como fonte de verdade.
- Node de venda real permaneceu desativado/desconectado durante o QA.

## 8. Ressalvas

- O n8n exibe 400, 401 e 404 como erro visual do node, mesmo quando esses retornos são esperados em cenários negativos.
- Qualquer token completo exposto em print, log ou export deve ser revogado antes de uso real.
- O teste validou somente validate-only. Envio real de venda exige QA separado.

## 9. Veredito

```txt
APROVADO COM RESSALVAS
```

O fluxo n8n -> Origem Ads validate-only está operacionalmente validado no n8n Cloud.

## 10. Próximo passo seguro

1. Garantir que o template mantenha validate-only conectado por padrão.
2. Garantir que o node de venda real permaneça desativado/desconectado por padrão.
3. Não exportar workflow com token real.
4. Revalidar import limpo do template no n8n Cloud.
5. Criar QA separado para Typebot -> n8n.
