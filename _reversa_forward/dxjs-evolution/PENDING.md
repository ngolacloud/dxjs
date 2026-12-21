# dxjs — fila de trabalho pendente

> **Medido a:** 2026-12-21, `develop` @ `1d3cb62`, com todos os PRs fundidos. · **Matriz completa:**
> [`evolution-matrix.md`](evolution-matrix.md) · **Para continuar:** `/adr` (instalação no fim desta página).

## 0. Antes de construir: a config do Reversa

No computador do dono, o `.reversa/reversa-config.json` só permite escrever em `packages/ui/**`. A versão que está
no git não permite nada. **Só o dono edita esse ficheiro.** Para trabalhar a secção 3 inteira, estes são os
caminhos a pôr em `allowedPaths`, com `allowLegacyEdits: true`:

```json
["packages/**", "scripts/**", "e2e/**", "examples/**", "docs/**", ".github/workflows/**",
 "package.json", "package-lock.json", "README.md", "CHANGELOG.md", "DESIGN.md", "VERSIONING.md"]
```

## 1. ADRs propostos: já construídos, à espera do «aceito» do dono

O código destes cinco está fundido. Aceitar muda só a linha `Status` do ADR. Recusar implica retirar o código
**antes** da próxima release.

| ADR | O que decide | PR | Recomendação |
|---|---|---|---|
| [0024](../../docs/adr/0024-one-redirect-per-lost-session.md) | Vários 401 da mesma sessão perdida mandam iniciar sessão uma só vez | #52 | Aceitar |
| [0025](../../docs/adr/0025-one-live-status.md) | Um só estado de ligação para SSE, WebSocket e feeds | #53 | Aceitar |
| [0026](../../docs/adr/0026-int64-as-decimal-string.md) | Um int64 viaja como texto decimal. **Muda comportamento:** recusa números acima de 2^53, que já chegavam errados | #55 | Aceitar |
| [0027](../../docs/adr/0027-router-async-guards.md) | Guardas do router podem ser assíncronas; se a guarda falhar, a rota fica bloqueada | #60 | Aceitar |
| [0028](../../docs/adr/0028-openapi-codegen.md) | `dxcontract` gera tipos a partir do OpenAPI. A secção 3 deixa abertos o nome do comando, o tipo do int64 e as uniões | #64 | Aceitar como está |

## 2. Decisões do dono que destravam trabalho

| # | Pergunta | O que destrava | Recomendação |
|---|---|---|---|
| D1 | **Subir os orçamentos de tamanho, ou pôr o que é novo em pacotes à parte?** Os pacotes de base estão no limite (tabela abaixo) | S-02, R-03, Q-05, resto do RT-05 | Pacotes opcionais para S-02 e R-03, com ADR novo; subir só o `component`, para o scroll e o 404 |
| D2 | **Onde se publicam os pacotes?** O scope `@dxjs` no npm é de terceiros | D-03 | Continuar com tarballs no GitHub Release até haver scope próprio |
| D3 | **Tornar traduzíveis os textos fixos em inglês?** São 6 `aria-label`: 4 no `shell`, que o `dxstorage-console` usa em português, e 2 no `terminal` | PR pequeno, sem quebra | Fazer |
| D4 | **Chave plana e cadeia de línguas no `@dxjs/i18n`?** Hoje uma chave com ponto não é encontrada e só há uma língua de reserva | ADR 0080.7 do Delonix 360, que espera a resposta | Não fazer agora: nenhum projecto do workspace importa o pacote |
| D5 | **Língua inválida no `i18n` (F142, F143).** `setLocale("pt_AO")` é aceite e só rebenta ao formatar um número; o texto pode cair na língua de reserva e os números não | L-01 (P0) | Validar no `setLocale` e recusar, mantendo a língua anterior |
| D6 | **Feriados de Angola:** falta o 4 de Janeiro? Há mais? | L-02 | Precisa de fonte oficial |
| D7 | **Comparar com React e Angular?** | PF-05 | Só depois do PF-06 |

As restantes perguntas da extracção estão em [`_reversa_sdd/questions.md`](../../_reversa_sdd/questions.md).

**Margem de tamanho** (gzip, medido na árvore integrada):

| Pacote | Usado | Tecto | Livre |
|---|---:|---:|---:|
| `server` | 3580 | 3584 | 4 B |
| `openapi` | 2280 | 2304 | 24 B |
| `logs` | 999 | 1024 | 25 B |
| `dom` | 3416 | 3456 | 40 B |
| `transport` | 6066 | 6144 | 78 B |
| `component` | 2586 | 2688 | 102 B |
| `query` | 1945 | 2048 | 103 B |
| `forms` | 1872 | 2048 | 176 B |
| app contador (fecho inteiro) | 3857 | 4096 | 239 B |

O primeiro carregamento do Delonix 360 passa de 93,0 para 94,8 KB com a versão do #74, contra um tecto de 100 KB
(medição da sessão do 360).

## 3. Pronto a construir, por ordem

Não precisam de decisão, só da config da secção 0. **Os achados F-nn vêm da extracção de 2026-12-14 e não têm
fecho registado no histórico do git: confirmar no código antes de começar.**

