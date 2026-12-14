# Paleta de cores — dxjs

> Extraída de `packages/ui/ui.css` (2537 linhas) por leitura directa e medida num browser.
> 🟢 valor literal no ficheiro · 🟡 inferido · 🔴 referenciado e não definido

## Como esta paleta funciona

**O tema escuro é uma troca de paleta, não um redesenho.** 🟢 Nenhum componente conhece o tema:
todos leem os mesmos nomes `var(--dx-…)`, e o bloco `:root[data-theme="dark"]` redefine os
valores. É o comentário do próprio ficheiro («dark mode is a palette swap, not a restyle») e
confirma-se na prática: alternei o atributo `data-theme` num browser e a galeria inteira mudou
sem recarregar.

Três camadas, nesta ordem:

1. **Rampa neutra** — dez cinzentos, a única fonte de cinzento do kit.
2. **Tokens semânticos** — superfície, tinta, linha, estado. É o que os componentes usam.
3. **Tokens de componente** — navegação, barra lateral, foco.

Quem muda a marca mexe na camada 2. Quem muda o tom mexe na 1.

## Rampa neutra (slate)

| Token | Claro | Escuro |
|---|---|---|
| `--dx-gray-50` | `#f8fafc` | `#0f172a` |
| `--dx-gray-100` | `#f1f5f9` | `#111827` |
| `--dx-gray-200` | `#e5e8ee` | `#1f2937` |
| `--dx-gray-300` | `#cbd5e1` | `#334155` |
| `--dx-gray-400` | `#94a3b8` | `#475569` |
| `--dx-gray-500` | `#64748b` | `#94a3b8` |
| `--dx-gray-600` | `#475569` | `#cbd5e1` |
| `--dx-gray-700` | `#334155` | `#e2e8f0` |
| `--dx-gray-800` | `#1e293b` | *(sem override)* |
| `--dx-gray-900` | `#0f172a` | `#f1f5f9` |

**A rampa inverte-se, não se reflecte.** 🟢 No claro `gray-500` é `#64748b`; no escuro é
`#94a3b8`, que no claro é o `gray-400`. Os degraus não são simétricos: foram escolhidos para o
contraste resultante, não para a simetria dos números.

**`--dx-gray-800` não tem valor no escuro.** 🟡 É o único da rampa sem override — e também o
único que nenhum componente usa (ver `tokens.md`). Sem efeito observável.

## Superfícies e tinta

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| `--dx-bg` | `gray-100` | `#0b1120` | Fundo da página |
| `--dx-panel` | `#ffffff` | `#111827` | Cartão, painel |
| `--dx-panel-2` | `gray-50` | `#0f1626` | Painel recuado |
| `--dx-ink` | `gray-900` | `#e5e7eb` | Texto principal |
| `--dx-ink-2` | `gray-700` | `#cbd5e1` | Texto secundário |
| `--dx-mut` | `#5b6b7f` | `#94a3b8` | Texto esbatido |
| `--dx-line` | `gray-200` | `#1f2937` | Contorno |
| `--dx-line2` | `gray-100` | `#172033` | Separador ténue |

**`--dx-mut` é o único token com um valor fora da rampa, e o ficheiro diz porquê** 🟢:
`gray-500` sozinho dava **4,34:1** sobre a página, abaixo do mínimo AA de 4,5:1. O valor
escolhido, `#5b6b7f`, mede **4,97:1** sobre a página e **5,45:1** sobre um painel. O comentário
traz os três números — não é uma escolha de gosto, é uma medição.

## Marca e acção

| Token | Claro | Escuro |
|---|---|---|
| `--dx-accent` | `#2563eb` | `#3b82f6` |
| `--dx-accent-hover` | `#1d4ed8` | `#60a5fa` |
| `--dx-accent-weak` | `#eff4fe` | `#16233f` |
| `--dx-accent-ink` | `#ffffff` | — |
| `--dx-primary` | `gray-900` | `#f1f5f9` |
| `--dx-primary-ink` | `#ffffff` | `#0b1120` |
| `--dx-primary-hover` | `gray-700` | `#e2e8f0` |

