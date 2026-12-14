# Mapeamento do legado — módulo `dev`

**Pacote:** `@dxjs/dev@1.5.0` · `packages/dev` · 4 ficheiros de origem (565 linhas) + `bin/dxdev.mjs` (52) · 5 ficheiros de teste, **todos auditorias de segurança** · depende de `@dxjs/edge`, com `esbuild` como `peerDependency`.
**Sem ADR próprio.** O contrato está nos comentários de cabeçalho e nos cinco testes de auditoria.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createDevServer` | `src/server.ts:110` | fábrica do servidor; devolve `DevServer` |
| `DEV_CSP` | `src/server.ts:30` | a CSP estrita, exportada para quem quiser reaproveitá-la |
| `createHotContext` | `src/client.ts:44` | servido ao browser, não exportado pelo `index.ts` |
| `isTrustedModuleUrl` | `src/hmr-guard.ts:10` | guarda pura, exportada para o teste L13 |
| `isValidVersion` | `src/hmr-guard.ts:22` | guarda pura, exportada para o teste L13 |
| `dxdev` (CLI) | `bin/dxdev.mjs` | `dxdev <entry.ts> [--port] [--host] [--root] [--css] [--title]` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `transformModule` | `server.ts:201` | um `esbuild.build` por módulo, com os imports externalizados |
| `externalize` (plugin) | `server.ts:182` | reescreve cada import para `/@fs…?v=N` |
| `DX_RESOLVE_SKIP` | `server.ts:108` | corta a recursão do `build.resolve` dentro do próprio `onResolve` |
| `updatesSince` | `server.ts:138` | colapsa o registo por caminho |
| `flushWaiters` | `server.ts:144` | resolve todas as esperas pendentes |
| `recordChanges` | `server.ts:153` | sobe a versão, o epoch, e corta o registo aos 500 |
| `onFsEvent` | `server.ts:166` | *debounce* de 30 ms; ignora o que não está em `served` |
| `serveStatic` | `server.ts:229` | assets da raiz, com as guardas M3 |
| `indexHtml` | `server.ts:251` | o documento gerado, com o entry versionado |
| `hostAllowed` | `server.ts:314` | allowlist de `Host` (M4) |
| `isWithin` | `server.ts:398` | contenção por semântica de caminho |
| `applyUpdate` | `client.ts:73` | valida, faz teardown, re-importa |
| `poll` | `client.ts:108` | o laço de long-poll |

## Testes de auditoria — o contrato escrito como teste

| Ficheiro | Linhas | O que fixa |
|---|---:|---|
| `security-m3-path-traversal.audit.test.ts` | 74 | `%2e%2e%2f` para um irmão com o mesmo prefixo → 403; `.env` → 403; asset legítimo → 200 |
| `security-m4-host-validation.audit.test.ts` | 60 | `Host` de atacante → 403; `localhost:5173`, `127.0.0.1:5173`, `[::1]:5173` → 200; host configurado aceite, outro recusado |
| `security-l4-fs-symlink.audit.test.ts` | 55 | symlink de dentro para fora → 403 e conteúdo nunca servido; erro de build → 500 sem ecoar a origem |
| `security-l5-hmr-cursor.audit.test.ts` | 51 | `?since=abc\|-5\|NaN` → resposta imediata; 257.ª espera → 204 |
| `security-l13-hmr-guard.audit.test.ts` | 36 | a matriz de aceitação/recusa das duas guardas puras |

**Não há um único teste funcional de unidade neste pacote.** O comportamento feliz é coberto pelo e2e `e2e/hmr/hmr.test.mjs`, que num browser real edita o módulo no disco e exige: cabeçalho actualizado, `count` preservado, sentinela de «não houve reload» intacta, reactividade viva depois da troca, **zero violações de CSP** e zero erros de página. 🟢 `e2e/hmr/hmr.test.mjs:44-100`

## Onde mexer, se for preciso mexer

| Mudança pretendida | Ficheiro e âncora | Cuidado |
|---|---|---|
| Fechar o symlink no `/@app/` | `server.ts:238` (antes do `readFile`) | F26; copiar o padrão de `:335-338` — `realpath` e re-verificar `isWithin(real, root)` |
| Acabar com o ciclo de recarregamento | `server.ts:288` ou `client.ts:83` | F27; ou o servidor deixa de reoferecer o que um cursor novo não precisa, ou o cliente distingue «nunca vi» de «mudou agora» |
| Fazer o pacote funcionar instalado | `server.ts:70-72` (`REPO_ROOT`) | F28; a raiz tem de vir da `root`/`entry` ou de uma opção, não da posição do próprio ficheiro |
| Dar sinal de erro de build no browser | `client.ts:118-122` | F29; hoje o `catch` é mudo e o cursor já avançou |
| Vigiar também as dependências | `server.ts:372` (`watch(root, …)`) | F30; o `served` já tem os caminhos certos — falta vigiá-los |
| Mudar a CSP | `server.ts:30-32` | é a mesma postura que o produto promete; o e2e de HMR falha a qualquer violação |

## Dependentes

**Nenhum.** É ferramenta, não biblioteca: o `package.json` diz «node-only dev tool (imports `node:*`, esbuild); no browser condition — never bundle this into a browser app». 🟢 `packages/dev/package.json` (`//exports`)
