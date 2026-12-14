# Fluxogramas — módulo `terminal`

> Arqueólogo, nível `detalhado`.

## Da fonte resiliente ao `<pre>`

```mermaid
flowchart TD
    A["LiveSource (SSE com reconexão, recuo e retoma)"] --> B["source.signal(topic, {initial, parse: raw => raw, fold})"]
    B --> C["fold: {seq: prev.seq + 1, chunk: String(delta)}<br/>— garante valor NOVO mesmo com texto repetido"]
    C --> D["effect: f.seq !== lastSeq?"]
    D -- sim --> E["lastSeq = f.seq · write(f.chunk)"]
    D -- não --> F["ignora"]
    G["write(chunk) directo (terminal local)"] --> E
    E --> H["normaliza e parte"]
    H --> I["publish()"]
    I --> J["pre.dx-term-out ← lines().join('\n') por textContent"]
```

## `write` — o que acontece a cada pedaço

```mermaid
flowchart TD
    A["chunk"] --> B["text = pending + chunk"]
    B --> C["replace(/\r\n/g, '\n')"]
    C --> D["replace(/\r/g, '') — o \r solto DESAPARECE"]
    D --> E["parts = text.split('\n')"]
    E --> F["pending = parts.pop()"]
    E --> G["completed.push(...parts)"]
    G --> H{"completed.length > maxLines?"}
    H -- sim --> I["completed = slice(-maxLines)"]
    H -- não --> J[" "]
    I --> K["publish: [...completed, pending]"]
    J --> K
    K --> L["cópia do scrollback inteiro a CADA pedaço (F119)"]
    D --> M["sem \n, o pending cresce para sempre:<br/>2000 pedaços = 1 linha de 36 890 caracteres<br/>e 16 000 pedaços = 2352 ms (F118)"]
```

## Entrada

```mermaid
flowchart TD
    A["@keydown no input.dx-term-in"] --> B{"key === 'Enter'?"}
    B -- não --> C["return — sem histórico, sem Ctrl+C, sem Tab (F121)"]
    B -- sim --> D["value = el.value · el.value = '' (limpa ANTES)"]
    D --> E["input(value)"]
    E --> F{"echo?"}
    F -- sim --> G["write('$ ' + line + '\n')"]
    F -- não --> H[" "]
    E --> I["onInput?.(line + '\n')"]
```
