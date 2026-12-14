# Máquinas de Estado — dxjs

> **Agente:** Detetive · **Fase:** Interpretação · **Nível:** Detalhado
> **Gerado:** 2026-12-14 · **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

Nove máquinas de estado extraídas do código. Nenhuma está declarada como máquina de
estado no projecto — **todas foram reconstruídas a partir de condicionais,
constantes e transições observadas**. Onde o estado não é um `enum` mas um conjunto
de sinais booleanos, a secção diz-lo em vez de fingir um `enum` que não existe.

| ID | Máquina | Estado é… | Módulo | Conf. |
|---|---|---|---|---|
| M1 | Coloração do nó reactivo | `enum` numérico real (0/1/2) | `core` | 🟢 |
| M2 | Ciclo de vida do *owner* / componente | implícito (existe / descartado) | `core`, `component` | 🟢 |
| M3 | Reconexão do `createLiveSource` (SSE) | contadores + `readyState` do `EventSource` | `transport` | 🟢 |
| M4 | Retentativa de um pedido REST | orçamento de tentativas + portão de idempotência | `transport` | 🟢 |
| M5 | Entrada de cache do `query()` | **sinais booleanos derivados**, não `enum` | `query` | 🟢 |
| M6 | Fronteira de suspensão no streaming | `guarded` + resultado da promessa | `server`, `stream` | 🟢 |
| M7 | Objecto observado (watch) | tipo do evento aplicado ao mapa | `k8s` | 🟢 |
| M8 | Campo de formulário | `touched` + comparação com `initial` | `forms` | 🟢 |
| M9 | Documento: SSR → hidratação | marcadores no HTML | `server` | 🟢 |

---

## M1 · Coloração do nó reactivo 🟢

Única máquina com `enum` explícito: `CLEAN = 0`, `CHECK = 1`, `DIRTY = 2`
(`packages/core/src/graph.ts:35-38`). É o coração do push-pull: a escrita **empurra**
cor, a leitura **puxa** valor.

```mermaid
stateDiagram-v2
  [*] --> CLEAN : criado (graph.ts:126)
  CLEAN --> DIRTY : fonte directa escrita (markStale(o, DIRTY), :163)
  CLEAN --> CHECK : fonte indirecta suja (markStale(o, CHECK), :175)
  CHECK --> DIRTY : updateIfNecessary() pergunta aos pais e um deles mudou (:190)
  CHECK --> CLEAN : os pais confirmam o valor — nenhum recálculo
  DIRTY --> CLEAN : recálculo, e Object.is diz que o valor é o mesmo ou novo
  DIRTY --> [*] : nó descartado pelo dono
  CHECK --> [*] : nó descartado pelo dono
  CLEAN --> [*] : nó descartado pelo dono
```

**Transições-chave, com o que as prova:**

| De → Para | Gatilho | Prova | Conf. |
|---|---|---|---|
| `CLEAN → DIRTY` | escrita num observado directo | `markStale(o, DIRTY)` em `graph.ts:163` | 🟢 |
| `CLEAN → CHECK` | propagação em profundidade | `graph.ts:175` só propaga `CHECK` se o nó **era** `CLEAN` (`wasClean`, `:171`) | 🟢 |
| `CHECK → CLEAN` | validação ascendente | `updateIfNecessary` devolve cedo se já é `CLEAN` (`:189`) | 🟢 |
| qualquer → recálculo | **leitura** | nenhum recálculo sem leitura: o `memo` que ninguém lê não corre (A1, A2 do cap. 2) | 🟢 |

**Invariante:** `CHECK` nunca é um veredicto, é uma dúvida. Resolver um `CHECK` sem
subir aos pais é o defeito clássico desta família de motores — aqui não acontece
porque `updateIfNecessary` só decide depois de percorrer `node.sources` (`:190`).

---

## M2 · Ciclo de vida do *owner* / componente 🟢

Não há `enum`: um *owner* **existe** até ser descartado. O que faz desta uma máquina
é a **posse** — o descarte é em cascata, e `createRoot` é a única fuga.

```mermaid
stateDiagram-v2
  [*] --> Criado : createRoot / effect / montagem de componente
  Criado --> Activo : primeira corrida (bindings ligados, onMount chamado)
  Activo --> Activo : re-corrida do efeito → DESCARTA tudo o que possui e recria
  Activo --> Descartado : dono descartado (cascata) ou dispose() da raiz
  Descartado --> [*]
  note right of Activo
    O que nasce dentro de createRoot NÃO
    é descartado pela re-corrida: é esse o
    mecanismo das linhas de list() com chave
  end note
```

