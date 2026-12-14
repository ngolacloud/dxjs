# Fluxograma — `uiLabel(key, params, overrides)`

> `packages/ui/src/labels.ts:463` · o ponto por onde passa **todo** o texto visível do kit.

```mermaid
flowchart TD
    A["uiLabel(key, params, overrides)"] --> B{"overrides?.[key] != null?"}
    B -- "sim" --> I["interpolate(own, params)"]
    B -- "não" --> C["src = registry()  ← signal do @dxjs/core"]
    C --> D{"typeof src"}
    D -- "function" --> E["hit = src(key, params)<br/>← a função nua É o resolvedor"]
    D -- "object" --> F["hit = src[key] ?? src.resolve?.(key, params)<br/>← chave escrita ganha ao resolve()"]
    D -- "null" --> G["sem registo"]
    E --> H{"hit != null?"}
    F --> H
    H -- "sim" --> I
    H -- "não" --> G
    G --> J["interpolate(DEFAULT_UI_LABELS[key], params)<br/>← inglês, objecto congelado"]
    I --> K["string final"]
    J --> K
```

## Regras que este fluxo materializa

| Regra | Onde |
|---|---|
| Explícito vence genérico: `labels` da chamada → registo → inglês | `labels.ts:463-478` |
| Numa função nua, ela própria resolve; num objecto, a chave por extenso ganha ao `resolve()` | `labels.ts:470-472` |
| `interpolate` corre **em todos** os caminhos; reaplicar o `replace` de `{name}` sobre a resposta de um resolvedor é idempotente | `labels.ts:473-477` |
| Interpolação por substituição de texto, nunca por compilação — é o que a mantém sob CSP estrita | `labels.ts:17-19` |
| Trocar de língua a meio da sessão re-deriva os bindings sem remontar, porque o registo é um signal e os rótulos são lidos dentro de *thunks* | `labels.ts:13-15` |
