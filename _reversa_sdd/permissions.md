# Matriz de Permissões — dxjs

> **Agente:** Detetive · **Fase:** Interpretação · **Nível:** Detalhado
> **Gerado:** 2026-12-14 · **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

---

## 0. Veredicto, primeiro

**O dxjs não tem RBAC nem ACL. Não tem papéis, não tem utilizadores, não tem sessões,
não tem um `can()`, não tem um guarda de rota por permissão.** 🟢

Isto foi procurado e não existe: nenhum dos 24 pacotes define papel, grupo,
*scope*, *claim*, política ou verificação de autorização. O `@dxjs/transport`
transporta o cabeçalho que a aplicação lhe der; o `@dxjs/k8s` desenha o que o
servidor lhe mandar; o `@dxjs/component` encaminha para a rota que casar.
**Nada neste kit decide se alguém pode fazer alguma coisa.** 🟢

Declarar «sem permissões, N/A» e fechar o documento seria, porém, uma meia-verdade. O
dxjs **tem** um modelo de autorização — só que o sujeito não é um utilizador: é
**código** e **dados**. A pergunta que o kit responde a toda a hora é *«esta origem
de conteúdo pode fazer isto?»*, e a resposta está em portões que são testes de
regressão. É essa a matriz que segue.

---

## 1. Os actores reais

| Actor | Quem é | Confiança que o kit lhe dá |
|---|---|---|
| **A1 · Autor do template** | As partes estáticas de `` html`…` ``, que vêm **sempre** do código-fonte | Total — é código, não dado |
| **A2 · Código da aplicação** | Quem chama `render`, `createClient`, `createForm`… | Alta — pode passar `unsafeHTML`, pode definir cabeçalhos |
| **A3 · Dados interpolados** | O que entra pelos buracos do template | **Nenhuma** — escapado por omissão |
| **A4 · Resposta do servidor** | Corpo REST/gRPC/SOAP, evento SSE, objecto k8s | **Nenhuma** — é A3 com outro nome |
| **A5 · Processo SSR** | O renderizador no servidor | Restrita — não pode correr nada do cliente |
| **A6 · Mensagem do dev server** | A ordem de HMR enviada ao cliente | **Nenhuma** — validada antes de se importar |
| **A7 · Pedido ao dev server** | Qualquer pedido HTTP à porta de desenvolvimento | **Nenhuma** até provar o `Host` |

---

## 2. A matriz

Linhas: capacidade. Colunas: actor. ✅ pode · ❌ recusado por portão · ⚠️ pode, mas
exige opção explícita.

| Capacidade | A1 autor | A2 app | A3 dados | A4 servidor | A5 SSR | A6 HMR | A7 pedido dev | Portão que decide | Conf. |
|---|---|---|---|---|---|---|---|---|---|
| Definir a **estrutura** do DOM | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | templates só com literais do código (R23) | 🟢 |
| Interpolar dados dentro de `<script>` / `<style>` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | detector de texto cru: recusa, não há escape seguro de CSS/JS (auditoria L1) | 🟢 |
| Inserir **HTML cru** | ✅ | ⚠️ `unsafeHTML` | ❌ | ❌ | ⚠️ | ❌ | ❌ | escape por omissão (R25–R27) | 🟢 |
| Inserir HTML cru **durante a hidratação** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | a hidratação recusa `.prop` com HTML cru (M2) | 🟢 |
| Compilar **código a partir de dados** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | portão `no-eval` — recusa a entrega (P1) | 🟢 |
| Pôr um **`on*` inline** no HTML | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | o SSR deixou de emitir `on*` (M1) | 🟢 |
| Usar esquema `javascript:` / `data:` em `href`/`src`/`action` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | lista branca de esquemas, cliente **e** SSR (H1) | 🟢 |
| **Correr** um `@event` ou um `ref` | ✅ (no cliente) | ✅ | ❌ | ❌ | **❌** | ❌ | ❌ | descartados antes de se tocar no valor, nos 3 renderizadores (`99e7d76`) | 🟢 |
| Pôr uma **fórmula** num CSV exportado | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `= + - @ TAB CR` prefixado com apóstrofo (R1, H3) | 🟢 |
| Escolher **nome de etiqueta/operação** SOAP | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | escapado/validado antes do envelope (M5) | 🟢 |
| **Ler ficheiros** do repositório | — | — | — | — | — | — | ⚠️ só dentro do `REPO_ROOT` | `isWithin` + `realpath` + extensão JS (L4) | 🟢 |
| Ler **ficheiro oculto** (`.env`, `.git/…`) | — | — | — | — | — | — | ❌ | qualquer segmento começado por `.` → 403 (`server.ts:236`) | 🟢 |
| Falar com o dev server de **outra origem** | — | — | — | — | — | — | ❌ | guarda anti-*DNS-rebinding*: `Host` fora de `localhost`/`127.0.0.1`/`[::1]` → 403 | 🟢 |
| Mandar o cliente **importar um módulo** | — | ✅ | ❌ | ❌ | — | ⚠️ só `/@fs/…` ou `/@app/…` | — | `isTrustedModuleUrl` + `isValidVersion` (L13) | 🟢 |
| **Repetir** uma escrita não idempotente | — | ⚠️ opt-in | ❌ | ❌ | — | — | — | portão de idempotência (M8) | 🟢 |
| **Reabrir** um stream em ciclo apertado | — | — | ❌ | ❌ | — | — | — | tecto + jitter; `retry:0` ignorado (M6) | 🟢 |
| Fazer o processo **crescer sem limite** | — | ⚠️ configurável | ❌ | ❌ | ⚠️ `concurrency` | — | — | buffer SSE limitado (M7), anel de registos, 8 cargas em voo, regex limitado (H2) | 🟢 |
| **Pendurar** a resposta SSR | — | — | ❌ | ❌ | ❌ | — | — | `loadBounded`: timeout 30 s + `AbortSignal` (M11) | 🟢 |
| Transmitir credencial **em silêncio** | — | ❌ | — | — | — | — | — | `wsAdapter.auth` vai como *frame* de autorização, nunca descartado em silêncio (M9) | 🟢 |

