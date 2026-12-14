# Histórias de Utilizador — índice

> **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

O dxjs é uma **biblioteca**, não uma aplicação: quem tem histórias de utilizador é quem a usa.
Por isso estes fluxos são escritos na voz de **quem constrói com o dxjs** — o actor A1
«programador consumidor» do `permissions.md` — e de **quem opera** o que foi construído, que é
o utilizador final dos exemplos (`cloud-shell`, `delonix-dx-console`, `seiva-console`).

Cada fluxo atravessa várias units. Todos os critérios de aceitação remetem para as regras
(`R…`) e os achados (`F…`) já medidos no `code-analysis.md`.

| Fluxo | Units atravessadas | 🔴 que o afectam |
|---|---|---|
| [F1 — Pintar um ecrã reactivo](f1-pintar-ecra-reactivo.md) | `core`, `dom`, `component`, `ui` | — |
| [F2 — Servir do servidor e hidratar](f2-ssr-e-hidratacao.md) | `server`, `dom`, `component`, `edge` | F42 |
| [F3 — Falar com um backend](f3-falar-com-um-backend.md) | `transport`, `openapi`, `proto`, `soap`, `seiva`, `edge`, `query` | F63, F67, F89, F90, F97, F98, F114 |
| [F4 — Acompanhar o que está a acontecer](f4-acompanhar-ao-vivo.md) | `transport`, `terminal`, `logs`, `k8s`, `stream` | F91, F118, F124, F125, F136, F137 |
| [F5 — Submeter dados validados](f5-submeter-dados-validados.md) | `forms`, `openapi`, `ui`, `i18n` | F67, F130, F131, F142, F143 |
| [F6 — Desenvolver e publicar](f6-desenvolver-e-publicar.md) | `dev`, `jsx`, `devtools`, `charts` | F81, F82, F106, F107 |