**O defeito que define esta máquina.** Até `32869a8` (2026-11-27) cada linha de uma
`list()` com chave nascia **dentro do efeito da lista**. Como `Activo → Activo`
descarta tudo o que o efeito possui, a **primeira** mudança na lista matava as
ligações (texto, atributos, `.prop`, `?attr`, slots) das linhas que **ficavam**. Os
*handlers* `@event`, sendo *listeners* nus do DOM, continuavam a funcionar — e foi
isso que escondeu o defeito. Hoje cada linha nasce na sua própria raiz, descartada só
quando a sua chave sai da lista. 🟢

---

## M3 · Reconexão do `createLiveSource` (SSE) 🟢

O estado reparte-se entre o `readyState` do `EventSource` nativo e dois contadores
nossos (tentativas consecutivas falhadas, cursor do último evento aplicado).
`transport/src/sse.ts:10-24, 36-43, 70-82`.

```mermaid
stateDiagram-v2
  [*] --> Ligando : subscribe()
  Ligando --> Aberta : evento open → contador de falhas = 0
  Aberta --> Aberta : mensagem aplicada → cursor = id do evento
  Aberta --> Reconexao_nativa : queda transitória (o browser reconecta sozinho e repõe Last-Event-ID)
  Reconexao_nativa --> Aberta : o browser consegue
  Reconexao_nativa --> Espera : readyState CLOSED — o browser desistiu
  Espera --> Ligando : passou base * 2^n (tecto 30000 ms), URL nova com ?lastEventId=cursor
  Ligando --> Espera : morreu antes de abrir → n = n + 1
  Espera --> Desistiu : n atingiu o tecto de tentativas (10 por omissão)
  Aberta --> Fechada : close() ou descarte do dono
  Desistiu --> [*]
  Fechada --> [*]
```

| Parâmetro | Omissão | Onde | Conf. |
|---|---|---|---|
| `reconnectBackoff` (base) | 1000 ms | `sse.ts:70` | 🟢 |
| `maxReconnectDelay` (tecto de um atraso) | 30000 ms | `sse.ts:71` | 🟢 |
| tecto de tentativas consecutivas | 10 | `sse.ts:43` | 🟢 |
| cursor de retoma | id do último evento **aplicado**, em `?lastEventId=` | `sse.ts:36, 82` | 🟢 |

**Porque o cursor é nosso e não do browser:** o browser proíbe escrever o cabeçalho
`Last-Event-ID` num `EventSource` novo (`sse.ts:12-14`). Guardar o id do último
evento **aplicado** (não do último recebido) é o que faz a dobragem-delta sobreviver
a uma reconexão sem contar duas vezes (`sse.ts:14-17`).

**Hipótese refutada:** supus colisão de `seq` depois de reconectar. É **falsa** — o
`signal` do `LiveSource` nunca é reposto ao `initial` (`sse.ts:139-153`) e há um
segundo guarda por `lastEventId`. 🟢

---

## M4 · Retentativa de um pedido REST 🟢

Duas dimensões: **o erro é transitório?** e **repetir é seguro?** Só a conjunção das
duas autoriza uma retentativa. `transport/src/rest.ts:9-16, 96-102, 141-173`.

```mermaid
stateDiagram-v2
  [*] --> Tentativa
  Tentativa --> Sucesso : 2xx
  Tentativa --> Erro_cliente : 4xx que não seja 429 nem 408 → NUNCA repete
  Tentativa --> Transitorio : erro de rede, timeout, 5xx, 429, 408
  Transitorio --> Portao : há orçamento de tentativas?
  Portao --> Espera : SIM e canRetry
  Portao --> Falha : NÃO, ou canRetry = false
  Espera --> Tentativa : backoff exponencial
  Sucesso --> [*]
  Erro_cliente --> [*]
  Falha --> [*]
```

**O portão de idempotência (`rest.ts:143`)** — a regra que não é óbvia:

```
canRetry = opts.idempotent ?? ( idempotentMethod(method) || hasHeader("idempotency-key") )
```

