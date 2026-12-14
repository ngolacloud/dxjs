# Fluxograma — `virtualList<T>()` e `visibleRange()`

> `packages/ui/src/virtual.ts:36` (matemática pura) e `:54` (componente).

## `visibleRange` — a matemática, isolada e testável

```mermaid
flowchart TD
    A["visibleRange(scrollTop, rowHeight, viewportHeight, count, overscan=4)"] --> B{"count === 0<br/>ou rowHeight &lt;= 0?"}
    B -- "sim" --> C["devolve {start: 0, end: 0}<br/>← guarda contra divisão por zero"]
    B -- "não" --> D["first = floor(scrollTop / rowHeight)"]
    D --> E["visible = ceil(viewportHeight / rowHeight)"]
    E --> F["start = max(0, first - overscan)"]
    F --> G["end = min(count, first + visible + overscan)"]
    G --> H["{start, end} — end é EXCLUSIVO"]
```

Está exportada de propósito: **é unit-testável sem motor de layout**. 🟢 `virtual.ts:32-35`

## O componente: montagem e sincronia

```mermaid
flowchart TD
    A["virtualList(o)"] --> B["id = dxv&lt;seq++&gt;<br/>scrollTop = signal(0)"]
    B --> C["devolve a árvore:<br/>.dx-vlist[data-dxv=id] &gt; .dx-vlist-sizer + .dx-vlist-win"]
    C --> D["onMount"]
    D --> E{"querySelector([data-dxv=id]) achou?"}
    E -- "não" --> Z["desiste em silêncio"]
    E -- "sim" --> F["CSSOM: vp.style.height = height px<br/>win.style.setProperty(--dxv-h, rowHeight px)"]
    F --> G["addEventListener(scroll, passive: true)<br/>→ scrollTop.set(vp.scrollTop)"]
    G --> H["effect: sizer.style.height = count * rowHeight<br/>win.style.transform = translateY(start * rowHeight)"]
    H --> I["onCleanup: removeEventListener + stop()"]
    H -. "cada mudança de scrollTop ou de rows" .-> J["list() reconcilia só a janela<br/>chave = o.key(row, index)"]
```

**Porque é CSP-safe:** tudo o que é dimensão dinâmica é escrito por JavaScript no CSSOM (`element.style.*`), e uma CSP estrita restringe o **atributo** `style` em HTML, não a manipulação por script. O layout estático vive no `ui.css`. 🟢 `virtual.ts:1-6`, `:73`
