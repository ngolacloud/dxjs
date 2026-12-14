# `openapi` — Design Técnico

> **Unit:** módulo `openapi` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `openapi(doc)` | `{methods, validators, method(id), validator(id)}` |
| `openapiClient(doc, transport)` | `.call(id, req, ctx)` sobre qualquer adaptador |
| `compileValidator(schema, resolve)` | `(values) => errors` — *closure*, sem código gerado |

```mermaid
flowchart TD
  A[openapi.json] --> B["openapi(doc)"]
  B --> C["por cada path × verbo conhecido"]
  C --> D["id = operationId ou sintetizado"]
  D --> E["method({id, service, wire.http: {method, path, query}, idempotent})"]
  C --> F["esquema = corpo (POST/PUT/PATCH) ou parâmetros"]
  F --> G["compileValidator(esquema, resolver de $ref)"]
  E --> H["methods[id]"]
  G --> I["validators[id]"]
  H --> J["openapiClient(doc, transport).call(id, req, ctx)"]
  I --> K["plugável directamente no createForm do @dxjs/forms"]
```

## Fluxo Principal

### A68 · Do documento aos descritores (`openapi.ts:22-24`, `:89-105`) 🟢

| Decisão | Regra |
|---|---|
| verbos reconhecidos | `get post put patch delete head options` |
| idempotência | `get head put delete options` — **`patch` e `post` não** |
| corpo | só `post put patch`; os outros levam o pedido como *query* (`query: !hasBody`) |
| `service` | primeira *tag*, ou o primeiro segmento do caminho, ou `"api"` |
| `id` | `operationId`, ou `<verbo><SegmentosCapitalizados>` |
| esquema a validar | corpo (se o verbo o tiver) **ou** parâmetros de `query`/`path` |

### A69 · Caminho com parâmetros (`openapi.ts:46-53`) 🟢

```mermaid
flowchart TD
  A["pathValue(template)"] --> B{"contém '{'?"}
  B -- não --> C["devolve a string literal"]
  B -- sim --> D["devolve (req) => template.replace(/\{(\w+)\}/g, …)"]
  D --> E["encodeURIComponent(String(req?.[k] ?? ''))"]
  E --> F["um parâmetro em falta vira string VAZIA, sem erro"]
```

### A70 · O portão anti-ReDoS (`schema.ts:33-56`) 🟢

O `pattern` vem de um `openapi.json` **não confiável** e é corrido contra texto do
utilizador: é um vector de ReDoS declarado no próprio ficheiro. A defesa tem duas partes —
rejeitar padrões com «quantificador aninhado» e limitar o comprimento da entrada a 2048 —
e as regexes são postas em cache.

```mermaid
flowchart TD
  A["safePattern(src)"] --> B{"já está em cache?"}
  B -- sim --> C["devolve o que lá está (pode ser null)"]
  B -- não --> D{"NESTED_QUANTIFIER casa?<br/>/\([^()]*[+*{][^()]*\)[+*{?]/"}
  D -- sim --> E["re = null — tratado como SEM pattern"]
  D -- não --> F["try { new RegExp(src) } catch { null }"]
  F --> G["guarda em cache e devolve"]
  E --> G
  H[checkValue] --> I{"re e value.length ≤ 2048?"}
  I -- sim --> J["re.test(value)"]
  I -- não --> K["salta a verificação — o servidor revalida"]
```

### A71 · O validador compilado (`schema.ts:79-125`) 🟢

```mermaid
flowchart TD
  A["compileValidator(schema, resolve)"] --> B["root = deref(schema) — segue $ref até 10 níveis"]
  B --> C["props = root.properties · required = Set(root.required)"]
  C --> D["devolve (values) => errors"]
  D --> E["por cada chave de props (NÃO de required — F68)"]
  E --> F["sub = deref(props[key])"]
  F --> G{"val é undefined, null ou ''?"}
  G -- "sim e obrigatório" --> H["errors[key] = 'is required'"]
  G -- "sim e opcional" --> I[salta]
  G -- não --> J["checkValue: tipo → comprimento → email → pattern → min/max → enum"]
  J --> K{erro?}
  K -- sim --> L["errors[key] = mensagem (a PRIMEIRA, só uma por campo)"]
```

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Sem `application/json` no corpo | Usa o primeiro `content` que exista (R162) |
| Parâmetro sem `schema` | Assume `{type: "string"}` (R163) |
| `$ref` fora de `#/components/schemas/` | Não é seguido (R164) |
| `pattern` que não compila | Tratado como «sem pattern» (R168) |
| Entrada > 2048 caracteres | A verificação de `pattern` é saltada; o servidor revalida |
| Id desconhecido | `method` lança, `validator` dá vazio (R169) — 🟡 excepto chaves do protótipo |