| Caso | Repete? | Porquê | Conf. |
|---|---|---|---|
| `GET`, `HEAD`, `PUT`, `DELETE` (idempotentes) | sim | repetir não duplica efeito | 🟢 |
| `POST`, `PATCH` sem nada | **não** — orçamento zero | uma tentativa falhada pode ter chegado ao servidor; repetir arrisca escrita dupla (`rest.ts:12-14, 141`) | 🟢 |
| `POST` com `Idempotency-Key` | sim | o servidor desduplica | 🟢 |
| qualquer um com `{ idempotent: false }` | **não** | proíbe explicitamente, mesmo sendo o método idempotente (`rest.ts:43-45`) | 🟢 |

Foi o achado **M8** da auditoria de 2026-11-25: o `resource()` ganhou o mesmo portão,
simétrico.

---

## M5 · Entrada de cache do `query()` 🟢

**Não há `enum` de estado.** O estado é a combinação de quatro sinais:
`data`, `error`, `isLoading`, `isFetching` (`query/src/index.ts:29-42, 96-133`).
Quem desenhar uma spec a partir disto não pode presumir um campo `status`.

```mermaid
stateDiagram-v2
  [*] --> Vazia : entrada criada (data/error indefinidos)
  Vazia --> A_carregar : primeiro observador → isLoading = true, isFetching = true
  A_carregar --> Com_dados : resolve → data = valor, error = undefined (:123)
  A_carregar --> Com_erro : rejeita → error = err (:128), data fica como estava
  Com_dados --> A_revalidar : invalidate() ou dados velhos → isFetching = true, data VISÍVEL
  Com_erro --> A_revalidar : nova tentativa → isFetching = true, o erro VELHO continua visível
  A_revalidar --> Com_dados : resolve
  A_revalidar --> Com_erro : rejeita
  Com_dados --> [*] : clear()
  Com_erro --> [*] : clear()
```

**Comportamentos medidos que a máquina tem de reflectir:** 🟢

| Observação | Consequência para quem desenha |
|---|---|
| Um **segundo** observador da mesma chave reescreve o `fetcher` e o `staleTime` do primeiro | A chave é global e o **último a registar ganha** — não é cache por componente |
| Durante `A_revalidar` vindo de `Com_erro`, o erro velho continua visível | Uma UI que mostra o erro e o *spinner* juntos é o comportamento correcto, não um defeito |
| `invalidate` **resolve** mesmo com o refetch a falhar | Não dá para `await invalidate()` e tratar a falha pelo `catch` |
| Fora de `createRoot`, três observadores dão **três** fetches | A desduplicação depende da posse |
| Não há recolha de lixo: `getData` devolve valor depois do `dispose` | A memória da cache é do processo, não do ecrã |
| `clear()` seguido de `invalidate` **não** corre o fetcher, e `q.data()` fica no valor velho | O par `clear` + `invalidate` não é um «recarregar» |

---

## M6 · Fronteira de suspensão no streaming SSR 🟢

Introduzida pelo achado **M11** da auditoria de 2026-11-25. Cada `load()` de um
`suspense` corre dentro de `loadBounded`: **timeout** (30000 ms por omissão) e
`AbortSignal`, com o temporizador sempre limpo ao assentar.

```mermaid
stateDiagram-v2
  [*] --> Pendente : o renderizador emite o fallback e agenda o load()
  Pendente --> Resolvida : a promessa assenta a tempo → o conteúdo substitui o fallback
  Pendente --> Expirada : passou o timeout (30000 ms)
  Pendente --> Rejeitada : a promessa rejeitou
  Pendente --> Abortada : AbortSignal disparado
  Expirada --> Degradada
  Rejeitada --> Degradada
  Abortada --> Degradada
  Degradada --> [*] : fica o PRÓPRIO fallback da fronteira; o documento já emitido mantém-se
  Resolvida --> [*]
  note right of Degradada
    guarded = true preserva a semântica do
    errorBoundary: volta a lançar para uma
    fronteira que a envolva
  end note
```

| Limite | Omissão | Conf. |
|---|---|---|
| `StreamOptions.timeout` por `load()` | 30000 ms | 🟢 |
| `StreamOptions.concurrency` (caminho fora de ordem) | 8 cargas em voo | 🟢 |
| `StreamOptions.signal` | nenhum | 🟢 |

**Invariante que esta máquina protege (P7/§4.4 do `domain.md`):** uma fronteira que
falha **não trunca** o documento nem pendura a resposta — degrada para dentro.

---

## M7 · Objecto observado no `@dxjs/k8s` 🟢

`WatchEventType = "ADDED" | "MODIFIED" | "DELETED"` (`k8s/src/index.ts:16`).
Não há `BOOKMARK`: um evento de tipo desconhecido é **ignorado em silêncio**
(`:76`), tal como um evento sem `uid`.

