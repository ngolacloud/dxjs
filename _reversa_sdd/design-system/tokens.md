# Tokens — dxjs

> Todos os tokens de `packages/ui/ui.css`, o valor em cada tema, e **quantas vezes cada um é
> usado** no próprio ficheiro. Extraído por varrimento, não à mão.
> 🟢 valor literal · 🟡 alias ou nunca usado · 🔴 referenciado e não definido

**87 tokens definidos no `:root`.** Os do tema escuro não são tokens novos: são os mesmos nomes
com outro valor. Um traço (—) na coluna escura significa que o tema claro vale nos dois.

A coluna **Usos** conta `var(--token)` no ficheiro inteiro. Um token com **0** usos existe no
contrato público e não é exercitado por nenhum componente — logo nenhum teste o cobre.


## Rampa neutra

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-gray-50` | `#f8fafc` | `#0f172a` | 5 |
| `--dx-gray-100` | `#f1f5f9` | `#111827` | 10 |
| `--dx-gray-200` | `#e5e8ee` | `#1f2937` | 9 |
| `--dx-gray-300` | `#cbd5e1` | `#334155` | 16 |
| `--dx-gray-400` | `#94a3b8` | `#475569` | 9 |
| `--dx-gray-500` | `#64748b` | `#94a3b8` | 2 |
| `--dx-gray-600` | `#475569` | `#cbd5e1` | 1 |
| `--dx-gray-700` | `#334155` | `#e2e8f0` | 2 |
| `--dx-gray-800` | `#1e293b` | — | 0 🟡 |
| `--dx-gray-900` | `#0f172a` | `#f1f5f9` | 5 |

## Superfície e tinta

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-bg` | `gray-100` | `#0b1120` | 1 |
| `--dx-panel` | `#ffffff` | `#111827` | 75 |
| `--dx-panel-2` | `gray-50` | `#0f1626` | 44 |
| `--dx-ink` | `gray-900` | `#e5e7eb` | 75 |
| `--dx-ink-2` | `gray-700` | `#cbd5e1` | 32 |
| `--dx-mut` | `#5b6b7f` | `#94a3b8` | 112 |
| `--dx-line` | `gray-200` | `#1f2937` | 108 |
| `--dx-line2` | `gray-100` | `#172033` | 21 |

## Marca e acção

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-accent` | `#2563eb` | `#3b82f6` | 104 |
| `--dx-accent-ink` | `#ffffff` | — | 6 |
| `--dx-accent-hover` | `#1d4ed8` | `#60a5fa` | 7 |
| `--dx-accent-weak` | `#eff4fe` | `#16233f` | 27 |
| `--dx-primary` | `gray-900` | `#f1f5f9` | 2 |
| `--dx-primary-ink` | `#ffffff` | `#0b1120` | 1 |
| `--dx-primary-hover` | `gray-700` | `#e2e8f0` | 2 |

## Estado

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-pos` | `#15803d` | `#16a34a` | 26 |
| `--dx-pos-weak` | `#f0fdf4` | `#0e2a1c` | 4 |
| `--dx-neg` | `#b91c1c` | `#dc2626` | 46 |
| `--dx-neg-hover` | `#991b1b` | `#b91c1c` | 2 |
| `--dx-neg-weak` | `#fef2f2` | `#2a1515` | 8 |
| `--dx-warn` | `#b45309` | `#d97706` | 28 |
| `--dx-warn-weak` | `#fffbeb` | `#2a2110` | 5 |
| `--dx-info` | `#0e7490` | `#0891b2` | 19 |
| `--dx-info-weak` | `#ecfeff` | `#0c2730` | 4 |

## Superfície escura

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-side` | `#0b1220` | `#060a14` | 1 |
| `--dx-side-ink` | `#cbd5e1` | — | 1 |
| `--dx-side-ink-dim` | `#7c8aa3` | — | 0 🟡 |
| `--dx-side-active` | `#1e293b` | — | 1 |
| `--dx-side-hover` | `#121c2e` | `#0e1830` | 0 🟡 |

