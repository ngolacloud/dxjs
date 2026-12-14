# `openapi` — `@dxjs/openapi`

> **Unit:** módulo `openapi` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «turns an openapi.json into typed MethodDescriptors + @dxjs/forms validators
> (**no build, no eval, strict-CSP safe**)» 🟢 `package.json`

A tese é **compilar sem emitir código**: a aplicação carrega o `openapi.json` em tempo de
execução e recebe um cliente tipado e validado sobre **qualquer** adaptador da porta, sem
passo de compilação e sem `eval`. O «compilador» de validadores devolve um *closure*, não
código gerado — é exactamente isso que mantém a CSP estrita. 🟢 `openapi.ts:1-4`,
`schema.ts:104-125`

`packages/openapi` · 3 ficheiros, 268 linhas · 2 ficheiros de teste (**um é auditoria**) ·
depende de `@dxjs/transport` · **folha** · ADR 0001 §7. 🟢

> **Nota de âmbito:** a geração de `openapi/<api>.yaml` foi **cortada** a pedido do dono.
> Esta unit documenta o **pacote que lê** OpenAPI, não um contrato publicado pelo dxjs.

## Responsabilidades

- Converter `paths × verbos` em `MethodDescriptor` com `wire.http`. 🟢
- Compilar validadores de uma camada, encaixáveis no `createForm` do `@dxjs/forms`. 🟢
- Resolver `$ref` dentro de `#/components/schemas/…`, até 10 níveis. 🟢
- Conter o risco de ReDoS vindo de um documento não confiável. 🔴 **insuficiente** (F67)

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R159 | **Sem emissão de código e sem `eval`:** o validador é um *closure*, não código gerado | 🟢 |
| R160 | **Idempotência por verbo:** `get head put delete options` sim; **`post` e `patch` não** | 🟢 |
| R161 | **Só `post put patch` levam corpo**; os restantes levam o pedido como *query* (`query: !hasBody`) | 🟢 |
| R162 | **O esquema do corpo prefere `application/json`** e, na falta dele, usa o primeiro `content` que existir | 🟢 |
| R163 | **Só parâmetros `query` e `path` entram no esquema**; `header` e `cookie` são ignorados. Sem `schema`, assume-se `{type: "string"}` | 🟢 |
| R164 | **`$ref` é seguido até 10 níveis** e só dentro de `#/components/schemas/…` | 🟢 |
| R165 | **O âmbito do validador é uma só camada:** propriedades próprias, `required`, tipo, `format: email`, `pattern`, min/maxLength, minimum/maximum e `enum` | 🟢 |
| R166 | **Vazio conta como ausente:** `undefined`, `null` e `""` disparam «is required» num campo obrigatório e são aceites num opcional | 🟢 |
| R167 | **Uma mensagem por campo** — a primeira que falhar | 🟢 |
| R168 | **Um `pattern` impossível de compilar não é erro do cliente:** é tratado como «sem pattern» | 🟢 |
| R169 | **`method(id)` lança para um id desconhecido; `validator(id)` devolve um validador vazio** — 🟢 **mas falso para chaves do protótipo** (F113) | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `openapi(doc)` ⇒ `{methods, validators}` | Must | Um descritor por `path × verbo` reconhecido |
| RF-02 | Id por `operationId`, ou sintetizado | Must | 🟡 ids sintetizados podem **colidir** (F70) |
| RF-03 | `service` = primeira *tag* → 1.º segmento → `"api"` | Must | A68 |
| RF-04 | `wire.http` com método, caminho e `query` | Must | `query: !hasBody` (R161) |
| RF-05 | `pathValue` com substituição de `{param}` | Must | `encodeURIComponent`; 🟡 parâmetro em falta ⇒ **caminho mutilado** (F71) |
| RF-06 | `deref` de `$ref` até 10 níveis | Must | Só `#/components/schemas/…` |
| RF-07 | `compileValidator(schema, resolve)` | Must | Devolve `(values) => errors`, sem código gerado |
| RF-08 | Ordem de verificação por campo | Must | tipo → comprimento → email → pattern → min/max → enum (R167) |
| RF-09 | `safePattern` com portão anti-ReDoS e cache | Must | 🔴 **três formas exponenciais passam** (F67) |
| RF-10 | `openapiClient(doc, transport).call(id, req, ctx)` | Must | Sobre **qualquer** adaptador da porta |
| RF-11 | `method(id)` lança; `validator(id)` devolve vazio | Should | 🟡 **falso para `toString`/`constructor`** (F113) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Sem `eval`, sem passo de compilação | `openapi.ts:1-4` | 🟢 |
| Segurança | 🔴 **ReDoS: padrões de um `openapi.json` de terceiros congelam o separador** | `schema.ts:40-56` (F67, medido) | 🟢 |
| Segurança | 🟡 **Chaves de protótipo furam `method`/`validator`** | `openapi.ts:108-116` (F113, medido) | 🟢 |
| Correcção | 🟡 **`required` fora de `properties` nunca é exigido** | `schema.ts:107-112` (F68) | 🟢 |
| Correcção | 🟡 **`allOf`/`oneOf`/`anyOf` ⇒ valida zero, sem aviso** | `schema.ts:9-23` (F69) | 🟢 |
| Correcção | 🟡 **Ids sintetizados colidem; a última operação ganha** | `openapi.ts:35-44`, `:96` (F70) | 🟢 |
| Memória | 🟡 **`reCache` é global ao módulo e sem tecto** | `schema.ts:42` (F72) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um documento com GET e POST no mesmo caminho
Quando se chama openapi(doc)
Então o GET é idempotente e leva query, o POST não é e leva corpo

