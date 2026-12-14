# `dev` — Design Técnico

> **Unit:** módulo `dev` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Assinatura | Observação |
|---|---|---|
| `createDevServer` | `({ entry, root?, port?, host?, css?, title? })` | Devolve o servidor com `close()` |
| `createHotContext` | `(id: string)` | No cliente; `id` **sem** `?v=` |
| `isTrustedModuleUrl` | `(path: unknown) => path is string` | Puro, isolado para ser testável |
| `isValidVersion` | `(version: unknown) => version is number` | Puro |
| `dxdev` | CLI | `bin/dxdev.mjs` |

### Rotas

| Rota | Serve | Guardas |
|---|---|---|
| `/` | a página | CSP |
| `/@fs/<abs>?v=N` | módulo transformado | `isWithin(REPO_ROOT)` + extensão JS/TS + **`realpath`** |
| `/@app/<rel>` | *asset* da aplicação | `isWithin(root)` + sem segmentos `.` · 🔴 **sem `realpath`** (F26) |
| `/@dx/client.js` | o runtime de HMR | reconstruído a cada pedido (🟡 F33) |
| `/@dx/hmr?since=S` | long-poll | cursor saneado + tecto de 256 esperas |

## Fluxo Principal

### A36 · Transformação por módulo com imports externalizados (`server.ts:182-226`) 🟢

```mermaid
flowchart TD
  A["GET /@fs&lt;abs&gt;?v=N"] --> B["esbuild.build({entryPoints:[abs], bundle:true})"]
  B --> C["plugin dx-externalize · onResolve filtro /.*/"]
  C --> D{"args.kind === entry-point?"}
  D -- sim --> E["null: é o próprio módulo"]
  D -- não --> F{"pluginData === DX_RESOLVE_SKIP?"}
  F -- sim --> G["null: deixa o esbuild resolver (corta a recursão)"]
  F -- não --> H["build.resolve(path, {pluginData: DX_RESOLVE_SKIP})"]
  H --> I["served.add(r.path)"]
  I --> J["devolve {path: '/@fs'+r.path+'?v='+versionOf(r.path), external:true}"]
  J --> K["o browser recebe um GRAFO de módulos reais, não um bundle"]
  K --> L["banner: import {createHotContext} from '/@dx/client.js'"]
```

O `bundle: true` existe **só para o plugin ver todos os imports**; como todos saem
`external`, não se junta nada. É o grão de que o HMR precisa.

O símbolo `DX_RESOLVE_SKIP` resolve um problema concreto: o `onResolve` chama
`build.resolve`, que voltaria a passar pelo mesmo `onResolve` — recursão infinita. A
marca diz ao plugin «este pedido é meu, deixa o esbuild tratá-lo» (`:106-108`).

### A37 · Versão por ficheiro — porque é que os signals sobrevivem 🟢

**A decisão central do módulo**, escrita por extenso (`server.ts:9-11`, `client.ts:94-97`):

```mermaid
flowchart LR
  subgraph ANTES["edição do counter.ts"]
    A1["/@fs/…/counter.ts?v=1"]
    A2["/@fs/…/core/graph.ts?v=1"]
  end
  subgraph DEPOIS["só a versão do editado muda"]
    B1["/@fs/…/counter.ts?v=2 ← re-importado"]
    B2["/@fs/…/core/graph.ts?v=1 ← MESMO URL"]
  end
  A1 --> B1
  A2 --> B2
  B2 --> C["o browser reutiliza o módulo em cache:<br/>a MESMA instância de @dxjs/core,<br/>logo o mesmo grafo de signals"]
```

Se a versão fosse **global**, o URL de `graph.ts` mudava também, o browser carregava um
**segundo** `@dxjs/core`, e o signal guardado no `hot.data` ficava ligado ao grafo
antigo — **reactividade morta**.

### A38 · Long-poll com cursor saneado (`server.ts:281-305`) 🟢

```mermaid
flowchart TD
  A["GET /@dx/hmr?since=S"] --> B["raw = Number(S ?? 0)"]
  B --> C{"finito e ≥ 0?"}
  C -- não --> D["responde JÁ: um cursor NaN manteria o socket preso 25 s (L5)"]
  C -- sim --> E{"epoch > since?"}
  E -- sim --> F["responde já com as actualizações"]
  E -- não --> G{"waiters.length ≥ 256?"}
  G -- sim --> H["204: não segura, manda re-sondar (L5)"]
  G -- não --> I["segura a ligação: Promise com timer de 25 000 ms"]
  I --> J{"o que acontece primeiro?"}
  J -- "chega uma alteração" --> K["flushWaiters(): limpa o timer e resolve"]
  J -- "a janela fecha" --> L["204 e remove-se da lista"]
```