## Dependências

**`@dxjs/transport`** (porta, `method`). O `@dxjs/forms` é o consumidor natural dos
validadores, mas **não é dependência**: o encaixe é por forma, não por importação. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Compilar para *closure*, nunca emitir código | `openapi.ts:1-4` | 🟢 |
| Idempotência derivada do verbo | `openapi.ts:23` | 🟢 |
| Âmbito de validação deliberadamente raso, declarado | `schema.ts:1-5` | 🟢 |
| Vazio tratado como ausente | `schema.ts:115-120` | 🟢 |
| Uma mensagem por campo | `schema.ts:80` | 🟢 |
| `pattern` mau degrada, não falha | `schema.ts:49-52` | 🟢 |
| Cache de regexes | `schema.ts:42` | 🟡 global, sem tecto |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `methods` / `validators` | por documento | Construídos uma vez; 🟡 colisão sobrescreve (F70) |
| `reCache` | **módulo** | 🟡 partilhado por todos os documentos, nunca esvaziado (F72) |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F67 — O portão anti-ReDoS deixa passar três formas exponenciais conhecidas, e o
  tecto de 2048 caracteres não serve de nada.** A heurística `NESTED_QUANTIFIER` apanha
  `(a+)+$` e `(a*)*$`, mas **não** apanha `((a+))+$` (o mesmo padrão com um grupo a mais),
  `(a|a)*$` (alternância sobreposta, sem quantificador interno) nem o clássico do OWASP
  `^(([a-z])+.)+[A-Z]([a-z])+$`. **Medido com o validador real:** `(a+)+$` e `(a*)*$`
  resolvem em **0,4–0,5 ms** (rejeitados pelo portão), enquanto `((a+))+$` e `(a|a)*$` com
  **26 caracteres** **não terminaram em 10 segundos**. A curva do padrão do OWASP é
  inequívoca: **1,8 ms** (n=20) → **9,5** (24) → **65** (28) → **168** (30) → **462** (32);
  a do `(a|a)*$`: **63 ms** (18) → **296** (20) → **1167** (22). O próprio comentário diz ao
  que vem: «freezes the tab». O tecto de 2048 é irrelevante quando **22 caracteres bastam
  para um segundo e 26 para sempre** — a explosão é no comprimento da **entrada**, e a
  entrada típica de um formulário já lá está. É um `openapi.json` de terceiros a congelar o
  separador do utilizador.
- 🟡 **F68 — Um campo obrigatório que não esteja em `properties` nunca é exigido.** O laço
  percorre `Object.keys(props)`; uma chave presente só em `required` é ignorada. O documento
  continua válido em OpenAPI e o formulário aceita submeter sem o campo — o erro só aparece
  no servidor. Silencioso dos dois lados.
- 🟡 **F69 — `allOf`, `oneOf` e `anyOf` não existem para este compilador.** Um esquema
  composto — a forma mais comum de reutilização em OpenAPI 3 — não tem `properties`
  próprias, logo o validador produzido **não valida nada**. O resultado não é «valida menos»:
  é «valida zero», sem aviso.
- 🟡 **F70 — Ids sintetizados podem colidir e a última operação ganha.** A síntese remove
  `{}` dos segmentos, por isso `/users/{id}` e `/users/id` geram ambos `getUsersId`, e
  `methods[id] = …` sobrescreve sem avisar: as chamadas ao primeiro caminho vão para o
  segundo.
- 🟡 **F71 — Um parâmetro de caminho em falta produz um caminho mutilado, sem erro.**
  `/users/{id}` vira `/users/`: o pedido parte para uma rota diferente — tipicamente a
  listagem em vez do item. O validador até podia apanhá-lo, mas nos verbos **com corpo** o
  esquema dos parâmetros nem sequer é usado (R161).
- 🟡 **F72 — A cache de regexes é global ao módulo e não tem tecto.** `reCache` é um `Map`
  de módulo partilhado por todos os documentos e nunca esvaziado. Pequeno, mas é estado
  global num pacote que não tem outro.
- 🟡 **F113 (cap. 19) — Chaves de protótipo furam a procura.** `method(id)` e `validator(id)`
  procuram em objectos simples, por isso «lança para um id desconhecido» é falso para as
  chaves do protótipo. **Medido:** `method("toString")` e `method("constructor")` devolvem
  funções do `Object.prototype` em vez de lançar, e `validator("toString")` devolve
  `Object.prototype.toString` em vez do validador vazio.
