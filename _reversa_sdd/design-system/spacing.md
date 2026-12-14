# Espaçamento, grelha e pontos de corte — dxjs

> Extraídos de `packages/ui/ui.css` por leitura directa e medidos num browser.

## Escala de espaçamento

Base **4 px**, oito degraus: 🟢

| Token | Valor | Múltiplo |
|---|---:|---|
| `--dx-space-1` | 4px | 1× |
| `--dx-space-2` | 8px | 2× |
| `--dx-space-3` | 12px | 3× |
| `--dx-space-4` | 16px | 4× |
| `--dx-space-5` | 20px | 5× |
| `--dx-space-6` | 24px | 6× |
| `--dx-space-7` | **32px** | **8×** |
| `--dx-space-8` | **48px** | **12×** |

**A escala é linear até ao 6 e depois salta.** 🟢 Os degraus 1–6 são 1×…6×; o 7 vale 8× e o 8
vale 12×. Os nomes deixam de corresponder ao múltiplo exactamente onde o espaçamento passa de
«dentro de um componente» para «entre secções» — onde 28 px e 40 px não acrescentam nada.

O `--dx-space-8` (48px) está **definido e nunca usado** no kit. 🟡

## Dimensionamento de controlos

Seis níveis, pelo nome do Bootstrap. Medidos num browser, não lidos: 🟢

| Classe | Altura | Padding X | Tamanho de letra |
|---|---:|---:|---|
| *(sem classe)* | **34px** | **13px** | 14px |
| `.dx-sz-xs` | 22px | 7px | 12px |
| `.dx-sz-sm` | 27px | 9px | 13px |
| `.dx-sz-md` | **32px** | **12px** | 14px |
| `.dx-sz-lg` | 38px | 15px | 15.5px |
| `.dx-sz-xl` | 44px | 18px | 15.5px |
| `.dx-sz-xxl` | 52px | 22px | 18px |

> ### 🟡 F149 — «md» por omissão e `.dx-sz-md` não são a mesma coisa
>
> O CSS afirma-o duas vezes em comentário — «md is the default (no class)» e «md = the `:root`
> default» — e os valores desmentem-no:
>
> | | Altura | Padding X |
> |---|---:|---:|
> | `:root` (omissão) | **34px** | **13px** |
> | `.dx-sz-md` | **32px** | **12px** |
>
> Medido num botão real: 34,00 px sem classe, 32,00 px com `dx-sz-md`.
>
> **Pela API, isto não se alcança** 🟢 — `sizeClass()` em `base.ts:23-26` devolve `""` para
> `"md"` e nunca emite a classe. O defeito só aparece a quem escreva a classe à mão no HTML, e
> o `ui.css` **é** contrato público: a console Delonix já escreve classes à mão (`class="seg"`).
> Dois botões lado a lado, um com a classe e outro sem, ficam 2 px desalinhados.
>
> Correcção: pôr `.dx-sz-md` a 34px/13px, ou corrigir os dois comentários. **Uma das duas, não
> nenhuma.**

### Aliases legados

`--dx-ctl-h-sm: 30px`, `--dx-ctl-h-md: 34px`, `--dx-ctl-pad-sm`, `--dx-ctl-pad-md` — mantidos
para o *chrome* do shell e das tabelas. 🟡 Note-se que `--dx-ctl-h-sm` (30px) também não bate
com `.dx-sz-sm` (27px): **são de gerações diferentes do kit e ninguém os reconciliou.**

## Grelha e larguras

| Elemento | Regra | Nota |
|---|---|---|
| `.dx-shell` | `grid-template-columns: 232px 1fr` | Barra lateral de largura fixa |
| `.dx-content` | `max-width: 1180px`, padding `--dx-space-6` | **Tecto da área de conteúdo** |
| `.dx-row` | `1fr 1fr` → `1fr` abaixo de 1100px | Duas colunas |
| `.dx-stats` | `repeat(4, 1fr)` → `repeat(2, 1fr)` abaixo de 1100px | Cartões de métrica |
| `.dx-metrics` | `repeat(auto-fill, minmax(220px, 1fr))` | **Sem ponto de corte: adapta-se sozinho** |
| `.dx-search` | `max-width: 560px` | |
| `.dx-modal` | `max-width: 480px` (`is-sm`: 380px), `max-height: 86vh` | |

