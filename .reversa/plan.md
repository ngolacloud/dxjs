# Plano de Exploração — dxjs

> Criado pelo Reversa em 2026-12-13
> Marque cada tarefa com ✅ quando concluída.
> Você pode editar este plano antes de iniciar: adicione, remova ou reordene tarefas conforme necessário.

---

## Fase 1: Reconhecimento 🔍

- [x] ✅ **Scout** — Mapeamento de estrutura de pastas e tecnologias
- [x] ✅ **Scout** — Análise de dependências e gerenciadores de pacotes
- [x] ✅ **Scout** — Identificação de entry points, CI/CD e configurações

## Decisão de organização das specs 🗂️

> Entre o Scout e o Arqueólogo, o Reversa pergunta como você quer organizar as specs (por módulo, caso de uso, endpoint, híbrida, por features ou customizada). A escolha fica persistida em `.reversa/config.toml` na seção `[specs]` e não será reperguntada em execuções futuras. Para reapresentar o menu, remova manualmente a seção.

## Alma do projeto (opcional) 🫀

> Logo após o Scout e a decisão de organização, o Reversa oferece rodar o `/reversa-extract-soul`, que gera `soul.md` com propósito, entidades centrais e decisões fundadoras. É leve, não substitui o Arqueólogo e não precisa ser marcado neste plano.

## Fase 2: Escavação 🏗️

> Preenchida pelo Scout em 2026-12-13: um item por workspace `@dxjs/*` (24 módulos), por ordem alfabética.
> Sugestão de ordem de execução por peso: `ui` (6 603 linhas), `transport` (1 277), `server` (858), `dom` (776) primeiro; as folhas pequenas depois.

- [x] ✅ **Arqueólogo** — Módulo `canvas`
- [x] ✅ **Arqueólogo** — Módulo `charts`
- [x] ✅ **Arqueólogo** — Módulo `component`
- [x] ✅ **Arqueólogo** — Módulo `core`
- [x] ✅ **Arqueólogo** — Módulo `dev`
- [x] ✅ **Arqueólogo** — Módulo `devtools`
- [x] ✅ **Arqueólogo** — Módulo `dom`
- [x] ✅ **Arqueólogo** — Módulo `edge`
- [x] ✅ **Arqueólogo** — Módulo `forms`
- [x] ✅ **Arqueólogo** — Módulo `i18n`
- [x] ✅ **Arqueólogo** — Módulo `jsx`
- [x] ✅ **Arqueólogo** — Módulo `k8s`
- [x] ✅ **Arqueólogo** — Módulo `logs`
- [x] ✅ **Arqueólogo** — Módulo `openapi`
- [x] ✅ **Arqueólogo** — Módulo `proto`
- [x] ✅ **Arqueólogo** — Módulo `query`
- [x] ✅ **Arqueólogo** — Módulo `seiva`
- [x] ✅ **Arqueólogo** — Módulo `server`
- [x] ✅ **Arqueólogo** — Módulo `shell`
- [x] ✅ **Arqueólogo** — Módulo `soap`
- [x] ✅ **Arqueólogo** — Módulo `stream`
- [x] ✅ **Arqueólogo** — Módulo `terminal`
- [x] ✅ **Arqueólogo** — Módulo `transport`
- [x] ✅ **Arqueólogo** — Módulo `ui`

## Fase 3: Interpretação 🧠

- [x] ✅ **Detetive** — Arqueologia Git e ADRs retroativos (16 ADRs, `_reversa_sdd/adrs/` + `.reversa/chronicle.md`)
- [x] ✅ **Detetive** — Regras de negócio implícitas e máquinas de estado (`domain.md`, `state-machines.md`)
- [x] ✅ **Detetive** — Matriz de permissões (RBAC/ACL) (`permissions.md` — sem RBAC: matriz de capacidades por actor)
- [x] ✅ **Arquiteto** — Diagramas C4 (Contexto, Containers, Componentes)
- [x] ✅ **Arquiteto** — Integrações externas (`integrations.md`) + `architecture.md` e `deployment.md`
      <!-- ERD cortado a pedido do utilizador (2026-12-13): o dxjs não tem base de dados -->
- [x] ✅ **Arquiteto** — Spec Impact Matrix (`traceability/spec-impact-matrix.md`)

## Fase 4: Geração 📝

- [x] **Redator** — Specs SDD por componente (24 units × 3 ficheiros canónicos + 7 edge-cases)
- [x] **Redator** — User Stories (6 fluxos + índice)
- [x] **Redator** — Code/Spec Matrix

## Fase 5: Revisão ✅

- [x] **Revisor** — Revisão cruzada de specs (24 units + 13 globais; Codex indisponível)
- [x] **Revisor** — Lacunas levantadas: `questions.md` (39) e `gaps.md` — por responder
- [x] **Revisor** — Relatório de confiança final (76%)

---

## Agentes Independentes

> Execute estes agentes quando os recursos estiverem disponíveis — podem rodar em qualquer fase.

- [x] **Visor** — Interface a partir de execução real (48 capturas, 7 units, F148)
- [x] **Design System** — 87 tokens, 5 artefactos (F149, F150)

---

## Próximo passo

Após o Time de Descoberta concluir e o `_reversa_sdd/` estar populado, você pode disparar um dos fluxos seguintes:

- `/reversa-migrate`: orquestrador do **Time de Migração** (Paradigm Advisor → Curator → Strategist → Designer → Screen Translator → Inspector). Gera as specs do sistema novo. Saída em `_reversa_sdd/migration/` e `_reversa_sdd/screens/`.
- `/reversa-reconstructor`: gera plano bottom-up para reimplementar o software a partir das specs do legado (uma tarefa por sessão).
