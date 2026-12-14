# Inventário de telas — dxjs

> Produzido pelo **Visor** em 2026-12-14. Atravessa units.
> 48 capturas, 7 units, 3 aplicações de prova. Escala: 🟢 · 🟡 · 🔴

## De onde vêm estas telas

O dxjs é uma biblioteca: **não há sistema legado com ecrãs**. As telas abaixo são das
**aplicações de prova do próprio repositório**, compiladas e corridas num browser real:

| Aplicação | Pacotes que exercita | Servida com |
|---|---|---|
| `examples/ui-gallery` | ui, dom, core, component | servidor estático |
| `examples/cloud-shell` | ui, shell, terminal, logs, k8s, dom, component | servidor estático |
| `examples/delonix-dx-console` | ui, query, dom, core, component, forms, charts | servidor estático |
| `examples/tarefas` | transport, ui, dom, core | **o servidor real do exemplo**, com CSP estrita |

Método: esbuild do repositório com `conditions: ["development","browser"]` (resolve cada
`@dxjs/*` ao TypeScript de origem), saída para fora do repositório, Chromium 158 via Playwright.

**Nenhum ficheiro do projeto foi criado, alterado ou apagado.** 🟢

Exemplos **não** fotografados: `examples/live-feed` e `examples/seiva-console` (sem
`index.html` nem script de build próprios; exercitam seiva + stream por teste, não por página)
e `examples/hmr-counter` (precisa do servidor de HMR a correr).

## Mapeamento tela → unit

A granularidade configurada é **`module`** (`.reversa/config.toml`, `[specs]`). Cada tela foi
atribuída à unit do pacote que ela demonstra de forma dominante, medido pelos `import`s do
código-fonte do exemplo, não pelo nome da pasta.

| # | Tela | Unit | Aplicação | Captura |
|---|---|---|---|---|
| T-01 | Galeria do kit, vista completa | `ui` | ui-gallery | `ui-gallery-completa-{escuro,claro}.png` |
| T-01.1–11 | As 11 secções da galeria | `ui` | ui-gallery | `ui-gallery-seccao-*.png` (15) |
| T-02 | Controls | `ui` | ui-gallery | `…-controls-{escuro,claro}.png` |
| T-03 | Overlays: modal, drawer, paleta, menu, popover, popconfirm, tooltip, accordion | `ui` | ui-gallery | `ui-estado-*.png` (8) |
| T-04 | Galeria a 390 px + menu móvel | `ui` | ui-gallery | `ui-gallery-mobile-390-escuro.png`, `ui-estado-mobile-menu-aberto.png` |
| T-05 | Console — Containers | `ui` | console | `ui-console-containers.png` |
| T-06 | Console — filtro de lista (`nginx`) | `ui` | console | `ui-console-containers-filtro-nginx.png` |
| T-07 | Console — ficha **Running** | `ui` | console | `ui-console-containers-chip-running.png` |
| T-08–09 | Console — Images, Stacks, Networks, Volumes | `ui` | console | `ui-console-{images,stacks,networks,volumes}.png` |
| T-10 | Console — Dashboard com gráfico | `charts` | console | `charts-console-dashboard.png` |
| T-11 | Cloud Shell — painel | `shell` | cloud-shell | `shell-cloud-shell-dashboard.png` |
| T-12 | Paleta de comandos (⌘K), aberta e filtrada | `shell` | cloud-shell | `shell-command-palette{,-filtrada}.png` |
| T-13 | Tema claro + 390 px | `shell` | cloud-shell | `shell-cloud-shell-{tema-claro,mobile-390}.png` |
| T-14 | Terminal — inicial | `terminal` | cloud-shell | `terminal-cloud-shell-terminal.png` |
| T-15 | Terminal — após três comandos | `terminal` | cloud-shell | `terminal-cloud-shell-apos-comandos.png` |
| T-16 | Visor de registos (INFO/WARN/ERROR) | `logs` | cloud-shell | `logs-cloud-shell-logs.png` |
| T-17 | Recursos — lista de Pods | `k8s` | cloud-shell | `k8s-cloud-shell-resources.png` |
| T-19 | Tarefas — lista inicial | `transport` | tarefas | `transport-tarefas-lista-inicial.png` |
| T-20 | Tarefas — após criar | `transport` | tarefas | `transport-tarefas-apos-criar.png` |
| T-21 | Tarefas — **SSE noutro separador** | `transport` | tarefas | `transport-tarefas-sse-outro-separador.png` |
| T-22 | Tarefas — *toggle* propagado | `transport` | tarefas | `transport-tarefas-toggle-propagado.png` |

### Decisões de mapeamento que não eram óbvias 🟡

- **Cloud Shell não é uma tela só.** As quatro vistas do mesmo ecrã foram para units
  diferentes — Dashboard → `shell`, Terminal → `terminal`, Logs → `logs`, Resources → `k8s` —
  porque cada separador demonstra um pacote distinto. Atribuir as quatro a `shell` esconderia
  as únicas imagens que `terminal`, `logs` e `k8s` têm.
- **Console Delonix é quase toda `ui`.** Dos 7 pacotes que importa, o que se vê em cada tela é
  o kit. A excepção é o Dashboard, a única tela com gráfico, que foi para `charts`.
- **A busca da console não foi para `query`.** A primeira captura que fiz do filtro foi no campo
  errado (o do topo, decorativo) e não filtrava nada. Foi **descartada** e refeita no campo
  certo, onde a tabela passa de 10 para 8 linhas.

## Cobertura por unit

| Unit | Capturas | Tem `screens.md` |
|---|---:|---|
| `ui` | 34 | ✅ |
| `shell` | 5 | ✅ |
| `transport` | 4 | ✅ |
| `terminal` | 2 | ✅ |
| `charts` | 1 | ✅ |
| `k8s` | 1 | ✅ |
| `logs` | 1 | ✅ |
| **17 units sem nenhuma tela** | 0 | — |

As 17 sem tela — core, dom, component, server, dev, stream, edge, canvas, soap, openapi, jsx,
seiva, query, devtools, proto, forms, i18n — **não têm interface própria**: são motores,
adaptadores e ferramentas de linha de comandos. Ausência esperada, não lacuna. 🟢

A excepção que merece nota 🔴: **`canvas` e `forms` desenham, e não têm uma única imagem.**
Nenhum exemplo do repositório os põe num ecrã.

## O que esta campanha produziu, além das imagens

| | |
|---|---|
| **Defeito novo, medido ao vivo** | **F148** — modal, drawer e paleta do `@dxjs/ui` prometem fechar com Escape e nenhum fecha, porque o foco nunca entra no overlay. Registado em [`requirements.md`](requirements.md), [`design.md`](design.md) e [`tasks.md`](tasks.md) |
| **Confirmação forte** | **Zero violações de CSP** sob interacção real na app `tarefas`, e **zero atributos `style`** no DOM |
| **Hipóteses levantadas e refutadas** | 4 — a busca da console, a ficha de estado, a tabela «cortada», o `style=""` |
| **Observações de reuso** | A console de prova reescreve à mão um `segmented()` que o kit já oferece com ARIA completo |

## Estados que nenhuma tela do repositório mostra 🔴

Carregamento · Vazio · Erro de rede · Ligação caída · Reconexão · Sem permissão.

São a mesma lacuna: **as aplicações de prova só fotografam o caminho feliz.** Para um kit que
vende resiliência de *streaming* (ADR 0011) e hidratação de grão fino (ADR 0010), a ausência de
uma única imagem do caminho infeliz é a lacuna de interface mais importante deste inventário.
