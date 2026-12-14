# `core` — `@dxjs/core`

> **Unit:** módulo `core` · **Gerado:** 2026-12-14 pelo Redator · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

O motor reactivo do dxjs: um grafo push-pull de `signal`, `computed` e `effect` com
coloração em três estados, árvore de posse determinística e injecção de dependências
por âmbito de construção. **Não toca no DOM.** É a raiz do grafo de pacotes — 18
dependentes directos, 23 transitivos. 🟢

`packages/core` · 3 ficheiros, 500 linhas (`graph.ts` 430, `context.ts` 47,
`index.ts` 23) · 4 ficheiros de teste · **zero dependências**. 🟢

## Responsabilidades

- Guardar valor e notificar observadores **só quando o valor muda** (`Object.is`). 🟢
- Derivar valores preguiçosamente, memoizados, sem recalcular o que ninguém lê. 🟢
- Correr efeitos no *flush* da microtarefa, com isolamento de erro por efeito. 🟢
- Possuir e descartar: tudo o que nasce dentro de um nó morre com ele. 🟢
- Oferecer uma fuga explícita a essa posse (`createRoot`). 🟢
- Injectar dependências pelo âmbito de construção, sem globais no `window`. 🟢
- Instrumentação de custo zero quando não há inspector instalado. 🟢

## Regras de Negócio

- **R15** — Igualdade por `Object.is` por omissão; `equals: false` desliga a memoização e faz cada escrita notificar. 🟢
- **R16** — Uma escrita só notifica se o valor mudou: `writeNode` devolve o valor antigo e não marca ninguém quando `equals` diz que é igual. 🟢
- **R17** — A forma de chamada do signal trata função como **actualizador**: `s(v => v+1)` deriva do anterior. Guardar uma função **dentro** do signal exige `s.set(fn)`. 🟢
- **R18** — `peek()` lê sem criar dependência; `untrack(fn)` faz o mesmo para um bloco. 🟢
- **R19** — Um efeito criado dentro de um `batch` é **enfileirado, não corrido**; fora de batch corre já, de propósito, para recolher dependências. 🟢
- **R20** — Fronteira de erro é **por dono, não por tipo**: `onError` regista no âmbito corrente, a subida é pela árvore de owners e os *handlers* correm *untracked*. Sem *handler*, relança. 🟢
- **R21** — `createRoot` **também desliga o rastreio** (`Listener = null` à entrada): construir dentro de um root não subscreve o chamador. É disto que o `@dxjs/dom` depende para as linhas de lista. 🟢
- **R22** — Instrumentação de custo zero: sem inspector, nenhum nó aloca `InspectNode`; `withoutInspector` esconde uma subárvore inteira por herança de `ignored`. 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `signal<T>(v)` devolve um acessor que, lido dentro de um efeito, subscreve | Must | Escrever no signal faz o efeito correr exactamente uma vez |
| RF-02 | A escrita propaga `DIRTY` aos observadores directos e `CHECK` aos indirectos, **só se o nó era `CLEAN`** | Must | Um nó já marcado não volta a espalhar (guarda `wasClean`) |
| RF-03 | `computed` só recalcula quando é **lido** e não está `CLEAN` | Must | Um `computed` que ninguém lê não corre, por muito que a fonte mude |
| RF-04 | Um valor recalculado que não mudou **não** faz ninguém re-correr | Must | Efeito a jusante não corre quando o `computed` devolve valor igual |
| RF-05 | Os efeitos correm no *flush* da microtarefa, nunca por `setTimeout` | Must | Nenhuma ocorrência de `setTimeout` no caminho de agendamento |
| RF-06 | O `flush` drena a fila **até ao fim** e só depois relança o **primeiro** erro não tratado | Must | Um efeito que rebenta não impede os seguintes de correr |
| RF-07 | `createRoot` abre uma raiz fora da árvore de posse e devolve o seu `dispose` | Must | Um nó criado na raiz sobrevive à re-corrida do efeito que a abriu |
| RF-08 | `onError` captura o erro na subida pela árvore de owners | Should | O *handler* do dono corre; sem *handler*, o erro sobe ao chamador |
| RF-09 | `provide`/`inject` resolvem pelo âmbito de construção síncrona | Should | `inject` lê o topo da pilha; fora de `provide`, o valor por omissão |
| RF-10 | Tecto de segurança de 1 000 000 de iterações no `flush` | Should | Um ciclo infinito lança `"dxjs: potential infinite update loop"` |
| RF-11 | Instrumentação só aloca com inspector instalado | Could | Sem inspector, o caminho quente é uma verificação de `null` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Confiança |
|---|---|---|---|
| Performance | Tecto de tamanho de 2048 B gzip, verificado por portão de CI | `scripts/size.mjs:13` | 🟢 |
| Performance | Custo de uma escrita proporcional ao número de observadores, não ao tamanho da árvore | `graph.ts:163-175` | 🟢 |
| Performance | Instrumentação de custo zero sem inspector | `graph.ts:66-96` | 🟢 |
| Disponibilidade | Isolamento de erro por efeito, para o grafo nunca congelar | `graph.ts:286-325` | 🟢 |
| Disponibilidade | `LOOP_LIMIT = 1 000 000` como tecto de iterações | `graph.ts:285, 302` | 🟢 |
| Segurança | Sem `eval`/`new Function`; sem globais no `window` (`Listener`, `CurrentScope`, `queue`, `batchDepth` são de âmbito de módulo) | `graph.ts:8-10, 98-103` | 🟢 |
| Manutenibilidade | Teardown determinístico, sem sequenciação por `setTimeout` | `graph.ts:8-10` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um signal lido dentro de um efeito
Quando se escreve um valor diferente
Então o efeito corre exactamente uma vez, no flush da microtarefa

