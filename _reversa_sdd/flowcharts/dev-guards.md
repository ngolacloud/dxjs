# As guardas do servidor de desenvolvimento

Cinco auditorias, cinco ficheiros de teste. Este é o módulo com o contrato de segurança mais denso do repositório — e o único cujos testes são **todos** de segurança.

| Auditoria | O que fecha | Teste |
|---|---|---|
| **M3** | travessia de caminho no `/@app/` (prefixo de string vs semântica de caminho) e dotfiles | `security-m3-path-traversal.audit.test.ts` |
| **M4** | DNS rebinding: `Host` fora da allowlist | `security-m4-host-validation.audit.test.ts` |
| **L4** | symlink de dentro do repo para fora no `/@fs/`, e fuga do código-fonte na mensagem de erro | `security-l4-fs-symlink.audit.test.ts` |
| **L5** | cursor de long-poll inválido e esperas sem tecto | `security-l5-hmr-cursor.audit.test.ts` |
| **L13** | o cliente a importar um `path` vindo do servidor sem o validar | `security-l13-hmr-guard.audit.test.ts` |

## `isWithin` — porque não `startsWith`

```mermaid
flowchart TD
    A["isWithin(abs, root)"] --> B{"isAbsolute(abs)?"}
    B -- "não" --> C["false"]
    B -- "sim" --> D["rel = relative(root, abs)"]
    D --> E{"rel começa por '..' ou é absoluto?"}
    E -- "sim" --> F["false — está fora"]
    E -- "não" --> G["true"]
```

Com `abs.startsWith(root)`, a raiz `…/app` deixava passar `…/app-x`: mesma cadeia de caracteres, pasta diferente. O vector real do teste é `%2e%2e%2f`, que o `new URL()` mantém como **um segmento opaco** (não colapsa o `..`, porque a barra também está codificada) e que o `decodeURIComponent` da rota depois restaura como `../`. 🟢 `server.ts:398-402`, `test/security-m3-path-traversal.audit.test.ts:1-8`

## As duas rotas, lado a lado

```mermaid
flowchart TD
    subgraph FS["/@fs/ — código"]
        A1["decodeURIComponent"] --> A2["isWithin(abs, REPO_ROOT)"]
        A2 --> A3["extensão em JS_EXT"]
        A3 --> A4["realpath → isWithin(real, REPO_ROOT) ✅ L4"]
        A4 --> A5["transformModule · erro → 500 genérico"]
    end
    subgraph APP["/@app/ — assets"]
        B1["decodeURIComponent"] --> B2["isWithin(abs, root)"]
        B2 --> B3["nenhum segmento começa por '.'"]
        B3 --> B4["❌ SEM realpath — F26"]
        B4 --> B5["readFile"]
    end
```

A assimetria do `B4` está **medida**: com a raiz num directório temporário e um `link.css` apontando para fora, `/@app/link.css` devolveu `200` com o conteúdo externo; o mesmo truque pelo `/@fs` devolveu `403`. 🟢

## A conta do `REPO_ROOT` (F28)

```mermaid
flowchart LR
    A["HERE = dirname(import.meta.url)"] --> B{"de onde corre?"}
    B -- "monorepo: packages/dev/src" --> C["../../.. = raiz do repositório ✅"]
    B -- "instalado: proj/node_modules/@dxjs/dev/dist" --> D["../../.. = proj/node_modules ❌"]
    D --> E["GET /@fs proj/src/app.ts → 403 Forbidden"]
    D --> F["GET /@fs proj/node_modules/… → 200"]
```

**Medido** com o `dist/index.js` publicado numa árvore `node_modules` montada de propósito. 🟢 `server.ts:70-72`