```mermaid
stateDiagram-v2
  [*] --> Ausente
  Ausente --> Presente : ADDED → map.set(uid, object) (:78)
  Presente --> Presente : MODIFIED → map.set(uid, object) — upsert, não merge
  Presente --> Ausente : DELETED → map.delete(uid) (:77)
  Ausente --> Ausente : evento sem uid, ou tipo fora dos três → continue (:76)
```

**A chave é o `uid`, a ordenação é pelo `name`** — e é aí que mora o defeito medido:
dois objectos **com** `uid` e **sem** `metadata.name` entram pelo `apply` sem queixa,
e só depois o `list()` lança `TypeError … 'localeCompare'`. O guarda do `:76` valida o
`uid` e o tipo, não o `name`. 🟢

O cursor de retoma é o `resourceVersion` mais recente (`:4-5`); `reset(items)` **sem**
RV deixa o cursor em `"1"` e depois `undefined`. 🟢

---

## M8 · Campo de formulário 🟢

Dois eixos independentes, nenhum deles um `enum`: `touched` é um mapa
(`forms/src/index.ts:52, 65`), `dirty` é um `computed` que compara com o `initial`
(`:56`), `isValid` é «zero chaves em `errors`» (`:54-55`).

```mermaid
stateDiagram-v2
  state "Intocado · não sujo" as A
  state "Tocado · não sujo" as B
  state "Intocado · sujo" as C
  state "Tocado · sujo" as D
  [*] --> A : createForm(initial)
  A --> B : blur → touched(name) = true (:65)
  A --> C : set(valor diferente do initial)
  B --> D : set(valor diferente do initial)
  C --> D : blur
  D --> B : set(de volta ao valor do initial) — dirty é comparação, não histórico
  B --> A : reset() limpa o touched (:39)
  D --> A : reset()
```

**Armadilhas medidas:** 🟢

- Um campo **fora** do `initial` nunca fica `dirty` nem `touched` — o `dirty` compara
  chave a chave contra o `initial`, e uma chave que lá não está não entra na comparação.
- Mutar o objecto `initial` **por fora** põe `dirty` a `true` e o `reset()` restaura o
  valor mutado: o `initial` é guardado por referência, não copiado.
- `refine` com `path: []` dá `errors {}`, `isValid true` e **submete**; com
  `path: [0, "nome"]` a chave de erro sai `"0"` e `error("linhas")` fica indefinido.
- O `submit` marca **todos** os campos como tocados antes de validar (`:36-38`).

---

## M9 · Documento: SSR → hidratação 🟢

```mermaid
stateDiagram-v2
  [*] --> Render_servidor : renderToString / renderToStringAsync / renderToStream
  Render_servidor --> HTML_com_marcadores : @event e ref DESCARTADOS antes de se tocar no valor
  HTML_com_marcadores --> Desidratado : o browser pinta — já é visível, ainda não é interactivo
  Desidratado --> A_hidratar : hydrate() percorre os marcadores
  A_hidratar --> Vivo : bindings ligados ao DOM EXISTENTE (não há re-render)
  A_hidratar --> Recusado : .prop com HTML cru → a hidratação recusa (M2)
  Vivo --> [*]
  Recusado --> [*]
```

**A regra que define esta máquina (P6):** eventos e *refs* são **exclusivos do
cliente**. Antes de `99e7d76` (2026-11-25), o `appendAttr` desembrulhava todo o valor
de atributo **antes** de olhar para o nome, por isso um `<button @click=${buy}>`
**corria `buy()` no servidor** — e um *handler* que lesse o seu evento lançava.
Hoje são descartados nos três renderizadores (string, hidratável, streaming). 🟢

---

## Lacunas 🔴

| ID | Lacuna | Conf. |
|---|---|---|
| 🔴 M-L1 | Nenhuma destas máquinas está declarada no `DESIGN.md`: todas foram reconstruídas. Se alguma estiver errada, o código não contradiz — só o autor contradiz. | 🔴 |
| 🔴 M-L2 | M3 (SSE) não tem máquina equivalente documentada para o WebSocket (`wsAdapter`): só se mediu o caminho de autenticação (M9 da auditoria). | 🔴 |
| 🔴 M-L3 | M5 não tem política declarada de expiração/recolha: ver I8 do `domain.md`. É decisão de produto, não defeito. | 🔴 |
