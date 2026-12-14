# `hydrate` — hidratação de grão fino

🟢 `hydrate.ts:108-250`

## O desenho

```mermaid
flowchart TD
    A["hydrate(view, host)"] --> B["parts = planParts(view.strings)<br/>mesmo varrimento de contexto do SSR"]
    B --> C["comments = collectComments(host)<br/>TreeWalker por toda a subárvore"]
    C --> D["para cada parte i"]
    D --> E{"parts[i].kind"}
    E -- "attr" --> F["el = host.querySelector('[data-dxh-i]') ?? host"]
    F --> G["el.removeAttribute('data-dxh-i')"]
    G --> H["attachAttr(el, parts[i].name, valor, ds)"]
    E -- "child" --> I["open = comentário 'dx:i' · close = '/dx:i'"]
    I --> J{"achou os dois?"}
    J -- "não" --> K["não liga nada — falha segura"]
    J -- "sim" --> L["attachChildRange(open, close, valor)"]
```

## `attachAttr` — as mesmas guardas do SSR

🟢 `hydrate.ts:60-106`

O prefixo é lido de `name[0]` — não há parâmetro separado.

| `name[0]` | Acção na hidratação |
|---|---|
| `@` | `addEventListener(name.slice(1), h)`, agora sim (no servidor foi cortado); o disposer remove-o |
| `.` | `isUnsafeProp` → **corta** (R57); senão atribui a propriedade dentro de um efeito |
| `?` | `toggleAttribute` dentro de um efeito |
| `on*` sem `@` | **corta** (R58) |
| qualquer outro | efeito que faz `setAttribute`, com `sanitizeUrl` se for atributo de URL (H1) |

**Não há ramo para `ref`** — e por isso ele cai no «qualquer outro» e é serializado como atributo (F23).

## `attachChildRange` — a substituição gerida

```mermaid
flowchart TD
    A["attachChildRange(open, close, value)"] --> B{"o valor é list()?"}
    B -- "sim" --> C["primeira corrida: clearSsr() entre os marcadores"]
    C --> D["renderiza as linhas de novo"]
    D --> E["daí em diante: reconciliação POR CHAVE (R69)"]
    B -- "não" --> F{"o valor é função?"}
    F -- "não" --> G["estático: NÃO toca no HTML do servidor"]
    F -- "sim" --> H["effect(): primeira corrida"]
    H --> I["clearSsr() — deita fora os nós do servidor no intervalo"]
    I --> J["materializa fresco via @dxjs/dom · adopted = true"]
    J --> K["corridas seguintes: actualização normal de grão fino"]
```

O que é deitado fora limita-se ao **intervalo entre os dois marcadores**. A marcação estática em volta — incluindo o elemento pai — **nunca é tocada** e mantém a identidade de nó (R61). Para texto, o conteúdo re-materializado é igual ao do servidor, logo não há cintilação visível. 🟢 `hydrate.ts:11-23`

## `hydrateReplace` — o recurso de último caso

```mermaid
flowchart LR
    A["hydrateReplace(view, host)"] --> B["host.textContent = ''"]
    B --> C["render(view, host) do @dxjs/dom"]
```

Deita fora o HTML do servidor por inteiro e renderiza do zero. Existe para páginas cujo SSR não foi gerado com `hydratable: true` — sem marcadores não há nada a adoptar. 🟢 `hydrate.ts:240-250`
