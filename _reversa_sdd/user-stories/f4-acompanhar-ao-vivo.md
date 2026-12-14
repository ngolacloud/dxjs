# F4 — Acompanhar o que está a acontecer

> **Units:** `transport` · `terminal` · `logs` · `k8s` · `stream` · **Gerado:** 2026-12-14

## História

> **Como** operador de uma plataforma,
> **quero** ver registos, saída de comandos e o estado dos recursos a mudar ao vivo,
> **para** perceber o que o sistema está a fazer sem recarregar nada.

## Fluxo

```mermaid
sequenceDiagram
  participant S as Backend
  participant L as LiveSource (SSE)
  participant T as @dxjs/terminal
  participant G as @dxjs/logs
  participant K as @dxjs/k8s
  participant U as UI
  S-->>L: eventos por tópico
  L->>L: reconexão com recuo, retoma por lastEventId
  L->>T: fold com seq → write(chunk)
  L->>G: append(linhas)
  L->>K: apply(eventos de watch)
  T->>U: pre role=log, texto escapado
  G->>U: virtualList — só a janela visível
  K->>U: dataTable com rowKey uid
  Note over L: a resiliência é herdada:<br/>nenhum destes três pacotes tem rede
```

## Critérios de Aceitação

```gherkin
Dado uma ligação SSE que cai
Quando reabre
Então retoma pelo lastEventId, com recuo entre 1 s e 30 s (até 10 tentativas)

Dado o mesmo pedaço de saída enviado duas vezes
Quando chega ao terminal
Então aparece duas vezes (o truque do seq)

Dado 5000 linhas de registo
Quando se renderiza
Então o DOM tem menos de 60 nós

Dado eventos ADDED, MODIFIED e DELETED
Quando se aplicam
Então o arquivo segue a semântica de watch e guarda o resourceVersion

Dado um evento de watch malformado no meio de um lote
Quando se aplica
Então é saltado e os válidos aplicam-se (auditoria L7)

Dado saída de CLI com \r (uma barra de progresso)
Quando entra no terminal
Então 🔴 hoje cresce numa linha única sem tecto, com custo quadrático (F118)

Dado 8000 linhas de registo uma a uma
Quando se ingerem
Então 🔴 hoje custa 1757 ms só a arrumar o buffer (F136)

Dado uma linha com nível fatal
Quando se filtra
Então 🔴 hoje desaparece em silêncio (F137)

Dado um objecto de watch com uid e sem name
Quando se lê a lista
Então 🔴 hoje lança dentro de um computed, durante a renderização (F124)

Dado um LIST inicial com um item malformado
Quando se faz reset
Então 🔴 hoje rebenta à primeira (F125)

Dado que a stream de eventos do seiva morre
Quando a aplicação continua
Então 🔴 hoje nada é invalidado e ninguém é avisado (F91)

Dado linhas novas no visualizador
Quando chegam
Então 🟡 hoje a vista não acompanha o fim (F120, F141)
```

## Regras envolvidas

R39–R54 (`transport`) · R238–R248 (`terminal`) · R269–R277 (`logs`) · R249–R258 (`k8s`) ·
R87–R103 (`stream`) · `state-machines.md` M3 e M7

## Notas

O padrão deste fluxo é claro e vale como lição: **a camada que escolheu não ter rede ganhou a
resiliência de graça e perdeu-a em nada** — os defeitos todos estão na ingestão e na guarda de
forma, não no transporte. Os dois 🟡 de seguimento da saída (F120 no `terminal`, F141 nos
`logs`) são o mesmo buraco, no mesmo exemplo: o `cloud-shell`.
