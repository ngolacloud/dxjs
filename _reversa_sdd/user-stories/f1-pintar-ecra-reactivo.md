# F1 — Pintar um ecrã reactivo

> **Units:** `core` · `dom` · `component` · `ui` · **Gerado:** 2026-12-14

## História

> **Como** programador que constrói uma consola,
> **quero** declarar o ecrã uma vez e deixar o estado conduzir as mudanças,
> **para** não escrever código de sincronização nem pagar um Virtual DOM.

## Fluxo

```mermaid
sequenceDiagram
  participant P as Programador
  participant C as @dxjs/core
  participant D as @dxjs/dom
  participant K as @dxjs/ui
  P->>C: signal / computed
  P->>D: html`…` com ${acessor}
  D->>D: compile(strings) — uma vez por literal
  P->>K: dataTable / virtualList / appShell
  P->>D: render(view, host)
  D->>C: effect por ligação
  C-->>D: só as ligações afectadas voltam a correr
  Note over C,D: coloração CLEAN / CHECK / DIRTY
```

## Critérios de Aceitação

```gherkin
Dado um signal lido por uma ligação de atributo
Quando o signal muda
Então só esse atributo é reescrito, sem recriar o nó

Dado uma lista com list() e chave
Quando as linhas são reordenadas
Então a identidade dos nós é preservada (ADR 0008)

Dado dados vindos do utilizador num template
Quando são interpolados
Então saem escapados por omissão (ADR 0004)

Dado um href com javascript:
Quando é ligado
Então é recusado pela lista branca de esquemas

Dado 10 000 linhas no virtualList
Quando se renderiza
Então o DOM tem poucas dezenas de nós

Dado que o componente é desmontado
Quando o disposer corre
Então os nós e os ouvintes saem, e os onCleanup correm na ordem inversa
```

## Regras envolvidas

R15–R22 (`core`) · R23–R30 (`dom`) · R31–R38 (`component`) · R1–R14 (`ui`) ·
[ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) ·
[ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md)

## Notas

Este é o único dos seis fluxos **sem nenhum 🔴** a atravessá-lo: o caminho de render é a parte
mais provada do monorepo. Os riscos aqui são de desempenho medido, não de correcção — ver
`architecture.md` §7.1. 🟢
