# `logs` — `@dxjs/logs`

> **Unit:** módulo `logs` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «Only the visible window is rendered — it reuses @dxjs/ui's virtualList — so a viewer with
> **tens of thousands of lines** keeps a handful of DOM nodes.» 🟢 `index.ts:4-6`

A promessa da **renderização** cumpre-se e está provada por teste (5000 linhas, menos de 60
nós no DOM). A promessa que fica por cumprir é a outra metade do problema: **pôr** lá as
dezenas de milhares de linhas. 🟢

`packages/logs` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (4 testes) · depende de
`@dxjs/core`, `@dxjs/dom` e `@dxjs/ui` · nenhum pacote o importa, mas o
`examples/cloud-shell` usa-o. 🟢

## Responsabilidades

- Ingerir linhas de várias fontes e fundi-las em ordem cronológica. 🟢
- Limitar a um anel com tecto. 🟢
- Filtrar por nível mínimo, fontes activas e texto. 🟢
- Renderizar só a janela visível, delegando no `virtualList`. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R269 | **Quatro níveis com ordem:** `debug` 0 · `info` 1 · `warn` 2 · `error` 3 | 🟢 |
| R270 | **O filtro de nível é «a partir de»** (`>=`), não igualdade | 🟢 |
| R271 | **Lista de fontes vazia significa «todas»:** o `setSources` converte `[]` e `null` em `null` | 🟢 |
| R272 | **A consulta é aparada e insensível a maiúsculas**, por subcadeia | 🟢 |
| R273 | **Dois modos de ordem:** `time` ordena por `ts` entre fontes; `arrival` mantém a ordem de chegada | 🟢 |
| R274 | **O anel corta as mais antigas**, com tecto por omissão de 10 000 | 🟢 |
| R275 | **Valores por omissão da vista:** linha de 22 px, janela de 480 px | 🟢 |
| R276 | **`clear()` esvazia as linhas e não toca nos filtros** | 🟢 |
| R277 | **O texto passa pelo sink seguro** (`textContent`) e o aspecto é só classes | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createLogStore({maxLines?, order?})` | Must | Omissões: 10 000 e `time` |
| RF-02 | `append(linha \| lote)` | Must | 🔴 **hoje é quadrático** (F136) |
| RF-03 | Fusão por `ts` no modo `time` | Must | Fontes sem coordenação entre si |
| RF-04 | Anel com tecto | Must | Corta as mais antigas (R274) |
| RF-05 | `sources()` | Must | 🟡 **devolve as fontes ainda no anel, não «as vistas até agora»** (F138) |
| RF-06 | Filtro composto | Must | Nível ⇒ fontes ⇒ texto, o mais barato primeiro |
| RF-07 | Nível desconhecido | Must | 🔴 **hoje desaparece em silêncio** (F137) |
| RF-08 | `view()` pelo `virtualList` | Must | 5000 linhas ⇒ menos de 60 nós |
| RF-09 | `clear()`, `setLevel`, `setSources`, `setQuery` | Must | R271, R272, R276 |
| RF-10 | Seguimento automático do fim | Should | 🟡 **não existe** (F141) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Performance | Virtualização cumprida: poucos nós para muitas linhas | `index.ts:93-104` | 🟢 teste |
| Performance | 🔴 **Ingestão quadrática: 8000 linhas ⇒ 1757 ms (`time`) / 499 ms (`arrival`)** | `index.ts:69-72` (F136, medido) | 🟢 |
| Correcção | 🔴 **`fatal` e `trace` somem: `RANK[nível]` é `undefined` e `undefined >= min` é falso** | `index.ts:14`, `:87` (F137, medido) | 🟢 |
| Correcção | 🟡 **`sources()` perde uma fonte silenciosa quando o anel roda** | `index.ts:75-79` (F138, medido) | 🟢 |
| Correcção | 🟡 **Chave da lista virtual é o índice: o `LogLine` não tem identidade** | `index.ts:98`, `:16-21` (F139) | 🟢 |
| Correcção | 🟡 **Ramo morto:** `active.size === 0` nunca é verdade | `index.ts:88` vs `:111` (F140) | 🟢 |
| UX | 🟡 **Sem seguimento automático** — o mesmo buraco do F120 do `terminal`, no mesmo exemplo | varrimento (F141) | 🟢 medido |
| Segurança | Texto por `textContent`, aspecto só por classes | `index.ts:99-103` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado linhas de duas fontes com timestamps intercalados
Quando se faz append no modo time
Então saem por ordem cronológica

Dado minLevel warn
Quando se lê lines()
Então ficam warn e error (filtro "a partir de")

Dado uma lista de fontes vazia
Quando se aplica
Então significa todas

Dado uma consulta com espaços e maiúsculas
Quando se filtra
Então é aparada e insensível a maiúsculas

Dado maxLines 3 e mais linhas
Quando se faz append
Então ficam as 3 mais recentes

Dado 5000 linhas
Quando se renderiza
Então o DOM tem menos de 60 nós e a primeira linha é a log 0

Dado uma linha com nível "fatal"
Quando se lê lines()
Então 🔴 hoje desaparece (F137)

Dado 8000 linhas uma a uma
Quando se ingerem
Então 🔴 hoje custa 1757 ms no modo por omissão (F136)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Ingestão com custo linear (RF-02) | **Must** | 🔴 o cabeçalho promete dezenas de milhares |
| Nível desconhecido tratado (RF-07) | **Must** | 🔴 `fatal` é a linha mais importante que o sistema emite |
| Filtros e anel (RF-04, RF-06) | **Must** | É o pacote |
| Virtualização (RF-08) | **Must** | Já cumprida e provada |
| `sources()` com a semântica prometida (RF-05) | Should | 🟡 o comentário promete a certa |
| Seguimento do fim (RF-10) | Should | 🟡 esperado por omissão num visualizador ao vivo |
| Identidade da linha (F139) | Could | 🟡 é lacuna do **tipo**, não do código |
| Realce de sintaxe, consultas estruturadas | **Won't** | Não existem |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:13-21` | `RANK`, tipo `LogLine` | 🟡 **sem nível desconhecido** |
| `index.ts:66-73` | `append`, fusão, anel | 🟡 **o teste do anel usa 10 linhas** |
| `index.ts:75-79` | `sources` | 🟡 |
| `index.ts:81-91` | filtro composto | 🟢 teste |
| `index.ts:93-104` | `view()` e `virtualList` | 🟢 teste (5000 linhas) |
| `index.ts:107-116` | *setters* e `clear` | 🟡 |

**Não coberto:** o custo da ingestão (F136) · nível fora dos quatro (F137) · perda de fontes
pelo anel (F138) · `order: "arrival"` · `clear()` · `setSources(null)` depois de um conjunto ·
e o seguimento da saída (F141). 🟢

## Referências

`code-analysis.md` cap. 23 (R269–R277, F136–F141, A104–A106) ·
`_reversa_sdd/ui/` (o `virtualList`) · `_reversa_sdd/terminal/` (F120 é o mesmo buraco) ·
`_reversa_sdd/k8s/` (a guarda L7 que aqui falta) · `logs/legacy-mapping.md`
