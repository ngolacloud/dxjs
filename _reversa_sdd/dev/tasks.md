# `dev` — Tarefas de Implementação

> **Unit:** módulo `dev` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/edge` (camada de servidor) e `esbuild` como `peerDependency`
- [ ] Node ≥ 22
- [ ] 🔴 Decidir F26, F27 e F28 **antes** de publicar: dois tornam a ferramenta inutilizável fora do monorepo

## Tarefas

- [ ] **T-01** — `headers()` com a CSP estrita, aplicada a **todas** as respostas
  - Origem: `server.ts:30-32, 86-90`
  - Pronto: `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'` em 200, 403, 404 e 500 (R71)
  - Confiança: 🟢

- [ ] **T-02** — `isWithin` por caminho **relativo**
  - Origem: `server.ts:398-402`
  - Pronto: raiz `…/app` **não** deixa passar `…/app-x`; `%2e%2e%2f` não escapa (M3)
  - Confiança: 🟢

- [ ] **T-03** — Rota `/@fs` com as três guardas
  - Origem: `server.ts:327-353`
  - Pronto: `isWithin(REPO_ROOT)` + extensão JS/TS + **`realpath`** (R78, R80, L4)
  - Confiança: 🟢

- [ ] **T-04** — Rota `/@app` com contenção e dotfiles
  - Origem: `server.ts:229-248`
  - Pronto: `isWithin(root)` + nenhum segmento começado por `.` (R79)
  - Confiança: 🔴 — **acrescentar o `realpath` que falta** (F26)

- [ ] **T-05** — Guarda de `Host`
  - Origem: `server.ts:308-324`
  - Pronto: sem `Host` ⇒ 403; porta retirada; forma IPv6 preservada; allowlist de loopback + `options.host` (M4)
  - Confiança: 🟢

- [ ] **T-06** — `transformModule` com o plugin `dx-externalize`
  - Origem: `server.ts:182-226, 106-108`
  - Pronto: todos os imports saem `external` com `?v=`; `DX_RESOLVE_SKIP` corta a recursão; `served.add`
  - Confiança: 🟢

- [ ] **T-07** — Versão **por ficheiro**
  - Origem: `server.ts:118-122, 196`
  - Pronto: editar um módulo **não** muda o URL das dependências (R73)
  - Confiança: 🟢
  - ⚠️ Com versão global, o browser carrega um segundo `@dxjs/core` e **a reactividade morre**

- [ ] **T-08** — Banner com `createHotContext`, `id` **sem** `?v=`
  - Origem: `server.ts:218-224`
  - Pronto: a re-importação reata ao mesmo registo e ao mesmo `data` (R74)
  - Confiança: 🟢

- [ ] **T-09** — Registo de alterações com colapso por caminho e tecto de 500
  - Origem: `server.ts:138-142, 159`
  - Pronto: dez edições ao mesmo ficheiro ⇒ uma actualização; registo cortado pela frente (R86)
  - Confiança: 🟢

- [ ] **T-10** — Long-poll com cursor saneado e tecto de esperas
  - Origem: `server.ts:281-305, 134-136`
  - Pronto: cursor não finito ⇒ responde já; ≥ 256 esperas ⇒ 204; janela de 25 000 ms (L5)
  - Confiança: 🟢

- [ ] **T-11** — Watcher com *debounce* de 30 ms, sobre o grafo vivo
  - Origem: `server.ts:163-178`
  - Pronto: ficheiro fora de `served` é ignorado; lote por conjunto (R84)
  - Confiança: 🟢
  - 🟡 **Vigiar também fora da `root`** — hoje editar um pacote do monorepo não dispara nada (F30)

- [ ] **T-12** — `close()` que desarma tudo
  - Origem: `server.ts:386-394`
  - Pronto: *debounce*, timers de todas as esperas e watcher (R85)
  - Confiança: 🟢

