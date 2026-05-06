# Plano — Webhook universal, Shopify e fontes locais de venda

## Decisão registrada

A frente de vendas automáticas não deve ser tratada como “Shopify primeiro e só depois pensar no resto”.

A hierarquia correta é:

```txt
1. Webhook/API universal do Origem Ads = fundação
2. Shopify = primeiro adapter real para homologação técnica/comercial
3. CRM / sistema de gestão / gateway = frente prática para venda local
4. ERP / PDV / fiscal / NFS-e / NF-e / NFC-e = adapters posteriores ou via n8n/CSV
```

## Regra arquitetural

Tudo deve continuar convergindo para o caminho canônico:

```txt
provider externo
→ /api/webhooks/sale ou API canônica Origem Ads
→ tracking_events como event log/raw log, quando aplicável
→ orders como venda canônica
→ attribution_results
→ radar / decision engine
```

É proibido criar fonte paralela de verdade para tracking, receita, atribuição ou radar.

## Shopify

Shopify continua como o primeiro adapter real a homologar porque testa bem:

```txt
tenant resolution
HMAC
idempotência
tracking_id
pedido pago
valor da venda
payload realista
order canônica
atribuição
radar
```

Próxima validação pendente:

```powershell
$env:SMOKE_SHOPIFY_STORE_DOMAIN="smoke-origemads.myshopify.com"
$env:SMOKE_SHOPIFY_WEBHOOK_SECRET="smoke_shopify_secret_2026_uma_string_grande"
npm run smoke:webhook-sale
```

Meta:

```txt
PASS=14
FAIL=0
SKIPPED_ENV=0
BLOCKERS=0
```

## Frente comercial local

Para vender o Origem Ads na cidade, a frente mais prática não é PDV/fiscal primeiro.

A frente mais prática é:

```txt
CRM
sistema de gestão
agenda
gateway de pagamento
link de pagamento
WhatsApp + venda confirmada
CSV assistido
n8n template
```

Motivo:

```txt
anúncio → WhatsApp/formulário → atendimento → venda/orçamento/pagamento
```

é muito mais atribuível que:

```txt
anúncio → pessoa vai na loja física → compra no balcão → NFC-e
```

## Público local prioritário

Priorizar negócios onde venda passa por WhatsApp, CRM, agenda ou gateway:

```txt
clínicas
estéticas
odontologia
academias
oficinas
serviços locais
imobiliárias
cursos
consultorias
lojas que vendem pelo WhatsApp
pequenos e-commerces locais
```

Evitar começar por:

```txt
mercado
farmácia
PDV pesado
fiscal puro
NFC-e/NF-e/NFS-e como primeira fonte
```

Esses casos ficam para depois, ou entram por CSV/n8n/ERP se houver demanda real.

## Promessa comercial local

Não vender:

```txt
Integro com seu ERP e puxo nota fiscal.
```

Vender:

```txt
Eu te mostro quais anúncios estão virando conversa, cliente e venda — e quais só estão queimando dinheiro.
```

Frase operacional:

```txt
Você anuncia.
O cliente chama.
O sistema rastreia a origem.
A venda entra pelo CRM/gateway/sistema.
O Origem Ads mostra o que pausar, ajustar ou escalar.
```

## Fontes por tipo de negócio

| Tipo | Fonte inicial recomendada | Prioridade |
|---|---|---|
| Prestador de serviço | CRM / agenda / gateway | Alta |
| Clínica/estética/odonto | CRM / agenda / WhatsApp | Alta |
| Loja local | ERP online / CSV / gateway | Média |
| Pequeno e-commerce | Shopify / Nuvemshop / gateway | Alta |
| Mercado/farmácia | PDV / ERP / NFC-e | Baixa no começo |
| Serviço com nota | Gestão / cobrança / NFS-e posterior | Média |

## Contrato de venda desejado

A evolução do contrato universal deve aceitar, quando disponível:

```txt
provider
provider_order_id
tracking_id
customer_email
customer_phone
customer_document_hash
coupon_code/ref_code
revenue
currency
status
occurred_at
source_type
metadata
```

Regra:

```txt
sem identificador de origem → não atribuir a anúncio específico
```

Venda sem origem pode ser futura `unattributed`, mas somente com contrato/schema claros para não contaminar radar.

## Ordem atualizada do plano

```txt
1. Homologar Shopify dentro do /api/webhooks/sale existente
2. Documentar contrato real do webhook/API universal
3. Corrigir parser de dinheiro do webhook, se necessário, sem mexer globalmente em toNumber
4. Criar/validar caminho custom/CRM/gateway via webhook universal
5. Criar CSV assistido como ponte para negócios locais
6. Criar templates n8n para CRM/ERP/gateway mais comuns
7. Só depois adapters nativos adicionais
```

## O que NÃO fazer agora

```txt
não criar pipeline Shopify paralelo
não criar endpoint novo sem mapear o atual
não mexer em tracking spine
não mexer em attribution runtime
não mexer em radar serving
não criar integração fiscal como primeira frente
não tentar suportar todos os ERPs ao mesmo tempo
não aceitar tenant_id do cliente como autoridade
```

## Próxima ação segura

Continuar a etapa Shopify como homologação de adapter real, mas com o plano comercial local atualizado:

```txt
Shopify prova o adapter.
CRM/gateway/sistema prova a venda local.
Webhook/API universal sustenta os dois.
```
