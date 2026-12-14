# Telas — `@dxjs/charts`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> Fonte: `examples/delonix-dx-console`, separador **Dashboard**.

## T-18 · Painel da console Delonix

**Captura:** `charts-console-dashboard.png`

É a **única tela do repositório que pinta um gráfico**, e por isso a única prova visual de que
`@dxjs/charts` monta sobre o `chart.js` — a única dependência de execução de terceiros de todo
o monorepo. 🟢

**Cabeçalho.** Título **Overview**; por baixo, a linha de proveniência:
`Tenant acme · GET /v2/containers · /v2/images · /v2/stacks · /v2/net/networks · /v2/volumes`.
A tela diz de onde vêm os seus números. 🟢

**Cinco cartões de métrica** 🟢 — CONTAINERS 57 («12 running of 57», a verde), IMAGES 23
(«3.0 GiB on disk»), STACKS 6 («4 healthy», a verde), NETWORKS 4, VOLUMES 11 («48.0 GiB used»).

**Gráfico «Containers by status»** 🟢 — donut de cinco fatias num `<canvas>`, com legenda à
direita: running (verde), exited (cinza), paused (laranja), dead (vermelho), created (azul).

**Tabela «Running containers»** 🟢 — NAME, IMAGE, IP, CPU, MEMORY, STATUS; oito linhas
(`nginx-1`, `caddy-6`, `redis-11`, `grafana-16`, `golang-21`, `postgres-26`, `rabbitmq-31`,
`node-36`), com o CPU em barra e a imagem em tipo monoespaçado. Rodapé: «Showing 1 – 8 of 12».

### Observações medidas

**A tabela é mais larga do que o cartão — e isso está certo. 🟢** O `scrollWidth` da tabela é
845 px e o do contentor 522 px; o contentor é `.dx-tbl-wrap` com `overflow-x: auto`, do próprio
kit. Nada se perde: a coluna MEMORY alcança-se com *scroll* horizontal. Levantei isto como
suspeita de defeito ao ver a captura e **refutei-o medindo**.

**O cartão não cresce com o ecrã. 🟡** A 1920 px o contentor da tabela continua com 522 px,
igual a 1440 px. É a grelha do exemplo (`console.css`), não o kit. Numa console real daria mais
espaço à tabela nos ecrãs largos.

**O donut tem o dobro da altura que usa. 🟡** O cartão ocupa ~560 px para um gráfico de ~300 px.

**Lacunas 🔴:** nenhuma tela mostra o gráfico **a actualizar** (o laço reactivo do `charts`, que
o capítulo 14 assinala como **sem um único teste**), nem o gráfico sem dados, nem o que aparece
se o `chart.js` falhar a carregar.
