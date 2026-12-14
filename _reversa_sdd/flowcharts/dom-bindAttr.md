# Fluxograma — `bindAttr(el, name, value, ds)`

> `packages/dom/src/dom.ts:139` · o guarda-portão de tudo o que entra num atributo.

```mermaid
flowchart TD
    A["bindAttr(el, name, value)"] --> B{"name === ref?"}
    B -- "sim" --> C["remove o atributo<br/>chama value(el) UMA vez — não reactivo"]
    B -- "não" --> D{"primeiro caractere"}
    D -- "@" --> E["addEventListener(type, handler)<br/>disposer remove o listener"]
    D -- "." --> F{"isUnsafeProp(prop)?"}
    F -- "innerHTML/outerHTML/srcdoc" --> G["RECUSA em silêncio (M2)"]
    F -- "segura" --> H["effect: el[prop] = val(value)"]
    D -- "?" --> I["effect: el.toggleAttribute(attr, !!val(value))"]
    D -- "outro" --> J{"/^on/i.test(name)?"}
    J -- "sim" --> K["RECUSA e remove o atributo (M1)<br/>— o único caminho de evento é @"]
    J -- "não" --> L["effect sobre o valor"]
    L --> M{"v == null ou v === false?"}
    M -- "sim" --> N["removeAttribute(name)"]
    M -- "não" --> O["s = (v === true) ? \"\" : String(v)"]
    O --> P{"isUrlAttr(name)?"}
    P -- "sim" --> Q["setAttribute(name, sanitizeUrl(s)) (H1)"]
    P -- "não" --> R["setAttribute(name, s)"]
```

## Os três achados de auditoria que este fluxo materializa

| Marca | Regra | Linha |
|---|---|---|
| **M1** | nome `on*` sem `@` nunca vira handler inline | `dom.ts:177-182` |
| **M2** | `.prop` nunca é sink de HTML cru | `dom.ts:158-167` |
| **H1** | atributo que carrega URL passa por `sanitizeUrl` | `dom.ts:184-193` |

## Atributos considerados portadores de URL 🟢 `escape.ts:29-32`

`href` · `src` · `action` · `formaction` · `xlink:href` · `poster` · `data` · `ping` · `background` · `cite` · `longdesc` · `usemap`
