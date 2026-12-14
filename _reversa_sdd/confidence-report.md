# Relatório de Confiança — dxjs

> Gerado pelo Revisor em **2026-12-14** · Nível: **Detalhado** · Granularidade: **por módulo de código**
> Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Como estes números foram obtidos

Duas medidas, porque uma só engana:

1. **Marcas por artefacto** — contagem das marcas 🟢/🟡/🔴 nos 113 ficheiros. É o número que o
   template pede, mas **conta menções, não afirmações distintas**: um mesmo achado 🔴 aparece
   no `requirements.md`, no `design.md` e no `tasks.md` da mesma unit, por desenho, e isso
   baixa a percentagem de uma unit bem documentada.
2. **Regras e achados distintos** — as **285 regras de negócio** e os **146 achados** extraídos
   do código, contados uma vez cada. É a medida honesta da cobertura, e está mais abaixo.

---

## Resumo Geral (marcas)

| Nível | Quantidade | Percentual |
|---|---:|---:|
| 🟢 CONFIRMADO | 2 748 | 66% |
| 🟡 INFERIDO | 818 | 20% |
| 🔴 LACUNA | 581 | 14% |
| **Total** | **4 147** | 100% |

**Confiança geral: 76%** (🟢 + metade dos 🟡)

## Resumo Geral (afirmações distintas)

| Item | Quantidade | 🟢 | 🟡 | 🔴 |
|---|---:|---:|---:|---:|
| **Regras de negócio** (R1–R285) | 285 | **285** | 0 | 0 |
| **Achados** (F1–F150) | 150 | — | 111 | **39** |
| **Hipóteses minhas refutadas por medição** | 10 | 10 | — | — |
| **Lacunas de documentação** (D-L, M-L, P-L, I-L, DP-L, SI-L) | 20 | — | 20 | — |

**Todas as 285 regras têm ficheiro e linha.** Nenhuma é inferência. 🟢

---

## Por unit

| Unit | 🟢 | 🟡 | 🔴 | Total | Confiança |
|---|---:|---:|---:|---:|---:|
| `core` | 74 | 10 | 6 | 90 | **88%** |
| `transport` | 123 | 17 | 10 | 150 | **88%** |
| `dom` | 86 | 8 | 10 | 104 | **87%** |
| `component` | 76 | 11 | 10 | 97 | **84%** |
| `ui` | 115 | 17 | 16 | 148 | **83%** |
| `server` | 111 | 11 | 23 | 145 | **80%** |
| `stream` | 66 | 26 | 8 | 100 | **79%** |
| `soap` | 53 | 19 | 12 | 84 | **74%** |
| `dev` | 74 | 14 | 22 | 110 | **74%** |
| `edge` | 69 | 21 | 19 | 109 | **73%** |
| `charts` | 53 | 42 | 8 | 103 | **72%** |
| `canvas` | 60 | 28 | 17 | 105 | **70%** |
| `shell` | 54 | 34 | 14 | 102 | **70%** |
| `terminal` | 52 | 29 | 17 | 98 | **68%** |
| `query` | 80 | 52 | 25 | 157 | **68%** |
| `openapi` | 52 | 38 | 17 | 107 | **66%** |
| `jsx` | 54 | 28 | 23 | 105 | **65%** |
| `proto` | 41 | 32 | 16 | 89 | **64%** |
| `devtools` | 46 | 31 | 20 | 97 | **63%** |
| `k8s` | 46 | 31 | 22 | 99 | **62%** |
| `forms` | 47 | 28 | 24 | 99 | **62%** |
| `i18n` | 45 | 25 | 24 | 94 | **61%** |
| `logs` | 43 | 30 | 24 | 97 | **60%** |
| `seiva` | 51 | 33 | 32 | 116 | **58%** |

**Leitura:** a ordem **não** é «qualidade da spec» — é **densidade de achados por linha de
código**. O `core` e o `transport` estão no topo porque são os mais testados do monorepo; o
`seiva` está em último porque tem 236 linhas e **oito** achados, três deles críticos. Uma unit
com poucos 🔴 não foi melhor documentada: tem menos problemas.

## Por artefacto global

| Artefacto | Confiança | Nota |
|---|---|---|
| `code-analysis.md` | 🟢 | 285 regras e 146 achados, todos com localização |
| `domain.md` | 🟢 com 4 🔴 | Sem modelo de autorização — medido, não inferido |
| `state-machines.md` | 🟡 nos nomes | 3 das 9 máquinas não têm enum no código; os nomes são meus |
| `permissions.md` | 🟢 | Matriz por actor com o portão que decide cada recusa; 4 🔴 |
| `architecture.md` | 🟢 | Dívida técnica em 4 grupos, com medições |
| `c4-context/containers/components.md` | 🟢 | Nível 1–3; contentores que **não** existem também listados |
| `integrations.md` | 🟢 com 4 🔴 | 8 protocolos, 5 serviços |
| `deployment.md` | 🟢 | Não há infra: documenta o pipeline (medido) |
| `adrs/` (15 ADRs + índice) | 🟢 | Cada um ancorado numa mensagem de commit citada |
| `traceability/spec-impact-matrix.md` | 🟢 | Alcance transitivo calculado dos 24 `package.json` |
| `traceability/code-spec-matrix.md` | 🟢 | 105 ficheiros, 15 294 linhas, 118 testes |
| `user-stories/` (6 fluxos) | 🟢 | Cada critério remete para uma regra ou achado medido |

