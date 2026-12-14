# Mapeamento do legado — módulo `seiva`

**Pacote:** `@dxjs/seiva@1.5.0` · `packages/seiva` · 3 ficheiros, 236 linhas · 1 ficheiro de teste (5 testes).
**Depende de:** `@dxjs/core` (runtime: `onCleanup`), `@dxjs/transport` (só tipos) e `@dxjs/query` (**só tipos**, F96).
**ADR:** `docs/adr/0001-transport-port-and-adapters.md`, §7.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `toSeivaError` | `error.ts:109` | qualquer valor lançado → `SeivaError` |
| `seivaErrors` | `error.ts:157` | o mesmo, como interceptor da porta |
| `liveInvalidation` | `events.ts:30` | stream de eventos → invalidação do `@dxjs/query` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `kindFromStatus` | `error.ts:41` | o mapa de estados HTTP (F95) |
| `CONNECT_KIND` | `error.ts:53` | 11 códigos **em texto** (F89) |
| `extractFields` | `error.ts:69` | as três formas de envelope e a precedência (F93) |
| `message` | `error.ts:90` | `detail` → `message` → `title` → *fallback* |
| `make` | `error.ts:95` | constrói o `Error` com os 8 campos |
| `isObj` / `str` | `error.ts:38-39` | as únicas verificações de forma do módulo |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/seiva.test.ts` | 7 estados HTTP → `kind`, `fields`, `trace_id`, `retryable` · `errors` do RFC-9457 com array · `ConnectError`/`GrpcError` **com código em texto** · `TypeError` como rede retentável · idempotência · o interceptor sobre o `inMemoryAdapter` · `liveInvalidation` com um evento do `embeddedAdapter` · **a prova**: a mesma aplicação sobre `restAdapter` e `embeddedAdapter` com `SeivaError` idênticos |

**Fora de teste:** `GrpcError` com código numérico — o único que o `@dxjs/edge` produz (F89) · `TypeError` de programação (F90) · morte da stream (F91) · `liveInvalidation` fora de um *owner* (F92) · precedência `fields`/`errors` (F93) · o envelope `{invalid: [...]}` · `AbortError` · 408/425 (F95). 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Reconhecer o `GrpcError` do repo | `error.ts:53-65`, `:130-139` | F89; precisa de uma **segunda** tabela, dos 17 códigos numéricos do gRPC, e de distinguir `ConnectError` (texto) de `GrpcError` (número) em vez de os tratar no mesmo ramo. Corrigir o teste ao mesmo tempo, senão continua a certificar a forma errada |
| Separar rede de defeito | `error.ts:143-149` | F90; o `TypeError` do `fetch` tem mensagem conhecida por motor (`Failed to fetch`, `NetworkError when attempting to fetch resource`, `Load failed`) — distinguir por mensagem é frágil mas honesto; o caminho sólido é o adaptador marcar o erro na origem, onde **sabe** que foi a rede, em vez de o seiva adivinhar no fim |
| Sobreviver à queda da stream | `events.ts:40-49` | F91; três decisões a tomar, não uma: (a) distinguir abortada de rebentada pelo `signal.aborted`; (b) reabrir com recuo exponencial; (c) expor o estado (`onError`, ou um sinal no *handle*). Reabrir sem (a) faz um ciclo de reconexão depois de cada `stop()` |
| Não mentir sobre o *owner* | `events.ts:51` | F92; ou se exige o contexto (lançar fora de um *scope*), ou se documenta que fora dele só o `stop()` trava |
| Juntar `fields` e `errors` | `error.ts:71-79` | F93; fundir as duas fontes em vez de escolher |
| Validar antes de reutilizar | `error.ts:110` | F94; `e instanceof Error && e.name === "SeivaError" && typeof e.retryable === "boolean"` |
| 408/425 retentáveis | `error.ts:41-49` | F95; implica decidir se o `unknown` passa a ter um irmão `timeout`, ou se o 408 vira `server` |
| Tirar o `@dxjs/query` do runtime | `package.json` | F96; passa a `peerDependencies`, e então o `liveInvalidation` só precisa de um `{invalidate}` estrutural — o teste já documenta esse contrato mínimo (`test:153`) |

## Dependentes

**Nenhum** — é uma das 16 folhas. 🟢 medido. É um perfil opcional: o `@dxjs/transport` não sabe que existe, e é essa a inversão que o ADR 0001 defende.