Dado uma operação sem operationId
Quando se sintetiza o id
Então é <verbo><SegmentosCapitalizados>
E 🟡 hoje /users/{id} e /users/id colidem (F70)

Dado o caminho /users/{id} e req.id = "a b"
Quando se resolve o caminho
Então vem /users/a%20b

Dado o caminho /users/{id} sem req.id
Quando se resolve
Então 🟡 hoje vem /users/ , sem erro (F71)

Dado um corpo com application/json e outro formato
Quando se escolhe o esquema
Então prefere application/json

Dado um parâmetro de header
Quando se compõe o esquema
Então é ignorado

Dado um campo obrigatório com valor ""
Quando se valida
Então o erro é "is required"

Dado um campo que falha o tipo e o enum
Quando se valida
Então há uma só mensagem, a primeira

Dado o pattern "(a+)+$"
Quando se compila
Então é tratado como sem pattern

Dado o pattern "((a+))+$" com 26 caracteres de entrada
Quando se valida
Então 🔴 hoje não termina (F67)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Descritores e `wire.http` (RF-01…RF-04) | **Must** | É o pacote |
| Validador sem `eval` (RF-07) | **Must** | É a tese e o princípio P3 |
| Portão anti-ReDoS eficaz (RF-09) | **Must** | 🔴 hoje congela o separador |
| Resolução de `$ref` (RF-06) | **Must** | Sem ela quase nada valida |
| `allOf`/`oneOf`/`anyOf` | Should | 🟡 hoje valida **zero** |
| Guarda de chaves de protótipo (RF-11) | Should | 🟡 F113 |
| Validação em profundidade (objectos aninhados) | **Won't** | O âmbito é **uma camada**, declarado (R165) |
| `header` e `cookie` no esquema | **Won't** | Ignorados por desenho (R163) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `openapi.ts:22-44` | verbos, idempotência, síntese de id | 🟢 |
| `openapi.ts:46-72` | `pathValue`, esquema do corpo, parâmetros | 🟢 |
| `openapi.ts:89-116` | montagem, `method`, `validator` | 🟢 |
| `schema.ts:26-64` | `deref`, `safePattern` | 🟢 |
| `schema.ts:79-125` | `checkValue`, `compileValidator` | 🟢 |
| `test/*` | 2 ficheiros, 1 auditoria | 🟢 |

## Referências

`code-analysis.md` cap. 13 (R159–R169, F67–F72, A68–A71) e cap. 19 (F113) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) §7 ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) · [ADR 0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) ·
`_reversa_sdd/forms/` · `openapi/legacy-mapping.md`