### 2.1 Como ler esta matriz

Todas as células ❌ desta tabela têm **um teste de regressão vermelho→verde** por
trás: a auditoria de 2026-11-25 (`H1–H5`, `M1–M11`, `L1–L13`) foi entregue como
casos de teste, não como relatório. O portão `npm run check` corre-os (375 testes à
data da auditoria) e **recusa a entrega** se algum cair. 🟢

É este o sentido em que o dxjs «tem permissões»: o que é proibido não está escrito
numa política, está escrito num teste que falha.

---

## 3. O que o kit **não** faz, e que é fácil presumir que faz

Tabela de desengano. Cada linha é uma presunção plausível que a medição desmente.

| Presunção | Realidade medida | Conf. |
|---|---|---|
| «O `@dxjs/k8s` filtra os objectos que o utilizador pode ver» | Desenha tudo o que o `apply`/`reset` lhe der. O filtro é do servidor da API. | 🟢 |
| «O router recusa rotas sem permissão» | Casa padrões e monta. Não há `beforeEnter`, nem guarda, nem redireccionamento por papel. | 🟢 |
| «O `@dxjs/transport` trata do *login*» | Transporta o cabeçalho que lhe derem. Não há *refresh*, nem *store* de sessão, nem renovação. | 🟢 |
| «O `@dxjs/forms` valida do lado seguro» | Valida no cliente, para o utilizador. Não substitui validação no servidor. | 🟢 |
| «A CSP estrita é imposta pelo kit» | O kit **torna-a possível** (sem `eval`, sem `on*` inline). Quem a **envia** é o servidor que serve a página. | 🟢 |
| «O guarda do dev server protege produção» | Só existe no `@dxjs/dev`. Em produção não há dev server nenhum. | 🟢 |

---

## 4. Lacunas 🔴

| ID | Lacuna | Porque importa | Quem decide |
|---|---|---|---|
| 🔴 **P-L1** | Não há documento que diga «o dxjs não faz autorização — é da aplicação». O `DESIGN.md` §10 fala de segurança, não de autorização. | Sem essa frase, um consumidor presume que presumir é seguro. É a lacuna D-L2 do `domain.md`. | Dono do produto |
| 🔴 **P-L2** | Não existe orientação (nem exemplo) de como montar um guarda de rota por papel sobre o `@dxjs/component`. | É o pedido mais previsível de qualquer consola. Hoje cada consumidor inventa o seu. | Dono do produto |
| 🔴 **P-L3** | A CSP recomendada não está publicada como cabeçalho pronto a copiar: está implícita nos testes `e2e/csp/`. | O kit paga o preço de não ter `eval` e não colhe o benefício se o consumidor servir a página sem CSP. | Engenharia |
| 🔴 **P-L4** | O `wsAdapter` tem o caminho de autenticação medido (M9), mas não há máquina de estado nem política de renovação de credencial no canal. | Ver `state-machines.md` M-L2. | Engenharia |

---

## 5. Rastreabilidade

| Artefacto | Relação |
|---|---|
| `_reversa_sdd/domain.md` §3 | P1–P3, P6, P8, P9 são os princípios que esta matriz instancia |
| `_reversa_sdd/code-analysis.md` cap. 3 (`dom`) | R23–R30, as regras de segurança do renderizador |
| `_reversa_sdd/code-analysis.md` cap. 7 (`dev`) | R71–R86, os guardas do servidor de desenvolvimento |
| `DESIGN.md` §10 | «Segurança (portão obrigatório)» — o enquadramento do autor |
| Commit `Security audit 2026-11-25 (H1–H5, M1–M11, L1–L13)` (PR #4) | A origem da maioria das células ❌ |
