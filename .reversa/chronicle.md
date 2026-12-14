# Crónica do dxjs

> Linha do tempo reconstruída do histórico Git (119 commits, 2026-11-05 → 2026-12-13)
> pelo Detetive do Reversa a 2026-12-14. Alimenta a `timeline.json` do `/reversa-docs`.

## Fundação

- 2026-11-05 — Primeiro commit: o núcleo reactivo de grão fino (`@dxjs/core`) e o andaime do repositório. O grafo vem antes de tudo o resto (ADR 0002).
- 2026-11-05 — Renderizador reactivo seguro e camada de componentes (F1).
- 2026-11-06 — Router por History API, completando o F1.
- 2026-11-06 — SSR, build real e prova de CSP estrita no browser (F2).
- 2026-11-06 — Camada de transporte e hidratação de grão fino (F3) — a base do ADR 0010.
- 2026-11-06 — Motor de grafo de nós para pipelines e diagramas (`@dxjs/canvas`, F5), com prova de CSP estrita em Chrome.
- 2026-11-06 — gRPC nativo e adaptadores de edge (`@dxjs/edge`, F4).

## Primeira release e auditoria

- 2026-11-24 — dxjs 1.0.0; o `ci.yml` alinha-se com o portão e ganha um fluxo de release.
- 2026-11-25 — **Auditoria de segurança**: 29 achados (H1–H5, M1–M11, L1–L13) entregues como PoC vermelho→verde (PR #4). É a decisão do ADR 0012.
- 2026-11-25 — H1 esquemas de URL, M1 `on*` inline, M2 `.prop` com HTML cru, M5 nomes XML/SOAP — ADR 0004.
- 2026-11-25 — M11: resiliência do streaming SSR por fronteira — ADR 0011.
- 2026-11-25 — `fix(server)`: o SSR deixa de chamar `@event` e `ref` ao renderizar — ADR 0009.
- 2026-11-25 — `fix(build)`: compilar `devtools` depois de `dom`; o TS2307 só aparecia em árvore limpa — ADR 0013.
- 2026-11-25 — ADR 0001 (oficial): transporte agnóstico de protocolo, porta + adaptadores.
- 2026-11-25 — v1.1.0.

## Mudança de canal

- 2026-11-26 — v1.2.0: **GitHub Release com tarballs em vez de npm** — ADR 0007.

## A frota `@dxjs/ui` e o defeito dos ícones

- 2026-11-27 — v1.3.0.
- 2026-11-27 — `fix(dom)`: cada linha de `list()` com chave passa a ser dona das suas ligações — ADR 0008.
- 2026-11-27 — `fix(dom)`: templates aninhados dentro de `<svg>` criam elementos SVG; na v1.4.0 todos os ícones do kit saíam vazios — ADR 0016.
- 2026-11-27 — v1.4.0 e v1.5.0; a documentação passa a instalar pela release, sem esm.sh, com import map.

## Consolidação

- 2026-12-04 — Trabalho de manutenção no kit.
- 2026-12-05 — Ajustes.
- 2026-12-08 — `fix(ui)`: colunas da `descriptionList` e contrastes WCAG AA no tema claro, medidos a partir do próprio `ui.css` — ADR 0014.
- 2026-12-13 — `fix(ui)`: o `appShell` deixa de tratar `search` e `topbar` como alternativas; o custo foi provado pela consola do Delonix UI — ADR 0015.
- 2026-12-13 — Instalação do Reversa 1.3.7 e arranque da engenharia reversa do projecto.
- 2026-12-14 — Fase 2 (Escavação) concluída: 24 módulos, 285 regras, 146 achados, 109 algoritmos.