Dado um signal lido dentro de um efeito
Quando se escreve o MESMO valor (Object.is verdadeiro)
Então o efeito não corre

Dado um computed que ninguém lê
Quando a sua fonte muda
Então o computed não é recalculado

Dado um computed cujo recálculo devolve valor igual ao anterior
Quando a sua fonte muda
Então os efeitos a jusante NÃO correm

Dado três efeitos na fila e o segundo a lançar
Quando o flush corre
Então os três correm, e só no fim é relançado o erro do segundo

Dado um nó criado dentro de createRoot a partir de um efeito
Quando o efeito volta a correr
Então o nó da raiz NÃO é descartado

Dado um efeito dentro de um batch
Quando o batch ainda não terminou
Então o efeito está enfileirado e ainda não correu

Dado um ciclo de actualização sem ponto fixo
Quando o flush ultrapassa 1 000 000 de iterações
Então lança "dxjs: potential infinite update loop"
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Coloração e propagação (RF-01…RF-04) | **Must** | 23 pacotes dependem disto; é o caminho crítico do produto |
| Isolamento de erro no `flush` (RF-06) | **Must** | Sem ele, um efeito que rebenta **congela o grafo para sempre** |
| Posse e `createRoot` (RF-07) | **Must** | O `@dxjs/dom` depende dele para as linhas de lista (ADR 0008) |
| Fronteira de erro `onError` (RF-08) | Should | Tem alternativa: deixar o erro subir ao chamador |
| Contexto `provide`/`inject` (RF-09) | Should | Útil, mas uma aplicação pode passar valores à mão |
| `LOOP_LIMIT` (RF-10) | Should | Rede de segurança, não funcionalidade |
| Instrumentação (RF-11) | Could | Só o `@dxjs/devtools` a usa |
| Sequenciação por `setTimeout` | **Won't** | Proibida por escrito no cabeçalho do ficheiro |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `packages/core/src/graph.ts` | `signal`, `computed`, `effect`, `markStale`, `updateIfNecessary`, `update`, `flush`, `createRoot`, `onError`, `untrack`, `batch`, `peek` | 🟢 |
| `packages/core/src/context.ts` | `provide`, `inject`, `createContext` | 🟢 |
| `packages/core/src/index.ts` | superfície pública | 🟢 |
| `packages/core/test/*.test.ts` | 4 ficheiros de teste | 🟢 |

## Referências

`code-analysis.md` cap. 2 (R15–R22, F6–F8, A6–A10) · `state-machines.md` M1 e M2 ·
[ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) ·
[ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md) ·
`core/legacy-mapping.md`