---

## Lacunas pendentes 🔴

**39** perguntas em aberto, inventariadas em [`gaps.md`](gaps.md) e formuladas em
[`questions.md`](questions.md). Nenhuma foi respondida: a extracção correu durante a noite, a
pedido do dono, e a validação ficou para a manhã.

Distribuição: **15 críticas** · 23 moderadas · 1 cosmética · 1 de domínio · mais 20 lacunas de
documentação.

O **F148** aparece em primeiro lugar na tabela abaixo mas **não conta** para estas 39: não é
pergunta nenhuma, é um defeito medido, com causa isolada e correcção escrita.

As seis que importam primeiro — e repare que só a primeira falha de forma visível:

| # | Unit | Lacuna | Pergunta |
|---|---|---|---|
| 1 | `ui` | **F148** — modal, drawer e paleta prendem quem navega por teclado | não é pergunta: defeito medido |
| 2 | `forms` | F130 — a forma submete dados que o esquema reprovou | `questions.md#a1` |
| 3 | `seiva` | F90 — um *bug* é marcado como seguro de repetir | `questions.md#a2` |
| 4 | `seiva` | F91 — a stream morre e a UI continua convencida de estar fresca | `questions.md#a3` |
| 5 | `i18n` | F143 — números noutra convenção num ecrã que parece traduzido | `questions.md#a4` |
| 6 | `query` | F98 — `clear()` no *logout* deixa dados do utilizador anterior | `questions.md#a5` |

---

## Recomendações

- [ ] **`ui` — F148, o único defeito que o utilizador final sente directamente.** Três overlays
      prendem quem navega por teclado. A correcção é pequena e o teste que falta está escrito em
      [`ui/tasks.md`](ui/tasks.md) (TT-19, TT-20, TT-22). **A forma da correcção já não está em
      aberto:** o dono decidiu a 2026-12-14 que o foco vai para o primeiro elemento focável do
      painel. Nada aqui espera por resposta — só por código.
- [ ] **`seiva` (3 críticas em 236 linhas)** — é o pacote com pior relação defeito/linha e é o
      perfil do *backend* real. **F89 primeiro, e corrigir o teste antes do código:** o teste
      actual prova uma forma de `GrpcError` que nenhum adaptador do repo produz.
- [ ] **`forms` + `i18n`** — as duas juntas são o fluxo F5 (submeter dados validados), e num
      formulário de facturação em Kwanzas o F143 é um erro de três ordens de grandeza.
- [ ] **`edge`** — o **F42 anula o ADR 0011** no caminho que o `@dxjs/dev` usa. Vale decidir se
      o ADR se corrige ou se o `nodeListener` se corrige.
- [ ] **`logs`, `terminal`, `devtools`** — três O(n²) medidos no mesmo sítio: a ingestão. Todos
      com remédio barato e conhecido.
- [ ] **Portões** — `npm run check` nunca compila um `.tsx`, e `test:csp`, `test:hmr` e
      `typecheck:consumer` ficam de fora. Os portões que apanhariam uma regressão de integração
      são os que não correm por omissão (F87).
- [ ] **Cobertura cega** — o padrão repete-se em sete units: `mountChart`, `prefetch`, `clear`,
      `dispose`, `formatValue` e o laço reactivo do `charts` **não têm um único teste**, e
      quatro dos cinco defeitos do `jsx` estão a uma asserção de distância. A cobertura mede o
      que funciona.

---

## Histórico de reclassificações

