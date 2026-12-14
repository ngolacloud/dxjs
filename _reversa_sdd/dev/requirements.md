# `dev` — `@dxjs/dev`

> **Unit:** módulo `dev` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

O servidor de desenvolvimento e o HMR. A tese do módulo é esta: **o HMR habitual
precisa de `eval`, de `new Function` ou de um WebSocket; este não precisa de nenhum.**
A única forma de reagir a uma edição é um `import()` dinâmico de um URL de mesma
origem e um `fetch` de long-poll. Por isso o servidor corre sob **a mesma CSP estrita
que o produto** — `default-src 'none'; script-src 'self'; style-src 'self';
connect-src 'self'` — sem `unsafe-eval`, sem `unsafe-inline`, e sem um único script ou
*handler* embutido. 🟢

> «Development tool only — the product it serves ships no Node.» (`package.json:4`)

`packages/dev` · 4 ficheiros de origem (565 linhas) + `bin/dxdev.mjs` (52) ·
**5 ficheiros de teste, todos auditorias de segurança** · depende de `@dxjs/edge`, com
`esbuild` como `peerDependency` · nenhum pacote depende dele. 🟢

## Responsabilidades

- Transformar módulos a pedido, mantendo o **grafo** em vez de um *bundle*. 🟢
- Versionar **por ficheiro**, para o grafo de signals sobreviver às edições. 🟢
- Notificar o browser por long-poll, sem WebSocket. 🟢
- Conter os caminhos servidos e recusar tudo o resto. 🟢
- Recusar pedidos de origem reatada por DNS. 🟢
- Não confiar na ordem que o próprio servidor manda ao cliente. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R71 | **CSP estrita em todas as respostas**, erros incluídos: o helper `headers()` escreve sempre o `DEV_CSP` | 🟢 |
| R72 | **HMR por long-poll `fetch`**, não WebSocket nem SSE — assim basta `connect-src 'self'` | 🟢 |
| R73 | **Versão por ficheiro:** editar um módulo **não** invalida o URL das suas dependências, por isso o browser reutiliza a instância de `@dxjs/core` em cache e **o grafo de signals sobrevive** | 🟢 |
| R74 | **O id do contexto hot não leva `?v=`**, por isso a re-importação reata ao mesmo registo e ao mesmo `data` | 🟢 |
| R75 | **Módulo alterado sem fronteira hot → recarregamento completo**, em vez de uma troca insegura | 🟢 |
| R76 | **O cliente não confia no `path` que o servidor manda** (achado L13): só `/@fs/` ou `/@app/`, sem esquema, sem `//`, sem `\` nem NUL, e versão finita ≥ 0; o que falhar vira recarregamento, **nunca** importação | 🟢 |
| R77 | **Contenção por semântica de caminho, não por prefixo de string** — `isWithin` compara o **relativo** (achado M3) | 🟢 |
| R78 | **O `/@fs` re-verifica o caminho REAL depois de `realpath`:** um symlink dentro do repo com alvo fora **não escapa** (achado L4) | 🟢 |
| R79 | **Dotfiles e dot-directories nunca são servidos** como *assets* (apanha `.env`, `.git/…`) | 🟢 |
| R80 | **O `/@fs` só serve extensões de JS/TS** (`.ts .tsx .js .jsx .mjs`) e só dentro do `REPO_ROOT` | 🟢 |
| R81 | **Erro de transformação → 500 genérico**; a mensagem do esbuild, que **embute o código-fonte**, vai só para o terminal (achado L4) | 🟢 |
| R82 | **Cursor inválido responde já** com o epoch actual; acima de 256 esperas devolve 204 em vez de segurar o socket (achado L5) | 🟢 |
| R83 | **Allowlist de `Host`** (loopback + host configurado), com a porta retirada e a forma IPv6 preservada (achado M4) | 🟢 |
| R84 | **O watcher ignora ficheiros fora do grafo vivo** (`served`), com 30 ms de *debounce* e lote por conjunto | 🟢 |
| R85 | **`close()` desarma tudo:** *debounce*, timers de todas as esperas e watcher | 🟢 |
| R86 | **O registo de alterações é limitado a 500 entradas**, cortadas pela frente | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | Servir módulos como **grafo**, com todos os imports externalizados | Must | O browser recebe N módulos reais, não um *bundle* |
| RF-02 | Versão **por ficheiro** no URL (`?v=N`) | Must | Editar `counter.ts` não muda o URL de `graph.ts` |
| RF-03 | O `id` do contexto hot é o caminho **sem** `?v=` | Must | A re-importação reata ao mesmo `data` |
| RF-04 | Long-poll em `/@dx/hmr?since=S`, janela de 25 000 ms | Must | Alteração ⇒ resolve já; janela fechada ⇒ 204 |
| RF-05 | Cursor não finito ou negativo ⇒ responder **já** | Must | Um `NaN` não prende o socket 25 s (L5) |
| RF-06 | Acima de 256 esperas ⇒ 204 | Must | Não segura mais ligações |
| RF-07 | `updatesSince` colapsa por caminho | Must | Dez edições ao mesmo ficheiro chegam como **uma** |
| RF-08 | `/@fs`: `isWithin(REPO_ROOT)` + extensão + **`realpath`** | Must | Symlink de dentro para fora ⇒ 403 |
| RF-09 | `/@app`: `isWithin(root)` + sem segmentos `.` | Must | `%2e%2e%2f` não escapa; `.env` nunca é servido |
| RF-10 | Guarda de `Host` com allowlist | Must | Sem `Host` ⇒ 403; `[::1]:5173` reduzido a `[::1]` |
| RF-11 | Validação da ordem de HMR no cliente | Must | `isTrustedModuleUrl` + `isValidVersion`; o que falhar vira recarregamento |
| RF-12 | Sem fronteira hot ⇒ recarregamento completo | Must | Nunca uma troca insegura |
| RF-13 | Watcher com 30 ms de *debounce*, só sobre o grafo vivo | Should | Ficheiro fora de `served` é ignorado |
| RF-14 | `close()` desarma tudo | Should | Nenhum timer nem watcher sobrevive |
| RF-15 | CSP em **todas** as respostas | Must | Incluindo 403, 404 e 500 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | CSP estrita igual à do produto, em todas as respostas | `server.ts:30-32, 86-90` | 🟢 |
| Segurança | Contenção por semântica de caminho (M3) | `server.ts:231-234, 398-402` | 🟢 |
| Segurança | `realpath` no `/@fs` (L4) | `server.ts:332-338` | 🟢 |
| Segurança | Guarda anti-*DNS-rebinding* (M4) | `server.ts:308-324` | 🟢 |
| Segurança | Mensagem de erro do esbuild **não** sai na resposta (L4) | `server.ts:341-349` | 🟢 |
| Segurança | O cliente valida a ordem do servidor (L13) | `hmr-guard.ts:9-24` | 🟢 |
| Disponibilidade | Cursor saneado e tecto de 256 esperas (L5) | `server.ts:134-136, 282-290` | 🟢 |
| Memória | Registo de alterações limitado a 500 entradas | `server.ts:159` | 🟢 |
| Desempenho | *Debounce* de 30 ms no watcher | `server.ts:163-178` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado uma edição a counter.ts
Quando o browser re-importa
Então só o URL de counter.ts mudou de versão e o grafo de signals sobrevive

Dado um pedido a /@dx/hmr?since=abc
Quando o servidor responde
Então responde JÁ com o epoch actual, sem segurar o socket

Dado 256 esperas já em curso
Quando chega mais um long-poll
Então responde 204 e manda re-sondar

Dado dez edições seguidas ao mesmo ficheiro
Quando o cliente sonda
Então recebe UMA actualização

Dado um symlink dentro do REPO_ROOT com alvo fora
Quando se pede /@fs<link>
Então responde 403 (verificação pelo caminho real)

Dado um pedido com Host: evil.example
Quando o servidor responde
Então 403, em qualquer rota

Dado uma ordem de HMR com path "https://outro/x.js"
Quando o cliente a recebe
Então recarrega a página em vez de importar

Dado um erro de sintaxe num módulo
Quando o browser pede /@fs<módulo>
Então recebe 500 genérico e a mensagem do esbuild fica no terminal
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| CSP e guardas de caminho (RF-08…RF-10, RF-15) | **Must** | São M3, M4, L4 e L5 — e os 5 ficheiros de teste do módulo são auditorias |
| Versão por ficheiro (RF-02, RF-03) | **Must** | É o que faz o HMR preservar estado; sem isto, a experiência de desenvolvimento desaparece |
| Validação no cliente (RF-11) | **Must** | É L13 |
| Long-poll com cursor saneado (RF-04…RF-07) | **Must** | Caminho vivo da ferramenta |
| Watcher (RF-13) | Should | Sem ele, HMR manual |
| `close()` (RF-14) | Should | Higiene de testes |
| WebSocket para HMR | **Won't** | Recusado: obrigaria a alargar a CSP |
| `eval`/`new Function` para trocar módulos | **Won't** | Recusado: é a tese do módulo |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `src/server.ts` (402) | `createDevServer`, `transformModule`, `isWithin`, `hostAllowed`, `updatesSince`, `serveStatic`, `close` | 🟢 |
| `src/client.ts` (131) | `createHotContext`, `applyUpdate`, `poll`, `fullReload` | 🟢 |
| `src/hmr-guard.ts` (24) | `isTrustedModuleUrl`, `isValidVersion` | 🟢 |
| `bin/dxdev.mjs` (52) | CLI | 🟢 |
| `test/*` | 5 auditorias: M3, M4, L4, L5, L13 | 🟢 |

## Referências

`code-analysis.md` cap. 7 (R71–R86, F26–F33, A36–A41) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) · `permissions.md` (actores A6 e A7) ·
`c4-containers.md` §3 · `dev/legacy-mapping.md`