## Navegação

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-nav-bg` | `panel` | — | 1 |
| `--dx-nav-ink` | `ink-2` | — | 2 |
| `--dx-nav-ink-dim` | `mut` | — | 1 |
| `--dx-nav-ink-strong` | `ink` | — | 3 |
| `--dx-nav-active` | `gray-100` | — | 1 |
| `--dx-nav-hover` | `gray-50` | — | 1 |
| `--dx-nav-line` | `line` | — | 1 |

## Foco

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-ring` | `color-mix(in srgb, var(--dx-accent) 45%, transparent)` | — | 41 |

## Raio

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-radius-sm` | `7px` | — | 37 |
| `--dx-radius` | `10px` | — | 49 |
| `--dx-radius-lg` | `14px` | — | 17 |
| `--dx-radius-full` | `999px` | — | 24 |

## Sombra

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-shadow-sm` | `0 1px 2px rgba(15, 23, 42, .04)` | `0 1px 2px rgba(0, 0, 0, .3)` | 15 |
| `--dx-shadow` | `0 1px 2px rgba(15, 23, 42, .04), 0 1px 3px rgba(15, 23, 42, .06)` | `0 1px 2px rgba(0, 0, 0, .3), 0 2px 6px rgba(0, 0, 0, .3)` | 3 |
| `--dx-shadow-md` | `0 4px 12px rgba(15, 23, 42, .08), 0 2px 4px rgba(15, 23, 42, .04)` | `0 4px 14px rgba(0, 0, 0, .4)` | 8 |
| `--dx-shadow-lg` | `0 12px 32px rgba(15, 23, 42, .14), 0 4px 8px rgba(15, 23, 42, .06)` | `0 14px 40px rgba(0, 0, 0, .5)` | 15 |

## Tipo

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-font` | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | — | 15 |
| `--dx-mono` | `ui-monospace, "SF Mono", Menlo, monospace` | — | 9 |

## Escala de tipo

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-text-xs` | `12px` | — | 50 |
| `--dx-text-sm` | `13px` | — | 39 |
| `--dx-text-md` | `14px` | — | 50 |
| `--dx-text-lg` | `15.5px` | — | 13 |
| `--dx-text-xl` | `18px` | — | 2 |
| `--dx-text-2xl` | `22px` | — | 4 |
| `--dx-text-3xl` | `28px` | — | 0 🟡 |
| `--dx-text-4xl` | `36px` | — | 0 🟡 |

## Entrelinha

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-leading-tight` | `1.25` | — | 4 |
| `--dx-leading-normal` | `1.6` | — | 8 |

## Peso

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-weight-normal` | `400` | — | 0 🟡 |
| `--dx-weight-medium` | `500` | — | 19 |
| `--dx-weight-semibold` | `600` | — | 19 |
| `--dx-weight-bold` | `700` | — | 1 |

