# Telas — `@dxjs/shell`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> Fonte: `examples/cloud-shell`. Capturas em [`screenshots/`](screenshots/).

## T-11 · Cloud Shell — painel

**Captura:** `shell-cloud-shell-dashboard.png`

Barra lateral escura, marca **dxjs Cloud**, quatro entradas (Dashboard, Terminal, Logs,
Resources) com a activa a azul. Barra superior com um único botão, **Toggle theme**. 🟢

Conteúdo: quatro cartões de métrica — `PODS 2`, `SOURCES 2` com a nota verde **live**,
`THEME dark`, `ERRORS 1` com delta vermelho `+1`. 🟢

**Observação de layout 🟡:** abaixo dos cartões a página fica vazia até ao fundo (os cartões
ocupam 110 px de 900). É uma prova mínima, não um painel desenhado — e é exactamente isso que
a torna útil: mostra o `appShell` sem nada a distrair.

**Contraste com a console Delonix 🟢:** ali a barra superior leva pesquisa **e** bloco de
utilizador; aqui leva só um botão. As duas telas juntas provam a decisão do
ADR [0015](../adrs/0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md) — `topbar` e
`search` compõem-se, não se excluem.

## T-12 · Paleta de comandos (⌘K)

**Capturas:** `shell-command-palette.png`, `shell-command-palette-filtrada.png`

`Control+K` abre a paleta; a mesma tecla fecha-a (alterna). Escrever `log` reduz a lista a um
item, **Go to Logs**, com a parte escrita realçada (`<mark class="dx-cmdk-hl">`). 🟢

**O Escape fecha esta paleta.** 🟢 Medido. É a excepção que isola a causa do **F148** descrito
em [`../ui/screens.md`](../ui/screens.md#t-03--overlays-e-disclosure--e-o-defeito-f148): aqui o
input recebe o foco ao abrir, por isso o `keydown` nasce dentro da raiz e chega ao handler. Nos
três overlays do `@dxjs/ui` o foco nunca entra, e por isso o Escape nunca chega.

## T-13 · Tema claro e telemóvel

**Capturas:** `shell-cloud-shell-tema-claro.png`, `shell-cloud-shell-mobile-390.png`

O botão **Toggle theme** troca o tema sem recarregar. A 390 px a barra lateral recolhe. 🟢
