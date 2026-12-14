# `core` — Design Técnico

> **Unit:** módulo `core` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Interface

| Símbolo | Assinatura | Devolve | Observação |
|---|---|---|---|
| `signal` | `<T>(initial: T, opts?: { equals?: false \| ((a,b)=>boolean) })` | acessor + `.set` + `.update` + `.peek` | **R17:** `s(fn)` é actualizador; `s.set(fn)` guarda a função |
| `computed` | `<T>(fn: () => T, opts?)` | `Accessor<T>` | *Lazy* e memoizado; só corre quando lido e não-`CLEAN` |
| `effect` | `(fn: () => void \| (() => void))` | `void` | O retorno, se for função, é guardado como *cleanup* |
| `batch` | `<T>(fn: () => T)` | `T` | Dentro dele, efeitos novos são enfileirados (R19) |
| `untrack` | `<T>(fn: () => T)` | `T` | Lê sem subscrever (R18) |
| `createRoot` | `<T>(fn: (dispose: () => void) => T)` | `T` | **Fora** da árvore de posse; põe `Listener = null` (R21) |
| `onCleanup` | `(fn: () => void)` | `void` | Regista no nó corrente |
| `onError` | `(fn: (err: unknown) => void)` | `void` | Fronteira por dono (R20) |
| `createContext` · `provide` · `inject` | ver `context.ts:16-47` | — | Pilha por contexto, em `Map` de âmbito de módulo |

### Estados do nó

| Estado | Valor | Significado |
|---|---:|---|
| `CLEAN` | 0 | validado, nada a fazer |
| `CHECK` | 1 | *pode* ter mudado — validar as fontes |
| `DIRTY` | 2 | mudou de certeza — recalcular |

## Fluxo Principal

### Fase *push* — invalidação (`markStale`, `graph.ts:163-173`) 🟢

```
se node.state < state:
    wasClean = (state era CLEAN)
    node.state = state
    se wasClean:
        se é efeito  → enqueue(node)
        senão        → propaga CHECK aos observadores
```

A guarda `wasClean` é o que impede a propagação exponencial: **um nó já marcado não
volta a espalhar**.

### Fase *pull* — validação (`updateIfNecessary`, `graph.ts:188-199`) 🟢

Em `CHECK`, percorre as fontes e valida cada *computed*. Se a validação de uma fonte
escalar **este** nó para `DIRTY` — o que acontece por escrita aliasada dentro de
`update` — interrompe o ciclo. O código alarga deliberadamente o tipo
(`(node.state as State) === DIRTY`) porque o estreitamento de fluxo do TypeScript não
vê essa mutação à distância.

### Recomputação (`update`) 🟢

```mermaid
flowchart TD
  A["update(node)"] --> B["cleanupNode(node, false)"]
  B --> C["guarda Listener/CurrentScope e aponta os dois a node"]
  C --> D["result = node.fn()"]
  D -- lançou --> E["dispõe os filhos criados antes do throw"]
  E --> F{"há onError na subida?"}
  F -- sim --> G["corre os handlers untracked"]
  F -- não --> H["re-lança ao chamador"]
  D -- correu --> I{"é efeito?"}
  I -- sim --> J["retorno função → guarda como cleanup"]
  I -- não --> K{"!init ou valor diferente?"}
  K -- sim --> L["grava valor; escala observadores DIRECTAMENTE a DIRTY"]
  K -- não --> M["nada: ninguém re-corre"]
```

O ponto fino está em **L**: os observadores já estão em `CHECK` desde a fase *push*,
por isso a escalada para `DIRTY` é por **atribuição directa**, sem re-propagar nem
reagendar (`graph.ts:236-240`).

### Escalonador (`flush`, `graph.ts:286-325`) 🟢

Cada efeito corre no seu próprio `try/catch`; a fila é drenada **até ao fim** e só
depois o **primeiro** erro não tratado é relançado.

> A razão está escrita no código e vale registar: se um efeito que rebenta abortasse o
> `flush`, os efeitos atrás dele ficariam com `queued = true` e `DIRTY` **para
> sempre**, e cada `markStale`/`enqueue` futuro passaria a não fazer nada —
> **congelamento permanente**.