## Espaçamento

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-space-1` | `4px` | — | 31 |
| `--dx-space-2` | `8px` | — | 76 |
| `--dx-space-3` | `12px` | — | 66 |
| `--dx-space-4` | `16px` | — | 40 |
| `--dx-space-5` | `20px` | — | 16 |
| `--dx-space-6` | `24px` | — | 12 |
| `--dx-space-7` | `32px` | — | 1 |
| `--dx-space-8` | `48px` | — | 0 🟡 |

## Controlo

| Token | Claro | Escuro | Usos |
|---|---|---|---:|
| `--dx-ctl-h` | `34px` | — | 20 |
| `--dx-ctl-pad-x` | `13px` | — | 8 |
| `--dx-ctl-fs` | `text-md` | — | 13 |
| `--dx-ctl-h-sm` | `30px` | — | 1 |
| `--dx-ctl-h-md` | `34px` | — | 2 |
| `--dx-ctl-pad-sm` | `0 10px` | — | 1 |
| `--dx-ctl-pad-md` | `0 12px` | — | 2 |

---

## Tokens de personalização, escritos em execução

Dezoito nomes `--dx-*` são **usados no CSS e nunca definidos** lá. Dezassete são escritos por
JavaScript com `element.style.setProperty()` — é o único sítio onde o kit toca em estilo
inline, e tem autorização expressa: o teste `TT-17` permite-o só no CSSOM. 🟢

| Variável | Escrita por | Fallback |
|---|---|---|
| `--dx-band-w`, `--dx-band-x` | `gantt.ts` | sim |
| `--dx-cm-x`, `--dx-cm-y` | `popover.ts` | sim |
| `--dx-ev-height`, `--dx-ev-top`, `--dx-now-top` | `planner.ts` | sim |
| `--dx-grid-cols`, `--dx-grid-min`, `--dx-split` | `layout.ts` | sim |
| `--dx-img-ratio` | `media.ts` | sim |
| `--dx-pull`, `--dx-swipe`, `--dx-wheel-i`, `--dx-wheel-visible` | `touch.ts` | sim |
| `--dx-tree-depth` | `tree.ts` | sim |
| `--dx-tick-pct` | `numinputs.ts` | **não** 🟡 |
| `--dx-dl-term-w` | **ninguém** | sim (`9.5rem`) |

Duas notas, as duas medidas:

**`--dx-dl-term-w` não é um token morto.** 🟢 É usado em
`grid-template-columns: minmax(0, var(--dx-dl-term-w, 9.5rem)) 1fr` com fallback, e nenhum
código do kit lhe toca. É um **ponto de personalização para quem consome o kit**: quem quiser
outra largura de termo na `descriptionList` define-o. Levantei-o como suspeita de token
referenciado e não definido (🔴) e **refutei-o ao ver o fallback**.

**`--dx-tick-pct` é o único sem fallback.** 🟡 Se o `numinputs.ts` não correr — SSR antes da
hidratação, ou um erro a meio — a propriedade que o usa fica inválida e o traço da escala não
desenha. Os outros dezasseis degradam-se para um valor razoável; este desaparece.

## Tokens definidos e nunca usados

Sete, todos no contrato público e nenhum exercitado: 🟡

`--dx-gray-800` · `--dx-side-hover` · `--dx-side-ink-dim` · `--dx-space-8` · `--dx-text-3xl` ·
`--dx-text-4xl` · `--dx-weight-normal`

Não é dívida urgente — fazem a escala parecer completa a quem a lê. Mas **nenhum teste de
contraste os cobre**, porque o teste extrai os pares de texto que os componentes usam.

## Onde o sistema é consistente, e onde não é

| Dimensão | Tokenizada? | Verificada por teste? |
|---|---|---|
| Cor | ✅ 46 tokens, dois temas | ✅ `contrast.test.ts` lê o `ui.css` |
| Tipo | ✅ 14 tokens | ❌ |
| Espaçamento | ✅ 8 tokens | ❌ |
| Raio | ✅ 4 tokens | ❌ |
| Sombra | ✅ 4 tokens, dois temas | ❌ |
| Altura de controlo | ✅ 6 níveis | ❌ — e **F149**: o nível `md` tem dois valores |
| **Pontos de corte** | ❌ seis valores à mão | ❌ — `480px` e `30rem` são o mesmo em dois formatos |
| **Transições** | ❌ sete padrões soltos | ❌ — três durações para a mesma família |
| **`z-index`** | ❌ dez valores à mão | ❌ |

**A cor é a única dimensão com portão.** E não é coincidência: é a única que já tinha falhado
(ADR [0014](../adrs/0014-contraste-medido-por-teste.md), commit `6fad4fb`). O sistema de design
está bem tokenizado onde doeu, e por tokenizar onde ainda não doeu.
