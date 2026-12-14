# Telas — `@dxjs/ui`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> As capturas estão em [`screenshots/`](screenshots/). Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Como estas telas foram obtidas

O dxjs é uma biblioteca, não uma aplicação: **não existe sistema legado com ecrãs** para
fotografar. O que existe são **aplicações de prova** dentro do próprio repositório. O Visor
compilou-as com o esbuild do repo (`conditions: ["development","browser"]`, que resolve cada
`@dxjs/*` ao TypeScript de origem), serviu-as de uma pasta temporária e fotografou-as num
browser real.

**Nenhum ficheiro do projeto foi criado, alterado ou apagado.** O `dist/` de cada exemplo foi
escrito fora do repositório.

Fontes: `examples/ui-gallery` (galeria do kit, 303 botões em 11 secções) e
`examples/delonix-dx-console` (console de prova com dados falsos).

---

## T-01 · Galeria do kit — vista completa

| | |
|---|---|
| **Propósito** | Mostrar todos os componentes de `@dxjs/ui` numa página, sob CSP estrita |
| **Como se chega** | `examples/ui-gallery/index.html`, raiz da aplicação |
| **Estado** | Preenchida com dados de demonstração |
| **Capturas** | `ui-gallery-completa-escuro.png` · `ui-gallery-completa-claro.png` |

Barra superior com a marca `@dxjs/ui component gallery`, navegação por âncora para as 11
secções, e à direita um indicador de viewport (`1440px · desktop`), um indicador de tema
(`dark`) e o botão **Theme**. 🟢

O tema é um atributo no elemento raiz, `data-theme="dark"` ou `"light"` — medido, não inferido.
Os dois temas foram fotografados na mesma sessão alternando só esse atributo. 🟢

### Secções

| # | Secção | `id` | Captura |
|---|---|---|---|
| 1 | App shell | `shell` | `ui-gallery-seccao-shell-escuro.png` |
| 2 | Controls | `controls` | `…-controls-escuro.png` · `…-controls-claro.png` |
| 3 | Feedback & status | `feedback` | `…-feedback-escuro.png` · `…-feedback-claro.png` |
| 4 | Overlays & disclosure | `overlays` | `…-overlays-escuro.png` |
| 5 | Navigation & layout | `nav` | `…-nav-escuro.png` |
| 6 | Pickers & inputs | `pickers` | `…-pickers-escuro.png` · `…-pickers-claro.png` |
| 7 | Data & visualization | `data` | `…-data-escuro.png` · `…-data-claro.png` |
| 8 | Media | `media` | `…-media-escuro.png` |
| 9 | Planning boards | `planning` | `…-planning-escuro.png` |
| 10 | Icons | `icons` | `…-icons-escuro.png` |
| 11 | Mobile & touch | `mobile` | `…-mobile-escuro.png` |

---

## T-02 · Controls

**Captura:** `ui-gallery-seccao-controls-escuro.png` (+ variante clara)

Grelha de 3 colunas com 12 cartões rotulados. Inventário medido no DOM: 🟢

| Cartão | O que mostra |
|---|---|
| BUTTON — VARIANTS | Primary, Default, Ghost, Subtle, Danger, Loading (com *spinner*), Disabled |
| BUTTON — SIZES + GROUP | `xs` `sm` `md` `lg`; grupo segmentado Day/Week/Month |
| BADGE / PILL | NEW, OK, WARN, DOWN, `• active`, `• paused`, `• over quota` |
| INPUT | campo de texto preenchido («Jane Doe») |
| TEXTAREA | área multilinha redimensionável |
| FIELD — HINT | rótulo **Email**, *placeholder*, nota «We never share it.» |
| FIELD — ERROR | rótulo **Password** com asterisco, contorno vermelho, mensagem «At least 8 characters.» |
| SELECT | selector nativo, valor «Angola» |
| SWITCH | interruptor ligado, rótulo «Notifications» |
| CHECKBOX | «I agree», desmarcada |
| RADIO GROUP | Day / **Week** / Month, com Week seleccionado |
| TAGS INPUT | fichas `angola ×` e `cloud ×`, campo «Add a tag…» |

**Estado de erro visível 🟢:** o campo obrigatório pinta contorno e mensagem no mesmo tom
vermelho do `Danger`. Como o tom vem de variável CSS e não de `style` inline, o contraste é o
que o teste `contrast.test.ts` mede (ADR [0014](../adrs/0014-contraste-medido-por-teste.md)).

---

## T-03 · Overlays e disclosure — e o defeito F148

**Capturas:** `ui-estado-modal-aberto.png`, `ui-estado-drawer-aberto.png`,
`ui-estado-command-palette.png`, `ui-estado-menu-aberto.png`, `ui-estado-popover-aberto.png`,
`ui-estado-popconfirm.png`, `ui-estado-tooltip-hover.png`, `ui-estado-accordion-aberto.png`