| De | Para | Afirmação | Evidência |
|---|---|---|---|
| — | 🟡 **novo** | **F149** — «md» por omissão (34px) ≠ `.dx-sz-md` (32px), apesar de dois comentários dizerem que são iguais | Medido num botão real pelo Design System |
| — | 🟡 **novo** | **F150** — `--dx-tick-pct` é a única variável de execução sem fallback | Varrimento das 18 variáveis escritas por `setProperty()` |
| — | 🔴 **novo** | **F148** — Escape não fecha o `modal`, o `drawer` nem a `commandPalette` do `@dxjs/ui` | **Medido ao vivo** pelo Visor em Chromium 158: fundo fecha, Escape não; com o foco dentro, fecha |
| — | 🟡 **novo** | **F147** — `@dxjs/edge` declara `@dxjs/core` e **nunca o importa** | `package.json` vs `src/`, `test/`, `dist/index.js` — zero ocorrências (medido na revisão) |
| 🟡 | 🟡 **alargado** | **F96** — não é só o `@dxjs/query`: **duas** das três dependências declaradas do `@dxjs/seiva` desaparecem na compilação | `error.ts:7` (`import type`), `dist/index.js` sem `transport` |
| ? | 🟡 | **F9, F10, F11** — três achados do `ui`/`dom` estavam sem marcador de severidade | Lidos e classificados: são **assimetrias documentadas, não defeitos** |
| 🔴 (hipótese) | 🟢 | Colisão de `seq` no SSE depois de reconexão (`terminal`) | **Refutada:** o `signal` do `LiveSource` nunca volta ao `initial` (`sse.ts:139-153`) |
| 🔴 (hipótese) | 🟢 | Ciclo de auto-disparo nos mutadores do `canvas` | **Refutada:** um efeito que chama `addNode` correu uma só vez |
| 🔴 (hipótese) | 🟢 | Chaves de protótipo no `i18n` e no caminho de rotas do `edge` | **Refutada:** a guarda `typeof === "object"` e a barra inicial fecham-nas |
| 🔴 (hipótese) | 🟢 | A pesquisa do topo da console Delonix não filtra nada | **Refutada:** `onInput` é opcional (`index.ts:88`) e o exemplo não o ligou de propósito; quem filtra é outro campo |
| 🔴 (hipótese) | 🟢 | A ficha **Running** da console não filtra a tabela | **Refutada:** filtra; a contagem de linhas não mudou por causa da paginação |
| 🔴 (hipótese) | 🟢 | A tabela do painel está cortada e perde a coluna MEMORY | **Refutada:** `.dx-tbl-wrap` do kit tem `overflow-x: auto`; 845 px de tabela em 522 px de contentor, tudo alcançável |
| 🔴 (hipótese) | 🟢 | `cdn/dxjs.css` serve a paleta anterior à correcção WCAG AA | **Refutada:** é gerado por `scripts/build.mjs:86` e está no `.gitignore` — a cópia obsoleta é artefacto local desta máquina |
| 🔴 (hipótese) | 🟢 | `--dx-dl-term-w` é referenciado e nunca definido | **Refutada:** tem fallback `9.5rem` e é ponto de personalização do consumidor |
| 🔴 (hipótese) | 🟢 | As 18 variáveis `--dx-*` sem definição no CSS seriam tokens mortos | **Refutada:** 17 são escritas por JS com `setProperty()`, declaradas e cobertas pelo `TT-17` |
| 🔴 (hipótese) | 🟢 | Atributos `style=""` no DOM violariam a CSP estrita | **Refutada:** `querySelectorAll('[style]')` devolve **0**, e **zero violações de CSP** sob interacção real |

**Nenhuma reclassificação para baixo.** Não encontrei nenhuma afirmação 🟢 nas specs que o
código contradiga.

## Os dois agentes independentes correram depois desta revisão

Os números acima são da revisão por leitura. O **Visor** e o **Design System** correram a
seguir, contra as aplicações de prova num browser real e contra o CSS, e mudaram o saldo:

| Agente | Achados novos | Hipóteses refutadas |
|---|---|---|
| **Visor** | **F148** 🔴 | 4 |
| **Design System** | **F149** 🟡, **F150** 🟡 | 3 |

Tudo incorporado nas tabelas desta página, em [`ui/inventory.md`](ui/inventory.md) e em
[`design-system/design-system.md`](design-system/design-system.md).

Vale a pena registar o que isso diz do método: **a leitura de 15 294 linhas não apanhou o F148,
e dez minutos de browser apanharam-no.** Os seis testes de Escape do pacote passam porque
disparam o evento onde ele nunca nasce. E das sete hipóteses que os dois agentes levantaram,
**sete caíram à medição** — incluindo uma que, a ter ficado, teria acusado o projecto de servir
pelo CDN uma paleta que falha o WCAG AA.

## Verificações mecânicas desta revisão

| Verificação | Resultado |
|---|---|
| As 24 units têm os 3 ficheiros canónicos | ✅ 24/24 |
| `legacy-mapping.md` do Arqueólogo preservado | ✅ 24/24, nenhum reescrito |
| Ficheiros vazios em `_reversa_sdd/` | ✅ nenhum |
| Regras R1–R285 citadas nas units, sem duplicados | ✅ 285/285, zero colisões |
| Achados F1–F150 com linha de tabela | ✅ 150/150, sem buracos na numeração, severidade em todas |
| Ligações para `adrs/` resolvem | ✅ (3 ligações partidas corrigidas) |
| Dependências declaradas vs importações reais nos 24 `package.json` | ⚠️ **1 nova** (F147) e **1 alargada** (F96) |
| `state.json` e `context/modules.json` parseiam | ✅ |
| Ficheiros do projecto legado alterados | ✅ **zero** — só `.reversa/` e `_reversa_sdd/` |

## Revisão cruzada

Não realizada: **o plugin do Codex não está activo nesta sessão**, por isso o passo não chegou a
ser oferecido, conforme a regra do Revisor. A revisão foi feita por mim, com as verificações
mecânicas acima.