O `updatesSince` colapsa o registo **por caminho** (`Map` caminho → última versão), por
isso dez edições ao mesmo ficheiro chegam como uma (`:138-142`).

### A39 · Contenção de caminhos (`server.ts:229-248, 327-353`) 🟢

```mermaid
flowchart TD
  A[pedido] --> B{rota}
  B -- "/@fs/…" --> C[decodeURIComponent]
  C --> D{"isWithin(abs, REPO_ROOT) e extensão JS/TS?"}
  D -- não --> E[403]
  D -- sim --> F["real = await realpath(abs)"]
  F --> G{"isWithin(real, REPO_ROOT)?"}
  G -- não --> H["403 — symlink de dentro para fora não escapa (L4)"]
  G -- sim --> I[transformModule]
  B -- "/@app/…" --> J[decodeURIComponent]
  J --> K{"isWithin(abs, root)?"}
  K -- não --> L["403 — por semântica de caminho, não por prefixo (M3)"]
  K -- sim --> M{"algum segmento começa por '.'?"}
  M -- sim --> N["403 — .env, .git nunca são assets"]
  M -- não --> O["readFile — SEM re-verificar o caminho real (F26)"]
```

O `isWithin` compara o **caminho relativo**, não o prefixo: com `startsWith(root)`, uma
raiz `…/app` deixava passar `…/app-x` — e é exactamente esse o vector do teste M3
(`%2e%2e%2f`, que o WHATWG URL mantém como segmento opaco e o `decodeURIComponent`
depois restaura).

### A40 · Guarda de DNS-rebinding (`server.ts:308-324`) 🟢

Sem `Host` ⇒ 403 (o HTTP/1.1 exige-o). Com `Host`: minúsculas e `trim`; se começa por
`[`, mantém a forma IPv6 (`[::1]:5173` → `[::1]`), senão `split(':', 1)[0]`
(`localhost:5173` → `localhost`). A allowlist é `localhost`, `127.0.0.1`, `[::1]`,
`::1`, mais o `host` configurado.

### A41 · Contexto hot que sobrevive à troca (`client.ts:39-101`) 🟢

```mermaid
flowchart TD
  A["módulo re-importado"] --> B["createHotContext(id)"]
  B --> C{"registry tem o id?"}
  C -- não --> D["cria {data:{}, accepted:false, cb:null, disposeCb:null}"]
  C -- sim --> E["reata ao registo existente — o data é o MESMO objecto"]
  E --> F["disposeCb = null: a nova corrida volta a registar o seu teardown"]
  D --> G["devolve {data, accept, dispose, invalidate}"]
  F --> G
  G --> H["applyUpdate: dispose(data) → import(path+'?v='+version) → cb(mod)"]
```

## Fluxos Alternativos

- **Módulo sem `accept()`:** recarregamento completo (R75) — 🔴 e hoje em **ciclo** (F27).
- **Ordem de HMR inválida:** recarregamento, nunca importação (R76).
- **Erro de transformação:** 500 genérico; o detalhe fica no terminal (R81).
- **Ficheiro alterado fora de `served`:** ignorado (R84) — 🟡 e fora da `root`, também (F30).

## Dependências

- **`@dxjs/edge`** — a camada de servidor. 🟢
- **`esbuild`** como `peerDependency` — transformação e empacotamento do cliente. 🟢
- **Nada do motor:** o `dev` não depende de `core` nem de `dom`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| HMR sem `eval` e sem WebSocket — só `import()` e long-poll | `server.ts:12-17` | 🟢 |
| A mesma CSP do produto, em **todas** as respostas | `server.ts:30-32, 86-90` | 🟢 |
| Versão **por ficheiro**, não global | `server.ts:118-122` | 🟢 |
| `bundle: true` só para ver os imports; tudo externalizado | `server.ts:182-226` | 🟢 |
| `DX_RESOLVE_SKIP` para cortar a recursão do `onResolve` | `server.ts:106-108` | 🟢 |
| Contenção por caminho relativo (`isWithin`), não por prefixo | `server.ts:398-402` | 🟢 |
| Validação da ordem no **cliente**, em funções puras isoladas | `hmr-guard.ts` | 🟢 |
| Detalhe do erro de build fora da resposta HTTP | `server.ts:341-349` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `versions` | servidor | `Map` caminho → versão; só o editado incrementa |
| `served` | servidor | Conjunto de caminhos do grafo vivo (acumula **todo** o repo) |
| `epoch` | servidor | Contador global de alterações |
| registo de alterações | servidor | Até **500** entradas, cortadas pela frente |
| `waiters` | servidor | Até **256** esperas, cada uma com timer de 25 000 ms |
| `registry` | cliente | `id` → `{data, accepted, cb, disposeCb}`; o `data` **sobrevive** à troca |
| `next` | cliente | Cursor do long-poll — 🔴 avança **antes** de aplicar (F29) |