O **modal** abre centrado («Edit account»), sobre um fundo escurecido, com cabeçalho + `×`,
corpo de dois campos (Account name, Plan) e rodapé Cancel/Save. 🟢

> ### 🔴 F148 — três overlays prometem fechar com Escape e, no browser, nenhum fecha
>
> Medido ao vivo, não deduzido. Ver [`requirements.md`](requirements.md#f148) para a regra e
> [`design.md`](design.md#f148) para a causa. Resumo da sonda:
>
> | Overlay | Foco entra ao abrir? | Escape fecha? | Clique no fundo fecha? |
> |---|---|---|---|
> | `modal` (`feedback.ts:53`) | **não** | **NÃO** | sim |
> | `drawer` (`overlay.ts`) | **não** | **NÃO** | sim |
> | `commandPalette` (`command.ts`) | **não** | **NÃO** | sim |
> | `commandPalette` do `@dxjs/shell` | **sim** (o input) | **sim** | — |
>
> Com o foco forçado para dentro do modal (`.dx-modal-x`), o Escape **passa a fechar**. A causa
> é o foco, não o teclado.

O **accordion** mostra o primeiro item já expandido por omissão («What is dxjs? — A lean,
secure, fine-grained reactive UI engine»), os outros dois fechados. 🟢

---

## T-04 · Galeria a 390 px (telemóvel)

**Capturas:** `ui-gallery-mobile-390-escuro.png`, `ui-estado-mobile-menu-aberto.png`

A mesma página num viewport de 390×844 com `isMobile` e `hasTouch`. O indicador de viewport da
barra superior acompanha. O botão `.dx-burger` abre a navegação lateral. 🟢

---

## T-05 a T-10 · Console Delonix

Aplicação de prova (`examples/delonix-dx-console`): barra lateral escura com 6 entradas, barra
superior com campo de pesquisa e bloco de utilizador (`AC · acme`).

| Tela | Captura | Conteúdo medido |
|---|---|---|
| **T-05 Containers** | `ui-console-containers.png` | Fichas de filtro All 57 / Running 12 / Paused 11 / Stopped 34; botão **Deploy container**; tabela NAME, IMAGE, STATUS, CPU, MEMORY + acções por linha (■ ⟳ ⏸ 🗑); 10 linhas |
| **T-06 Filtro de lista** | `ui-console-containers-filtro-nginx.png` | O campo «Filter this list…» com `nginx` reduz a tabela de **10 para 8 linhas** 🟢 |
| **T-07 Ficha de estado** | `ui-console-containers-chip-running.png` | A ficha **Running** deixa só linhas `running` 🟢 |
| **T-08 Images** | `ui-console-images.png` | Painel honesto: «Outside this proof of concept…» |
| **T-09 Stacks / Networks / Volumes** | `ui-console-stacks.png`, `…-networks.png`, `…-volumes.png` | O mesmo painel, idêntico nos três |
| **T-10 Dashboard** | em [`../charts/screens.md`](../charts/screens.md) | A única tela do repositório que pinta um gráfico |

**Nota de leitura 🟡 — o campo de pesquisa do topo não pesquisa.** `app.ts:65` passa
`search: { placeholder: … }` ao `appShell` **sem** `onInput`. Não é defeito: em
`index.ts:88` o `onInput` é opcional e o exemplo escolheu não o ligar. O campo que filtra é
outro, dentro do painel. Hipótese de defeito levantada e **refutada por leitura do tipo**.

**Nota de reuso 🟡 — a console não usa o `segmented()` do próprio kit.** As fichas de estado são
`<button class="seg">` escritos à mão (`containers.ts:151`), com `is-active` e **sem
`aria-selected`**. O `segmented()` do kit (`nav.ts:51`) dá `role="tablist"`, `role="tab"` e
`aria-selected` reactivo. A console de prova fica menos acessível que o componente que existe
para esse fim, a três metros de distância.

---

## Estados que esta página **não** tem

Levantado para a spec, não como defeito: 🔴

- **Carregamento.** Nenhuma tela mostra o estado de espera; os dados da console são síncronos.
- **Vazio.** O `emptyState` existe no kit mas nenhuma das telas o exercita com dados reais.
- **Erro de rede.** Nenhuma tela mostra o que o utilizador vê quando o pedido falha.
- **Sem permissão.** Coerente com [`../permissions.md`](../permissions.md): não há modelo de
  autorização a documentar.

As quatro são a mesma lacuna vista de ângulos diferentes: **as aplicações de prova só
fotografam o caminho feliz.**
