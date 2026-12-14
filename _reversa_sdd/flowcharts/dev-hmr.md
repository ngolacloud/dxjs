# O canal de HMR — long-poll e aplicação da actualização

## Lado do servidor: `/@dx/hmr`

🟢 `server.ts:281-305`

```mermaid
flowchart TD
    A["GET /@dx/hmr?since=S"] --> B["raw = Number(S ?? 0)"]
    B --> C{"Number.isFinite(raw) e raw ≥ 0?"}
    C -- "não" --> D["200 {epoch, updatesSince(0)} JÁ<br/>um NaN segurava o socket 25 s (L5)"]
    C -- "sim" --> E["since = Math.floor(raw)"]
    E --> F{"epoch &gt; since?"}
    F -- "sim" --> G["200 com as actualizações acumuladas"]
    F -- "não" --> H{"waiters.length ≥ 256?"}
    H -- "sim" --> I["204 — não segura (L5)"]
    H -- "não" --> J["waiters.push({since, resolve, timer de 25 000 ms})"]
    J --> K{"primeiro a acontecer"}
    K -- "recordChanges" --> L["flushWaiters: clearTimeout + resolve {epoch, updatesSince(since)}"]
    K -- "o timer" --> M["remove-se da lista e resolve null → 204"]
```

`updatesSince` colapsa por caminho num `Map`, por isso dez gravações ao mesmo ficheiro chegam como **uma** actualização com a versão mais recente. 🟢 `server.ts:138-142`

## Lado do cliente: `poll` e `applyUpdate`

🟢 `client.ts:73-124`

```mermaid
flowchart TD
    A["poll(since)"] --> B["fetch('/@dx/hmr?since=' + since, {cache: 'no-store'})"]
    B --> C{"status"}
    C -- "200" --> D["next = msg.epoch"]
    D --> E["para cada update: await applyUpdate(u)"]
    C -- "204" --> F["nada mudou na janela"]
    B -- "excepção" --> G["sleep(1000) — SEM registar nada (F29)"]
    E --> H["poll(next) — recursão sem await, sem crescer a pilha"]
    F --> H
    G --> H
```

```mermaid
flowchart TD
    A["applyUpdate(u)"] --> B{"isTrustedModuleUrl(u.path) e isValidVersion(u.version)?"}
    B -- "não" --> C["fullReload() — nunca importa o que não reconhece (L13)"]
    B -- "sim" --> D["reg = registry.get(u.path)"]
    D --> E{"existe e reg.accepted?"}
    E -- "não" --> F["fullReload() — sem fronteira hot não há troca segura<br/>⚠ com o registo não consumido, isto cicla (F27)"]
    E -- "sim" --> G{"reg.disposeCb?"}
    G -- "sim" --> H["disposeCb(reg.data) dentro de try/catch"]
    G -- "não" --> I["segue"]
    H --> I
    I --> J["mod = await import(u.path + '?v=' + u.version)"]
    J --> K{"reg.cb?"}
    K -- "sim" --> L["cb(mod) — recebe o namespace fresco"]
    K -- "não" --> M["auto-aceite: o topo do módulo já voltou a correr"]
    L --> N["console.log('[dxjs] hot update → …')"]
    M --> N
```

## O ciclo de recarregamento (F27)

```mermaid
flowchart TD
    A["edição de um módulo SEM accept()"] --> B["changeLog guarda a alteração"]
    B --> C["o cliente recebe-a e chama fullReload()"]
    C --> D["página nova: registry vazio, poll(0)"]
    D --> E["o servidor responde com updatesSince(0)<br/>— o registo NÃO foi consumido"]
    E --> F["a mesma actualização outra vez"]
    F --> C
```

**Medido** no servidor: três pedidos seguidos a `/@dx/hmr?since=0` depois de uma edição devolveram as três vezes `epoch 1 · 1 actualização`. 🟢
