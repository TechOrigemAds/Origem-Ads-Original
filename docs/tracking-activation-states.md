# Tracking Activation States — P2-A

## Objetivo
Definir os estados canônicos da ativação por Tracking Links para que criação, lista, detalhe e preview falem a mesma língua.

## Regra
Tracking Links é o centro da ativação inicial do produto.

## Estados canônicos

### 1. created_no_signal
O link foi criado, mas ainda não há sinal real entrando.

#### O que significa
- o link existe
- ainda não houve clique/sessão útil
- ainda não existe leitura

#### Próximo passo
- colocar o link em circulação

#### CTA principal
- copiar link
- usar o link

---

### 2. signal_started
Os primeiros sinais começaram a entrar.

#### O que significa
- já houve clique e/ou sessão
- o link está vivo
- ainda pode não haver leitura suficiente

#### Próximo passo
- acompanhar até a leitura ficar pronta

#### CTA principal
- ver detalhe do link

---

### 3. ready_for_reading
Já existe sinal suficiente para abrir a primeira leitura.

#### O que significa
- o link já tem sinais úteis
- o usuário já pode ver preview
- essa é a transição oficial para prova de valor

#### Próximo passo
- abrir preview

#### CTA principal
- ver primeira leitura

---

### 4. sale_registered
Uma venda/sinal comercial já foi registrada para esse link.

#### O que significa
- o link já passou da etapa de clique
- existe confirmação comercial relevante
- ainda pode faltar atribuição consolidada

#### Próximo passo
- acompanhar leitura e atribuição

#### CTA principal
- ver detalhe do link

---

### 5. attribution_ready
A atribuição já está pronta ou madura o suficiente para leitura confiável.

#### O que significa
- há contexto mais forte para decisão
- radar/preview/dashboard passam a fazer mais sentido

#### Próximo passo
- abrir preview ou dashboard, conforme gate

#### CTA principal
- ver leitura
- abrir dashboard, quando liberado

## Regras de produto
- criação nunca deve parecer configuração técnica
- lista nunca deve esconder o próximo passo
- detalhe deve provar vida do link
- preview só entra quando houver prontidão real
- dashboard não é a primeira recompensa

## Ordem da microjornada
Tracking Links/New -> Tracking Links -> Tracking Link Detail -> Preview

## Mapeamento operacional
- created_no_signal = “link criado”
- signal_started = “primeiros sinais”
- ready_for_reading = “pronto para leitura”
- sale_registered = “venda registrada”
- attribution_ready = “atribuição pronta”

## Regra de UX
Toda tela de ativação deve responder claramente:
1. o link está vivo?
2. em que estado ele está?
3. qual é o próximo passo?