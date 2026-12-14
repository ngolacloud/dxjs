# Fluxograma — `resolve()` do router

> `packages/component/src/router.ts:205` · onde a URL vira cadeia montada. **Contém o achado F12.**

```mermaid
flowchart TD
    A["resolve()"] --> B["pathname e search de globalThis.location<br/>(omissões \"/\" e \"\" fora do browser)"]
    B --> C["query = new URLSearchParams(search)"]
    C --> D["para cada folha compilada"]
    D --> E{"re.exec(pathname)?"}
    E -- "não casa" --> D
    E -- "casa" --> F["buildLevels(c, m, pathname, query)"]
    F --> G["params: safeDecode de cada grupo<br/>escape malformado → segmento cru (L3)"]
    G --> H["⚠ F12: CORRE o loader de CADA nível<br/>— antes de qualquer guarda"]
    H --> I["key por nível = route.path + | + params DESSE nível"]
    I --> J["guardas de raiz → folha"]
    J --> K{"veredicto da guarda"}
    K -- "false" --> L["blocked = true · break"]
    K -- "string" --> M["navigate(redirect, replace: true) · return"]
    K -- "true / sem guarda" --> J
    J --> N["matchesSig.set(levels) — fim"]
    L --> O{"options.fallback e pathname ≠ fallback?"}
    O -- "sim" --> P["navigate(fallback, replace: true)"]
    O -- "não" --> Q["matchesSig.set([]) — ecrã vazio (F14)"]
```

## F12, por extenso

A ordem é `buildLevels` → guardas. Como os `loader` são executados dentro do `buildLevels`, **uma rota cuja guarda vai bloquear já disparou a sua busca de dados**. 🟢 ordem em `router.ts:211-213` e `:186-194`

Consequências a decidir com o dono do produto:

- o pedido parte para o backend numa navegação que nunca chega a acontecer;
- se o loader tiver efeito colateral (marcar como lido, registar uma visita), o efeito acontece à mesma;
- o log do backend enche-se de 403 por navegações bloqueadas no cliente.

Não é contradição com o R31 («guardas são só de UX; a autorização é do backend»), mas é uma decisão que deve estar escrita, não implícita.

## Primeira correspondência ganha

O ciclo percorre as folhas pela ordem em que o `flatten` as produziu — profundidade, pela ordem de declaração — e pára na primeira cuja expressão regular case. Não há pontuação de especificidade: **quem declara `*` cedo demais apanha tudo o que vem depois**. 🟡 inferido da estrutura do ciclo, `router.ts:208-226`