**O `max-width: 1180px` do conteúdo explica uma observação do Visor** 🟢: na console Delonix, a
tabela do painel não cresce entre 1440 px e 1920 px. Não é defeito — é o tecto a funcionar.

**Duas estratégias de grelha convivem** 🟡: `.dx-stats` corta em 1100px com valor fixo;
`.dx-metrics` usa `auto-fill` + `minmax` e não precisa de ponto de corte. A segunda é mais
robusta. São de gerações diferentes, como os aliases de altura.

## Pontos de corte

**Não há tokens de breakpoint.** 🔴 Os valores estão escritos à mão em cada `@media`:

| Valor | Onde | Para quê |
|---|---|---|
| 1100px | `.dx-row`, `.dx-stats`, `.dx-dl.is-cols-3` | Duas colunas → uma |
| 860px | bloco de shell | Barra lateral recolhe |
| 760px | `.dx-dl.is-cols-2/3` | Lista de descrição → uma coluna |
| 560px | bloco de fim de ficheiro | |
| 480px | bloco de componente | |
| 30rem (≈480px) | outro bloco | **a mesma medida noutra unidade** |

Seis valores distintos, nenhum em token, e **480px aparece duas vezes em unidades diferentes**
(`480px` e `30rem`). Para um kit que tokeniza cor, tipo, espaço, raio e sombra, os pontos de
corte são a única dimensão deixada de fora — e por isso a única que pode divergir em silêncio.

## Preferências do utilizador

| Consulta | Ocorrências | Efeito |
|---|---:|---|
| `prefers-reduced-motion: reduce` | **6** | Anula ou abranda transições e animações |
| `prefers-color-scheme: dark` | 1 | Tema escuro por omissão, se não houver `data-theme` |
| `pointer: coarse` | 1 | Alvos de toque maiores |

**Seis blocos de `prefers-reduced-motion`.** 🟢 Não é um bloco geral a desligar tudo: é cada
componente animado a declarar o seu caso (`.dx-spinner` passa a 1,6 s em vez de parar — um
indicador de progresso parado seria pior que um lento). É acessibilidade feita com cuidado, não
com um interruptor.

## Raios e sombras

| Token | Valor |
|---|---|
| `--dx-radius-sm` | 7px |
| `--dx-radius` | 10px |
| `--dx-radius-lg` | 14px |
| `--dx-radius-full` | 999px |

| Token | Claro | Escuro |
|---|---|---|
| `--dx-shadow-sm` | `0 1px 2px rgba(15,23,42,.04)` | `0 1px 2px rgba(0,0,0,.3)` |
| `--dx-shadow` | duas camadas, `.04`/`.06` | duas camadas, `.3`/`.3` |
| `--dx-shadow-md` | duas camadas, `.08`/`.04` | uma camada, `.4` |
| `--dx-shadow-lg` | duas camadas, `.14`/`.06` | uma camada, `.5` |

**As sombras do tema escuro são mais opacas e têm menos camadas.** 🟢 No claro a sombra é
empilhada e subtil (duas camadas, 4–14% de opacidade); no escuro é mais forte (30–50%) e os
dois níveis maiores colapsam numa só camada. Faz sentido: sobre um fundo escuro, uma sombra
subtil não se vê, e a segunda camada não acrescenta nada.

## Transições

Sem tokens de duração ou *easing*. 🔴 Os valores estão soltos nas regras:

| Padrão | Ocorrências |
|---|---:|
| `transition: none` | 4 |
| `opacity .2s ease` | 3 |
| `transform .2s cubic-bezier(.2,.8,.2,1)` | 2 |
| `transform .26s cubic-bezier(.32,.72,0,1)` | 2 |
| `transform .12s` | 2 |
| `background .1s ease, color .1s ease` | 2 |
| `background .12s, border-color .12s` | 2 |

**Três durações diferentes para interacções da mesma família** — `.1s`, `.12s` e `.2s` — e duas
curvas `cubic-bezier` distintas. É a dimensão menos sistematizada do sistema de design.

## Camadas (`z-index`)

Dez valores: `0, 1, 2, 40, 50, 55, 58, 60, 70, 80`. 🟡

Os três primeiros são empilhamento local; de 40 para cima é a ordem das camadas flutuantes. Os
degraus de 5 e de 3 (50 → 55 → 58 → 60) sugerem valores inseridos à medida que apareceram
sobreposições novas. **Sem tokens e sem escala declarada**, saber o que fica por cima do quê
exige ler o ficheiro inteiro.
