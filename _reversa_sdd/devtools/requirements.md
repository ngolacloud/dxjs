# `devtools` — `@dxjs/devtools`

> **Unit:** módulo `devtools` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «Dev-only: installing an inspector is what makes @dxjs/core allocate inspect handles;
> **without devtools the core hot path is a single null check**.» 🟢 `index.ts:7-8`

Duas peças: um captador do grafo reactivo (`createDevtools`) e um painel que o mostra,
**escrito no próprio dxjs**. A ferramenta de inspecção ser ela própria uma aplicação dxjs é
a melhor prova de usabilidade que um kit pode dar — e é também a origem do problema da
auto-observação. 🟢

`packages/devtools` · **1 ficheiro**, 164 linhas · 2 ficheiros de teste (3 + 2 testes) ·
depende de `@dxjs/core` e `@dxjs/dom` · **ninguém o usa**: nenhum pacote, nenhum exemplo,
nenhum e2e (só aparece em artefactos construídos das docs). Folha. 🟢 medido

## Responsabilidades

- Capturar criação, actualização, execução e descarte de cada nó do grafo. 🟢
- Publicar um instantâneo reactivo para o painel. 🟢
- Mostrar o grafo numa tabela filtrável, CSP-safe. 🟢
- Repor o caminho de custo zero quando se pára. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R221 | **O custo no núcleo é zero sem devtools:** é a instalação do inspector que faz o `@dxjs/core` alocar os *handles* | 🟢 |
| R222 | **A ordem é de inserção** (o `Map`), não de id nem de tipo | 🟢 |
| R223 | **Os efeitos não têm valor:** `value` fica `undefined` para eles; só sinais e computados o recebem | 🟢 |
| R224 | **`runs` é 0 para um sinal simples** e conta recomputações de computados e efeitos | 🟢 |
| R225 | **Um nó descartado continua na lista** (`disposed: true`); só o `live()` o filtra | 🟢 |
| R226 | **O mapa e o sinal são criados antes do `setInspector`**, deliberadamente, para o captador não se observar a si próprio | 🟢 |
| R227 | **`formatValue` corta aos 48 caracteres** e tem três degraus: `—`, `JSON.stringify`, `String(v)` | 🟢 |
| R228 | **O painel é CSP-safe pelos mesmos sinks do kit:** classes e `@event`, texto escapado | 🟢 |
| R229 | **`stop()` repõe o caminho de custo zero** — e fá-lo **globalmente** | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createDevtools()` ⇒ `{nodes, live, clear, stop}` | Must | Mapa e sinal criados **antes** do `setInspector` (R226) |
| RF-02 | Os quatro eventos do inspector | Must | `onCreate`, `onUpdate`, `onRun`, `onDispose` |
| RF-03 | `nodes()` reactivo | Must | 🔴 **publicação quadrática** (F106) |
| RF-04 | `live()` filtra descartados | Must | R225 |
| RF-05 | `clear()` | Should | Esvazia o mapa e publica — **sem teste** |
| RF-06 | `stop()` repõe o custo zero | Must | 🟡 **global: desliga também o outro inspector** (F108) |
| RF-07 | `devtoolsPanel(dev)` | Must | Tabela com tipo, nome, valor, execuções e estado |
| RF-08 | Filtros por tipo e por descartado | Must | *Chips* com classe activa |
| RF-09 | `formatValue` com três degraus | Must | Corte aos 48; `—`; `String(v)` em circular/`BigInt` |
| RF-10 | `renderPanel` sem auto-observação | Must | Construção **e** renderização dentro de `withoutInspector` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Performance | Custo zero sem inspector | `index.ts:7-8` | 🟢 |
| Performance | 🔴 **O inspector é O(n²): 8000 nós ⇒ 261 ms, 273× o custo sem devtools** | `index.ts:44-46` (F106, medido) | 🟢 |
| Documentação | 🔴 **O comentário público documenta uma chamada que rende código-fonte como texto** | `index.ts:112` (F107, medido) | 🟢 |
| Isolamento | 🟡 **Inspector global de instância única; o `stop()` de um cala o outro** | `index.ts:48`, `:84` (F108, medido) | 🟢 |
| Documentação | 🟡 **«would loop» é falso: não faz ciclo, afoga com 168 nós próprios** | `index.ts:158-161` (F109, medido) | 🟢 |
| Memória | 🟡 **Nada sai do mapa: cada nó segura o seu último valor** | `index.ts:50`, `:70` (F110) | 🟢 |
| Performance | 🟡 **A tabela é reconstruída por inteiro, sem `list()` com chave** | `index.ts:143-152` (F111) | 🟢 |
| Acessibilidade | 🟡 **Botões de filtro sem `type`: dentro de um `<form>` submetem-no** | `index.ts:125-129` (F112) | 🟢 |
| Segurança | CSP-safe pelos sinks do kit | `index.ts:111` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um sinal, um computado e um efeito
Quando se captura o grafo
Então cada um aparece com tipo, nome, valor e contagem de execuções

Dado um sinal simples
Quando se lê runs
Então é 0

Dado um efeito
Quando se lê value
Então é undefined

Dado um nó descartado
Quando se lê nodes() e live()
Então aparece no primeiro com disposed true e não aparece no segundo

Dado stop()
Quando o grafo continua a mudar
Então nada mais é capturado

Dado o painel montado e uma escrita de sinal
Quando a tabela actualiza
Então os valores e as contagens acompanham

Dado um valor circular ou um BigInt
Quando se formata
Então cai em String(v), sem lançar

Dado 8000 nós
Quando se captura
Então 🔴 hoje custa 261 ms, 273× o caminho sem devtools (F106)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Captura dos quatro eventos (RF-01, RF-02) | **Must** | É o pacote |
| Publicação com custo aceitável (RF-03) | **Must** | 🔴 hoje torna inutilizável a aplicação grande, que é onde se liga um inspector |
| Comentário público correcto (RF-07) | **Must** | 🔴 quem o segue vê código-fonte no ecrã |
| Painel e filtros (RF-07, RF-08) | **Must** | É a interface |
| Sem auto-observação (RF-10) | **Must** | Senão o painel afoga o grafo da aplicação |
| Coexistência de dois inspectores (F108) | Should | O `setInspector` do núcleo é um *slot* único |
| Linha do tempo, gravação, grafo de dependências | **Won't** | Não existem |
| Uso em produção | **Won't** | «Dev-only», por desenho |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:40-74` | `createDevtools`, os 4 eventos, `publish` | 🟢 3 testes |
| `index.ts:77-85` | `live`, `clear`, `stop` | 🟡 `clear` **sem teste** |
| `index.ts:96-105` | `formatValue` | 🟡 **sem teste dos degraus** |
| `index.ts:108-155` | `devtoolsPanel` | 🟢 2 testes |
| `index.ts:158-164` | `renderPanel`, `withoutInspector` | 🟡 |

**Não coberto:** o custo do `publish` (F106) · a chamada do comentário (F107) · duas
instâncias (F108) · montagem sem `withoutInspector` (F109) · retenção de valores (F110) ·
reconstrução da tabela (F111) · `clear()` · e `formatValue` nos degraus (circular, `BigInt`,
corte aos 48). 🟢

## Referências

`code-analysis.md` cap. 18 (R221–R229, F106–F112, A87–A89) ·
[ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) ·
`_reversa_sdd/core/`, `_reversa_sdd/dom/` · `devtools/legacy-mapping.md`