- [ ] **T-13** — `hmr-guard.ts`: duas funções puras
  - Origem: `hmr-guard.ts:9-24`
  - Pronto: `/@fs/` ou `/@app/`, sem `://`, sem `//`, sem `\`, sem `\0`; versão finita ≥ 0 (L13)
  - Confiança: 🟢

- [ ] **T-14** — `createHotContext` e `applyUpdate`
  - Origem: `client.ts:39-101`
  - Pronto: o `data` é o **mesmo** objecto na re-importação; `disposeCb = null` a cada corrida; sem fronteira ⇒ recarregamento (R75)
  - Confiança: 🟢

- [ ] **T-15** — `poll` com cursor e tratamento de falha
  - Origem: `client.ts:108-124`
  - Pronto: valida antes de importar; **regista a falha** e **não** avança o cursor sobre uma actualização que rebentou
  - Confiança: 🔴 — **corrige F29**; hoje o `catch` é mudo e o cursor já avançou

- [ ] **T-16** — `REPO_ROOT` resolvido de forma que funcione **instalado**
  - Origem: `server.ts:70-72`
  - Pronto: a partir de `<proj>/node_modules/@dxjs/dev/dist`, a raiz é `<proj>`, **não** `<proj>/node_modules`
  - Confiança: 🔴 — **corrige F28**

- [ ] **T-17** — Alinhar a omissão da `root` entre código, comentário e `bin`
  - Origem: `server.ts:37-39` vs `:112` vs `bin/dxdev.mjs:34`
  - Pronto: uma só definição, documentada (F31)
  - Confiança: 🟡

- [ ] **T-18** — Cache do `/@dx/client.js`
  - Origem: `server.ts:267-280`
  - Pronto: construído **uma vez** por sessão (F33)
  - Confiança: 🟡

- [ ] **T-19** — Erro de transformação ⇒ 500 genérico
  - Origem: `server.ts:341-349`
  - Pronto: a mensagem do esbuild, que **embute o código-fonte**, fica no terminal (L4)
  - Confiança: 🟢

## Tarefas de Teste

> Os 5 testes existentes são **todos** auditorias: M3, M4, L4, L5, L13. A suite deste
> módulo é, por desenho, uma suite de segurança.

- [ ] **TT-01** — M3: `%2e%2e%2f` e raiz irmã (`app` vs `app-x`) ⇒ 403
- [ ] **TT-02** — M4: `Host` ausente, `Host` estranho, `[::1]:5173` ⇒ comportamento de R83
- [ ] **TT-03** — L4 `/@fs`: symlink de dentro para fora ⇒ 403
- [ ] **TT-04** — 🔴 **L4 `/@app`: o mesmo symlink** ⇒ hoje devolve **200 e o conteúdo externo** (F26)
- [ ] **TT-05** — L5: cursor `NaN` ⇒ resposta imediata; 257.ª espera ⇒ 204
- [ ] **TT-06** — L13: `path` com `://`, `//`, `\`, `\0`, versão `NaN` ⇒ recarregamento
- [ ] **TT-07** — Versão por ficheiro: editar A **não** muda o URL de B (RF-02)
- [ ] **TT-08** — O `hot.data` sobrevive a uma troca (RF-03)
- [ ] **TT-09** — Dez edições ao mesmo ficheiro ⇒ uma actualização (RF-07)
- [ ] **TT-10** — 🔴 **Ponta a ponta num browser, módulo sem `accept()`:** afirmar se a página entra em ciclo de recarregamento (F27)
- [ ] **TT-11** — 🔴 Instalado em `node_modules`: `/@fs<proj>/src/app.ts` deve dar **200**, e não 403 (F28)
- [ ] **TT-12** — Erro de sintaxe ⇒ 500 genérico, sem código-fonte na resposta (R81)
- [ ] **TT-13** — `close()` não deixa timer nem watcher vivos (RF-14)
- [ ] **TT-14** — HMR em browser real (`npm run test:hmr`)

## Ordem Sugerida

1. **T-01 → T-02** — CSP e `isWithin`: as duas bases de todas as guardas.
2. **T-03 → T-04 → T-05** — as três rotas guardadas. **TT-04 antes de T-04**: é o defeito aberto.
3. **T-06 → T-07 → T-08** — transformação e versões. **TT-07 antes de T-07.**
4. **T-09 → T-10** — registo e long-poll.
5. **T-13 → T-14 → T-15** — o cliente. **TT-10 antes de T-15.**
6. **T-16 → T-17** — resolução de raízes. Sem T-16 a ferramenta **não funciona instalada**.
7. **T-11, T-12, T-18, T-19** — watcher, fecho, cache, erro.

**Bloqueios:** T-04, T-15 e T-16 dependem das decisões 🔴. T-16 bloqueia qualquer
utilização fora do monorepo.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F28 — instalado, serve o `node_modules` e recusa a aplicação** (medido: 403 no `src/app.ts`, 200 no `hmr-guard.ts` do próprio pacote). O `bin` publicado não pode funcionar | Corrigir o cálculo do `REPO_ROOT`, ou retirar o `bin` do `package.json` até lá? |
| 🔴 2 | **F27 — ciclo de recarregamento** com um módulo sem `accept()` (metade medida no servidor) | Consumir o registo por cursor, ou o cliente deixar de pedir `since=0` após recarregar? |
| 🔴 3 | **F26 — `/@app` sem `realpath`** (medido: 200 com conteúdo externo) | Fechar a guarda na rota irmã |
| 🟡 4 | **F29/F30/F31/F32/F33** — falha silenciosa, watcher limitado à `root`, omissão divergente, `development` fora do monorepo, rebuild do cliente | Agendar; nenhuma exige decisão de produto |