**A acção principal não é a cor da marca.** 🟢 `--dx-primary` é tinta de alto contraste — preto
no claro, branco no escuro — e o azul fica reservado a ligações e ao anel de foco. O comentário
chama-lhe «the Sentinel look». Vê-se na galeria: o botão **Primary** é branco sobre fundo
escuro, não azul.

## Estados

| Estado | Claro | Escuro | Tinta fraca (claro / escuro) |
|---|---|---|---|
| Positivo | `#15803d` | `#16a34a` | `#f0fdf4` / `#0e2a1c` |
| Negativo | `#b91c1c` | `#dc2626` | `#fef2f2` / `#2a1515` |
| Negativo (hover) | `#991b1b` | `#b91c1c` | — |
| Aviso | `#b45309` | `#d97706` | `#fffbeb` / `#2a2110` |
| Informação | `#0e7490` | `#0891b2` | `#ecfeff` / `#0c2730` |

**O claro usa os tons 700 e o escuro os 600, de propósito** 🟢, e as duas razões estão escritas:

> «the 700 shades, so a badge's 12px text reads on its own tint (4.8:1 or more, WCAG AA) and
> white reads on a filled button (5:1 or more). The 600 shades gave 3.1–4.4:1 on the tints.»
>
> «one shade cannot be both text on the dark tints and a fill under white text.»

É a decisão de paleta mais bem fundamentada do ficheiro: **um tom tem de servir duas funções
opostas — texto sobre tinta clara e fundo sob texto branco — e nenhum tom serve as duas nos
dois temas.** Daí dois conjuntos.

## Superfícies escuras e navegação

| Token | Claro | Escuro | Nota |
|---|---|---|---|
| `--dx-side` | `#0b1220` | `#060a14` | **Fica escuro nos dois temas** (terminal, painéis de código) |
| `--dx-side-ink` | `#cbd5e1` | — | |
| `--dx-side-ink-dim` | `#7c8aa3` | — | |
| `--dx-side-active` | `#1e293b` | — | |
| `--dx-side-hover` | `#121c2e` | `#0e1830` | |
| `--dx-nav-bg` | `panel` | — | **Acompanha o tema** (resolve para `panel`/`ink`) |
| `--dx-nav-ink` | `ink-2` | — | |
| `--dx-nav-active` | `gray-100` | — | |

**Há duas famílias de superfície escura e a distinção é deliberada** 🟢: `--dx-side-*` é escura
nos dois temas (um terminal é escuro mesmo num tema claro); `--dx-nav-*` resolve para tokens
semânticos e por isso **vira com o tema**. Separá-las foi uma decisão, e o comentário di-lo:
«Separate from `--dx-side` so the terminal stays dark.»

As duas vêem-se lado a lado nas capturas: a barra lateral da console Delonix é clara
(`--dx-nav-bg`), a do Cloud Shell é escura.

## Foco

```css
--dx-ring: color-mix(in srgb, var(--dx-accent) 45%, transparent);
```

**O anel de foco deriva do acento por `color-mix()`** 🟢 — muda a marca e o anel acompanha, sem
tocar em mais nada. Depende de `color-mix()`, da Baseline «Widely Available», coerente com a
matriz de compatibilidade do `DESIGN.md`.

## Contraste é portão, não intenção

`packages/ui/test/contrast.test.ts` lê o **próprio `ui.css`** (`readFileSync(new URL("../ui.css", …))`),
extrai os pares de texto e verifica cada um contra o mínimo AA. 🟢 Um valor que baixe o
contraste **parte o teste** — é o ADR [0014](../adrs/0014-contraste-medido-por-teste.md).

**É também o limite:** o teste cobre o `ui.css` e só esse. O `charts.css` (15 linhas) e os CSS
dos exemplos não passam por nenhum portão de contraste. 🟡
