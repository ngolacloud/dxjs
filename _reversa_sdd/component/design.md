# `component` — Design Técnico

> **Unit:** módulo `component` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Assinatura | Devolve | Observação |
|---|---|---|---|
| `component` | `<P>(fn: (props: P) => TemplateResult)` | a mesma função | Puro auxiliar de **tipagem** — devolve o que entrou (`index.ts:20-22`) |
| `mount` | `(comp, host: Element, props?)` | `dispose` idempotente | Corre o componente **uma vez** |
| `onMount` | `(fn: () => void \| (() => void))` | `void` | Fora de um `mount` corre **já** (R34 do fluxo, `index.ts:28-34`) |
| `createRouter` | `(routes, options?: { fallback?: string })` | router | Achata a árvore no arranque |
| `Outlet` | `()` | binding | Lê a profundidade do `RouterContext` |
| `defineElement` | `(tag: string, comp, observed?: string[])` | `void` | Idempotente |

## Fluxo Principal

### Montagem (`index.ts`) 🟢

```mermaid
flowchart TD
  A["mount(comp, host, props)"] --> B["createRoot(dispose)"]
  B --> C["currentMounts = [] ← recolhe os onMount"]
  C --> D["view = comp(props) — UMA vez, no try/finally"]
  D --> E["disposeView = render(view, host)"]
  E --> F["onCleanup(disposeView)"]
  F --> G["corre cada callback de onMount; retorno função vira cleanup"]
  G --> H["devolve dispose (idempotente)"]
```

### Achatamento e compilação do padrão (`router.ts:127-162`) 🟢

A árvore é achatada em profundidade, **uma entrada por folha**, cada uma com o padrão
completo e a cadeia de ascendentes. A compilação **escapa os metacaracteres** nos
segmentos literais (`seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")`), transforma `:param`
em `([^/]+)` e `*` em `(.*)` com o nome `rest`.

### Identidade de remontagem por nível (`router.ts:196-199, 258-262`) 🟢

```
key(nível) = route.path + "|" + valores dos parâmetros introduzidos NESSE nível
```

É esta chave que preserva os *layouts* partilhados: navegar entre irmãos muda a chave
da folha e **deixa a do pai intacta**, por isso só a folha é remontada e os signals do
layout sobrevivem.

### Resolução, guardas e *fallback* (`router.ts:205-232`) 🟢

```mermaid
flowchart TD
  A["resolve()"] --> B["lê location.pathname/search"]
  B --> C["para cada folha compilada: re.exec(pathname)"]
  C -- não casa --> C
  C -- casa --> D["buildLevels: params por safeDecode + CORRE OS LOADERS"]
  D --> E["guardas de raiz → folha"]
  E --> F{veredicto}
  F -- false --> G["blocked → sai do ciclo → fallback"]
  F -- string --> H["navigate(redirect, replace) e termina"]
  F -- "true/sem guarda" --> I["matchesSig.set(levels)"]
  G --> J{"há fallback e pathname ≠ fallback?"}
  J -- sim --> K["navigate(fallback, replace)"]
  J -- não --> L["matchesSig.set([]) — ecrã vazio"]
```

A condição `pathname !== options.fallback` existe para **não entrar em ciclo de
redireccionamento quando é o próprio fallback a falhar**.

### Carregamento preguiçoso com testemunho de geração (`router.ts:263-275`) 🟢

Cada troca de nível incrementa `gen` e captura o valor em `token`; quando a promessa
do `load()` resolve, `place` só monta se `token === gen`. É o que impede uma navegação
lenta de montar por cima de uma mais recente.

## Fluxos Alternativos

- **Caminho malformado:** `safeDecode` devolve o segmento por decodificar (R32).
- **`loader` que rejeita:** `ctx.data()` fica `undefined`; a navegação segue (R34).
- **Guarda que devolve *string*:** redirecciona e termina a resolução (R33).
- **Bloqueio sem `fallback`:** ecrã vazio, sem aviso nem rota de erro (F14).
- **`Outlet` fora de rota:** não monta nada (R35).
- **Atributo que muda durante o *upgrade* do elemento:** os signals já existem, porque nascem no construtor (R37).

## Dependências

- **`@dxjs/core`** — `createRoot`, `onCleanup`, signals, contexto (`RouterContext`). 🟢
- **`@dxjs/dom`** — `render` e os bindings. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Componente corre **uma vez**; a reactividade está nos signals | `index.ts:1-14` | 🟢 |
| `component()` é só tipagem, não embrulha nada | `index.ts:20-22` | 🟢 |
| Guardas são de UX; autorização é do backend (SEC-007) | `router.ts:15-16` | 🟢 |
| Chave de remontagem **por nível**, para preservar *layouts* | `router.ts:196-199` | 🟢 |
| Testemunho de geração em vez de cancelamento de promessa | `router.ts:263-275` | 🟢 |
| *Light DOM* por omissão, sombra a pedido | `element.ts:5-8, 60-62` | 🟢 |
| Signals do elemento no construtor, não no `connectedCallback` | `element.ts:49-54` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `matchesSig` | router | Signal com os níveis casados; `[]` significa ecrã vazio |
| `gen` / `token` | router | Contador de geração por nível, contra corridas |
| `currentMounts` | `mount` | Lista temporária de `onMount`, drenada após o `render` |
| rotas compiladas | router, no arranque | Uma entrada por folha, com `RegExp` e cadeia de ascendentes |
| signals do elemento | por instância | Criados no construtor, actualizados por `attributeChangedCallback` |

## Observabilidade

Nenhuma própria: nem registo, nem métrica, nem evento de navegação publicado. 🟡 Uma
consola que queira registar navegações tem de embrulhar o `navigate`.

## Riscos e Lacunas

- 🔴 **F12 — Os `loader` correm ANTES das guardas.** O `buildLevels` executa cada `loader(ctx)` enquanto constrói os níveis, e só depois o `resolve` percorre as guardas. **O pedido parte mesmo quando a guarda diz não:** ruído de rede, efeitos colaterais, e um 403 no registo por uma navegação que nem chegou a acontecer. As guardas são de UX por desenho (R31), mas **esta ordem merece decisão explícita do dono**. (`router.ts:205-226` ordem, `:186-194` loader)
- 🟡 **F13 — `mountLevel` e `Outlet` são quase o mesmo código:** ~35 linhas duplicadas, incluindo o testemunho de geração e o `onCleanup`. Uma correcção num sítio e não no outro passa despercebida. Material para `/reversa-refactor`. (`router.ts:244-281` e `:306-345`)
- 🟡 **F14 — Bloqueio sem `fallback` dá ecrã vazio**, sem aviso nem rota de erro. Legítimo, mas implica que **`fallback` deixa de ser opcional em qualquer aplicação com guardas**. (`router.ts:227-232`)