## Fluxos Alternativos

- **Escrita com valor igual:** `writeNode` devolve o antigo e não marca ninguém (R16).
- **Efeito criado dentro de `batch`:** enfileirado; as dependências só são recolhidas no `flush` (R19).
- **Efeito criado fora de `batch`:** corre **já**, de propósito, «to collect deps» (R19).
- **Efeito que lança com `onError` na subida:** os *handlers* correm *untracked*; os filhos criados antes do `throw` são dispostos.
- **Efeito que lança sem `onError`:** o erro sobe — e, vindo do `flush`, chega a quem fez a escrita (F7).
- **Ciclo sem ponto fixo:** acima de `LOOP_LIMIT` lança `"dxjs: potential infinite update loop"`.
- **Construção dentro de `createRoot`:** não subscreve o chamador (`Listener = null`).

## Dependências

**Nenhuma.** Nem de produção nem de outros pacotes `@dxjs/*`. É a raiz do grafo. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Confiança |
|---|---|---|
| Coloração em três estados (push-pull, *glitch-free*) em vez de dois | `graph.ts:35-38, 1-10` · [ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) | 🟢 |
| Escalada directa a `DIRTY` na recomputação, sem re-propagar | `graph.ts:236-240` | 🟢 |
| Fila drenada até ao fim, erro relançado no fim | `graph.ts:286-325` | 🟢 |
| Fronteira de erro por **dono**, não por tipo de erro | `graph.ts:246-262, 410-416` | 🟢 |
| `createRoot` desliga o rastreio além de sair da árvore | `graph.ts:418-430` | 🟢 |
| Contexto resolvido na construção síncrona (o componente corre **uma vez**) | `context.ts:3-8, 16-47` | 🟢 |
| Estado do módulo em variáveis de módulo, nunca no `window` | `graph.ts:98-103` | 🟢 |
| Sem `setTimeout` em passo nenhum do agendamento | `graph.ts:8-10` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `Listener` | módulo | O nó que está a correr; `null` fora de rastreio e dentro de `createRoot`/`untrack` |
| `CurrentScope` | módulo | O dono corrente; define quem possui o que se criar |
| `queue` | módulo | Efeitos enfileirados; drenada pelo `flush` |
| `batchDepth` | módulo | Profundidade de `batch`; acima de 0 enfileira em vez de correr |
| `node.state` | por nó | `CLEAN`/`CHECK`/`DIRTY` (máquina M1) |
| `node.sources` / `node.observers` | por nó | Arestas do grafo, refeitas a cada `update` |
| `node.init` | por nó | Primeira corrida já aconteceu |
| `InspectNode` | por nó, **só com inspector** | Instrumentação opcional, herda `ignored` |

## Observabilidade

Não emite registos nem métricas. A única superfície de observação é a
**instrumentação opcional** consumida pelo `@dxjs/devtools`: sem inspector instalado
nenhum nó aloca `InspectNode` e o caminho quente é uma verificação de `null` (R22).
`withoutInspector` esconde uma subárvore inteira por herança de `ignored`. 🟢

## Riscos e Lacunas

- 🟡 **F6 — Conjunto de dependências truncado quando um efeito lança.** Uma corrida parcial só registou as fontes lidas até ao `throw`. O próprio código assume o limite. Consequência: um efeito que **trata** o erro pode ficar subscrito a menos fontes do que devia e não voltar a correr. Limite conhecido, não defeito novo. (`graph.ts:218-230`)
- 🟡 **F7 — O erro de um efeito sobe a quem fez a escrita.** Como o `flush` relança o primeiro erro não tratado, `signal.set()` pode lançar uma excepção vinda de um efeito que o chamador nem conhece. É desenho deliberado (igual ao Solid), **mas tem de constar da spec**. (`graph.ts:320-324`)
- 🟡 **F8 — `s(fn)` como actualizador é uma armadilha de API.** Quem queira guardar uma função num signal guarda, em silêncio, o **resultado** dela. Documentado no tipo, não no runtime. (`graph.ts:18-22, 344-348`)
- 🔴 Não há lacuna de comportamento neste módulo: tudo o que a spec afirma foi lido no código ou medido.
