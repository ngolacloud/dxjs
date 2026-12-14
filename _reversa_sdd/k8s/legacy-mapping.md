# Mapeamento do legado — módulo `k8s`

**Pacote:** `@dxjs/k8s@1.5.0` · `packages/k8s` · **1 ficheiro**, 130 linhas · 2 ficheiros de teste (3 + 2 de auditoria).
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/ui`. **É usado por:** nenhum pacote; o `examples/cloud-shell` (`src/app.ts:11`) usa-o.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createResourceStore` | `index.ts:52` | o arquivo com semântica de *watch* |
| `resourceExplorer` | `index.ts:122` | `dataTable` sobre o arquivo |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `bump` | `index.ts:57` | o sinal-ficha (F129) |
| `list` (computed) | `index.ts:61` | a ordenação a cada lote (F128) |
| `apply` | `index.ts:69` | a guarda L7, que só vê o `uid` (F124) |
| `reset` | `index.ts:85` | sem guarda (F125) e com o cursor opcional (F126) |
| `DEFAULT_COLUMNS` | `index.ts:114` | as quatro colunas |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/k8s.test.ts` | *upsert*/remoção e cursor a seguir o último evento · `reset()` a semear e a ordenar · o explorador a actualizar ao vivo com eventos |
| `test/security-l7-malformed-event.audit.test.ts` | um evento malformado no meio do lote é saltado e os válidos aplicam-se · um malformado sozinho é um no-op |

**Fora de teste:** F124 a F129, o `clear()`, colunas personalizadas e `pageSize`. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Alargar a guarda ao que é desreferenciado | `index.ts:75-76` | F124; a guarda tem de cobrir **tudo** o que o arquivo lê depois — hoje é o `metadata.name`. A alternativa (comparador tolerante, `?? ""`) é mais robusta a campos futuros e não faz o objecto desaparecer |
| Endurecer o `reset` | `index.ts:85-87` | F125; saltar itens sem `uid` como o `apply` faz — e então decidir se um LIST com lixo é silenciosamente parcial ou se avisa |
| Não apagar o cursor | `index.ts:88` | F126; `if (resourceVersion !== undefined) rv.set(...)` muda a semântica de quem **queira** limpar — para isso já existe o `clear()` |
| Tornar o `get` reactivo | `index.ts:96` | F127; basta ler `version()` antes do `map.get`, mas isso faz qualquer alteração do arquivo invalidar todo o `get` — o grão fino exige um sinal por objecto |
| Pagar a ordenação uma vez | `index.ts:61-67`, `:126` | F128; o `dataTable` já ordena, logo o caminho mais simples é o arquivo entregar por ordem de inserção. Quem usar o `list()` fora do explorador deixa de ter ordem garantida: é uma quebra de contrato (R254) e tem de ser dita |
| Não notificar em vão | `index.ts:71-82` | F129; contar os aplicados e só então `bump()` |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas. 🟢 medido. O `examples/cloud-shell` importa `createResourceStore` e `resourceExplorer` e é o único consumidor real; o pacote é, na prática, uma peça desse exemplo promovida a pacote.