| Ordem | Id | O que falta | Caminhos | Nota |
|---|---|---|---|---|
| 1 | CL-01 | Entradas do CHANGELOG em falta: `portal()` (#75), devtools (#76) e `iconButton` (#74) | `CHANGELOG.md` | Textos do #75 e do #76 na secção 4 |
| 2 | F15 | A credencial do adaptador não passa pela protecção que cobre `options.auth` | `packages/transport` | Segurança; 78 B livres |
| 3 | F63 | No `soap`, um pedido com objectos aninhados sai como `[object Object]` | `packages/soap` | |
| 4 | D-02, D-04 | `SHA256SUMS` e SBOM na release; instalar a versão N e a N-1 sem rede | `.github/workflows`, `scripts` | Não publicar |
| 5 | U-05 | Auditoria de acessibilidade automática no browser e checklist manual | `e2e`, `package.json` | |
| 6 | DV-02 | O comentário do `devtoolsPanel` ensina uma chamada que mostra código-fonte (F107); esconder valores sensíveis | `packages/devtools` | O F107 confirmado a 2026-12-21 |
| 7 | DV-01b | O painel aberto ainda redesenha todas as linhas por evento | `packages/devtools` | Falta chave por linha |
| 8 | SR-03 | Diagnóstico de diferenças na hidratação (F20, F21, F23) | `packages/server` | 4 B livres: pode depender de D1 |
| 9 | F48, F49, F56 | Canvas: pré-visualização parada e escrita sem `batch`. Shell: realce errado em turco e alemão | `packages/canvas`, `packages/shell` | |
| 10 | F81, F82 | JSX: sem SVG e sem listas com chave | `packages/jsx` | Muda contrato: ADR |
| 11 | A-02 | Injecção de dependências com tipos, substituição e detecção de ciclos | `packages/core` | ADR |
| 12 | PF-06 | Medir tempo real a 10, 100 e 1000 eventos por segundo | `scripts`, `e2e` | |
| 13 | E-02, E-03 | Servidor de laboratório com dois processos; falhas de rede e troca de identidade no browser | `e2e`, `examples` | |
| 14 | DX-01, DX-02, DX-03 | Comando `dxjs` (new, generate, doctor, migrate) | `packages/dev` | ADR; o `contract` já existe (#64) |
| 15 | DV-04, E-01 | Inspectores de router, forms, query e transporte; aplicação de referência | vários | Por último: junta as peças |

**Parados à espera de D1:** S-02 (sessão por cookie com CSRF, OIDC), R-03 (retomar streams por cursor), Q-05
(juntar tempo real com fetch; depende do R-03) e o resto do RT-05 (scroll e 404).

**Baixa prioridade:** A-03 plugins, U-04 regressão visual, E-04 Seiva no CI, E-05 offline, e o que falta nos parciais
C-01 (fronteiras de erro), C-02 (Web Components) e DV-03 (prova de que o devtools fica fora do bundle).

## 4. Textos prontos para o CHANGELOG (item CL-01)

Em `## Unreleased` → `### Added`:

````markdown
- **`portal(target, view)` in `@dxjs/dom` (C-03).** Renders a view into another
  element, for example a modal or a toast into `document.body`, from where it is
  written:

  ```ts
  html`${() => open() ? portal(document.body, html`<div class="modal">…</div>`) : null}`
  ```

  The view still belongs to the place where it is written. It is rendered with that
  place, sees that place's context (`provide`/`inject`), and is removed with it, so
  a portal in a branch comes and goes with the branch. Other content of `target` is
  left alone. A component that reads a signal at its top does not remount the view.
  - A function child that returns another function is now called until it gives a
    value. It used to show the inner function's source as text.
````

Em `## Unreleased` → `### Fixed`:

```markdown
- **`@dxjs/devtools` no longer makes the app quadratic** (DV-01, F106). Every
  graph event (a node created, a value, a run, a disposal) copied the whole
  node map. With 8000 signals, each created and written once, the app ran 316×
  slower with the inspector on: 465 ms against 1.5 ms. An event now only bumps
  a version, and the snapshot is copied when it is read, once per change: the
  same run takes 10.6 ms. Reads stay synchronous and current, and a mounted
  panel still updates on each event.
```

## 5. Ligações com outros projectos

- **Delonix 360, PR #358:** fixa o dxjs em `4698b0de`. O #74 entrou por commit de fusão, por isso esse commit faz
  parte da `develop` e o endereço continua válido.
- **Delonix 360, ADR 0080.7:** está «proposto ao dxjs, por decidir». Quando o dono responder a D4, avisar a
  sessão do 360.

## 6. Instalar o `/adr` noutra conta

A skill vive no repositório, em [`_reversa_forward/skills/adr/SKILL.md`](../skills/adr/SKILL.md), porque o
`.claude/` está no `.gitignore`. Há duas maneiras de a usar:

- **Sem instalar:** pedir «lê `_reversa_forward/skills/adr/SKILL.md` e segue».
- **Com o comando `/adr`**, numa máquina onde ainda não exista uma skill com esse nome:

  ```sh
  mkdir -p ~/.claude/skills/adr && cp _reversa_forward/skills/adr/SKILL.md ~/.claude/skills/adr/
  ```

No computador do dono já existe um `/adr` pessoal, do delonix: não copiar por cima. Esse já encaminha para esta skill
quando a sessão está no dxjs.
