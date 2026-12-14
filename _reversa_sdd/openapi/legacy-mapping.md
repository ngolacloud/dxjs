# Mapeamento do legado — módulo `openapi`

**Pacote:** `@dxjs/openapi@1.5.0` · `packages/openapi` · 3 ficheiros, 268 linhas · 2 ficheiros de teste · depende só de `@dxjs/transport`.
**ADR:** `docs/adr/0001-transport-port-and-adapters.md`, §7.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `openapi` | `openapi.ts:84` | documento → descritores + validadores |
| `openapiClient` | `openapi.ts:125` | o mesmo, ligado a um `Transport` |
| `compileValidator` | `schema.ts:105` | esquema → validador do `@dxjs/forms` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `makeResolver` | `openapi.ts:26` | resolve `#/components/schemas/<nome>` |
| `operationId` | `openapi.ts:35` | id sintetizado quando falta (F70) |
| `pathValue` | `openapi.ts:47` | caminho literal ou função de substituição (F71) |
| `bodySchema` / `paramSchema` | `openapi.ts:55` / `:62` | de onde sai o esquema a validar |
| `safePattern` | `schema.ts:43` | o portão anti-ReDoS + cache (F67, F72) |
| `deref` | `schema.ts:58` | segue `$ref` até 10 níveis |
| `checkValue` | `schema.ts:80` | a ordem das verificações de um valor |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/openapi.test.ts` | verbo, caminho, idempotência e parâmetros de caminho; validador a partir de um `$ref` (obrigatório, tipo, formato, comprimento, intervalo); parâmetros de *query* obrigatórios; `operationId` sintetizado; o cliente sobre o adaptador `inMemory`; o validador a entrar directamente no `createForm` |
| `test/security-h2-redos.audit.test.ts` | que **um** padrão malicioso não causa *backtracking* catastrófico, e que um padrão normal continua a validar |

O teste H2 usa a forma clássica `(a+)+`, que é precisamente a que a heurística apanha; as três formas que lhe escapam (F67) não estão no teste.

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Fechar o ReDoS a sério | `schema.ts:40-56`, `:89-94` | F67; uma heurística de forma nunca vai cobrir todas as famílias. O caminho honesto é um motor sem retrocesso (RE2) ou um orçamento de tempo real — p. ex. correr a verificação com um tecto de passos, ou validar só no servidor quando o padrão não for provadamente linear |
| Exigir o que está em `required` | `schema.ts:107-112` | F68; iterar a união de `properties` e `required` |
| Suportar `allOf`/`oneOf`/`anyOf` | `schema.ts:9-23`, `:105` | F69; o mínimo útil é fundir as `properties` e as `required` de um `allOf` |
| Detectar ids em colisão | `openapi.ts:93-96` | F70; o mapa já existe — basta recusar ou avisar quando a chave repete |
| Não mutilar caminhos | `openapi.ts:49-52` | F71; lançar obriga a decidir quando (na construção ou na chamada) |

## Dependentes

**Nenhum** — é uma das 16 folhas. O validador que produz é compatível com o `@dxjs/forms` por forma (`(values) => Record<string, string>`), sem que haja dependência declarada entre os dois pacotes. 🟢 medido
