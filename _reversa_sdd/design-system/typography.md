# Tipografia — dxjs

> Extraída de `packages/ui/ui.css` por leitura directa e medida num browser (Chromium 158).

## Famílias

| Token | Valor |
|---|---|
| `--dx-font` | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--dx-mono` | `ui-monospace, "SF Mono", Menlo, monospace` |

**Zero fontes web.** 🟢 Nenhum `@font-face`, nenhum `@import`, nenhum `<link>` para um servidor
de fontes em todo o repositório. Consequências, todas verificadas:

- A CSP pode dispensar `font-src` por completo. A CSP do exemplo `tarefas` não o inclui, e a
  página corre com **zero violações** — medido com um ouvinte de `securitypolicyviolation`.
- Não há pedido de rede para texto: nenhum FOUT, nenhum FOIT.
- O orçamento de tamanho (ADR [0005](../adrs/0005-orcamento-de-tamanho-como-portao.md)) não
  carrega fontes.

É coerente com o resto do kit: **o que não se carrega, não falha, não atrasa e não precisa de
política de segurança.**

## Escala de tamanhos

| Token | Valor | Uso |
|---|---|---|
| `--dx-text-xs` | 12px | Fichas, rótulos de métrica, notas |
| `--dx-text-sm` | 13px | Texto secundário, células densas |
| `--dx-text-md` | **14px** | **Corpo (omissão)** |
| `--dx-text-lg` | 15.5px | Controlos grandes |
| `--dx-text-xl` | 18px | Título de secção |
| `--dx-text-2xl` | 22px | Título de página |
| `--dx-text-3xl` | 28px | *(definido e nunca usado)* 🟡 |
| `--dx-text-4xl` | 36px | *(definido e nunca usado)* 🟡 |

**A razão entre degraus não é constante** 🟢 — 12 → 13 → 14 é +1 px (passos de densidade),
e 14 → 15,5 → 18 → 22 → 28 → 36 é geométrico (≈1,11 a 1,29). Não é uma escala modular pura:
a metade de baixo serve densidade de interface, a de cima serve hierarquia. Para um kit de
consola, é a escolha certa — a maior parte do texto vive em 12–14 px.

**O `--dx-text-md` é 14 px, não 16.** 🟢 É menor que o corpo típico da Web, e deliberado: o kit
diz-se «compact and elegant instead of oversized».

## Pesos

| Token | Valor |
|---|---|
| `--dx-weight-normal` | 400 *(definido e nunca usado)* 🟡 |
| `--dx-weight-medium` | 500 |
| `--dx-weight-semibold` | 600 |
| `--dx-weight-bold` | 700 |

Quatro pesos, três em uso. Sem fontes web, os pesos são os que o sistema operativo oferece.

## Entrelinha

| Token | Valor | Uso |
|---|---|---|
| `--dx-leading-tight` | 1.25 | Títulos, células |
| `--dx-leading-normal` | 1.6 | Corpo, parágrafos |

Dois valores, não uma escala. Para um kit de interface, chega.

## Hierarquia observada

Medida nas capturas, não deduzida: 🟢

| Papel | Exemplo real | Tamanho |
|---|---|---|
| Título de página | «Overview», «Containers» | 22px / 600 |
| Título de secção | «Containers by status» | 18px / 600 |
| Rótulo de métrica | «CONTAINERS», «POR FAZER» | 12px / 600, maiúsculas, `--dx-mut` |
| Valor de métrica | «57», «3» | 28px / 700 |
| Corpo | linhas de tabela | 14px / 400 |
| Célula densa / ficha | «running», «NEW» | 12–13px |
| Código, imagem, IP | `nginx:1.27`, `10.1.1.2` | `--dx-mono`, 13px |

**O rótulo em maiúsculas e esbatido, com o valor grande por baixo, é o padrão de cartão de
métrica do kit** 🟢 — repete-se nas três aplicações de prova, com a mesma escala.

## Lacunas 🔴

- **Não há `letter-spacing` em token.** Os rótulos em maiúsculas usam valores soltos no CSS dos
  componentes; um rótulo novo pode nascer com espaçamento diferente e nada o impede.
- **`--dx-text-3xl`, `--dx-text-4xl` e `--dx-weight-normal` estão definidos e nunca usados.**
  Fazem parte do contrato público (quem usa o `ui.css` pode lê-los), mas nenhum componente do
  kit os exercita, logo nenhum teste os cobre.