## Observabilidade

Um `console.log` no caminho feliz do cliente (`client.ts:100`). 🔴 **Nada no caminho de
falha** — ver F29.

## Riscos e Lacunas

- 🔴 **F26 — A guarda L4 ficou só em metade das rotas: o `/@app/` não re-verifica o caminho real.** O `serveStatic` faz `isWithin` e o teste dos dotfiles, e depois `readFile` **directo**, sem `realpath`. **Medido:** sonda com raiz em `tmp` e link `link.css` → ficheiro externo: `/@app/link.css` devolveu **200 e o conteúdo externo**, enquanto o mesmo truque pelo `/@fs` devolveu **403**. É o mesmo defeito que a auditoria L4 fechou, deixado em aberto na rota irmã. Ambiente de desenvolvimento, só loopback e com a guarda de `Host` — mas a raiz da aplicação é terreno do programador, e `node_modules` **costuma estar cheio de symlinks** (é assim que os workspaces npm funcionam).
- 🔴 **F27 — Um módulo editado sem `accept()` põe o browser num ciclo de recarregamento.** O registo de alterações **não é consumido**: `since=0` devolve sempre tudo o que mudou desde o arranque. **Medido:** três pedidos seguidos a `/@dx/hmr?since=0` depois de uma edição devolveram as três vezes `epoch 1 · 1 actualização`. No cliente, `applyUpdate` com `!reg.accepted` chama `fullReload()`; a página recarrega, o `poll(0)` recebe a mesma actualização, e recomeça. **O sintoma é a página a piscar sem parar até reiniciar o servidor.** A metade do servidor está medida; a do cliente é leitura directa — falta a prova de ponta a ponta.
- 🔴 **F28 — Instalado como dependência, o servidor recusa a própria aplicação e serve o `node_modules`.** O `REPO_ROOT` é `resolve(HERE, "..","..","..")`: a partir de `<proj>/node_modules/@dxjs/dev/dist` isso dá **`<proj>/node_modules`**, não a raiz do projecto. **Medido** com o `dist/index.js` publicado numa árvore `node_modules` montada de propósito: `GET /@fs<proj>/src/app.ts` → **403**; `GET /@fs<proj>/node_modules/@dxjs/dev/src/hmr-guard.ts` → **200**. Dentro do monorepo a conta dá certo e por isso **nenhum portão a apanha** — mas o `package.json` publica um `bin` (`dxdev`) que não pode funcionar. **Exactamente invertido: serve a biblioteca e recusa a aplicação.**
- 🟡 **F29 — Uma actualização a quente falhada é silenciosa e nunca é repetida.** O `catch` do `poll` não regista nada, e o cursor `next` já tinha avançado para `msg.epoch` **antes** do laço: a actualização que rebentou não volta a ser oferecida. O programador fica sem sinal nenhum vindo do dxjs.
- 🟡 **F30 — O watcher cobre apenas a `root`.** O `served` acumula caminhos de **todo** o repositório, mas o `watch` é só sobre `root`. **Editar um pacote do monorepo fora da raiz da aplicação não dispara HMR, em silêncio** — o caso de uso mais provável a seguir ao primeiro.
- 🟡 **F31 — A omissão da `root` diverge entre o código e a sua própria documentação:** o comentário diz «the entry's directory's **parent**»; o código faz `dirname(entryAbs)`. O `bin` segue o comentário.
- 🟡 **F32 — O `"development": "./src/index.ts"` não carrega a partir de `node_modules`:** o Node recusa *type stripping* lá dentro (medido: `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`). Encadeia com F28.
- 🟡 **F33 — O `/@dx/client.js` é reconstruído com esbuild a cada pedido**, sem cache.
