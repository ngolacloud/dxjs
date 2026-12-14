# Fluxograma — `exportTable()` / `toCsv` · `toXls` · `toXlsx`

> `packages/ui/src/export.ts` · exportação sem uma única dependência de terceiros.

## Escolha de formato

```mermaid
flowchart TD
    A["exportTable(rows, columns, fmt, filename)"] --> B{"fmt"}
    B -- "csv" --> C["toCsv → texto RFC 4180"]
    B -- "xls" --> D["toXls → HTML com namespaces da Microsoft"]
    B -- "xlsx" --> E["toXlsx → OOXML dentro de um zip STORE"]
    C --> F["download(): Blob + object URL + clique programático num &lt;a&gt;<br/>sem eval, sem inline"]
    D --> F
    E --> F
```

## CSV: a defesa contra injecção de fórmulas (CWE-1236)

```mermaid
flowchart TD
    A["csvField(v)"] --> B["s = String(v)"]
    B --> C{"começa por = + - @ TAB ou CR?"}
    C -- "sim" --> D["s = apóstrofo + s<br/>← Excel/LibreOffice/Sheets mostram literal"]
    C -- "não" --> E["segue"]
    D --> F{"contém aspa, vírgula, CR ou LF?"}
    E --> F
    F -- "sim" --> G["aspas à volta + aspas duplicadas lá dentro"]
    F -- "não" --> H["devolve como está"]
    G --> I["campo final"]
    H --> I
```

**Porque não basta citar:** o Excel avalia `=…` mesmo dentro de aspas, por isso o prefixo com apóstrofo é aplicado **antes** da citação RFC-4180. 🟢 `export.ts:22-31`

## XLSX: OOXML mínimo, zip montado à mão

```mermaid
flowchart TD
    A["toXlsx(rows, columns)"] --> B["sheetXml: uma &lt;row&gt; por linha"]
    B --> C{"valor é número finito?"}
    C -- "sim" --> D["&lt;c r=REF&gt;&lt;v&gt;valor&lt;/v&gt;&lt;/c&gt;"]
    C -- "não" --> E["&lt;c r=REF t=inlineStr&gt;&lt;is&gt;&lt;t xml:space=preserve&gt;texto escapado&lt;/t&gt;&lt;/is&gt;&lt;/c&gt;"]
    D --> F["REF = colLetter(ci) + número da linha"]
    E --> F
    F --> G["colLetter: 0→A, 25→Z, 26→AA<br/>divisão sucessiva por 26 com ajuste -1"]
    G --> H["zipStore([_rels, workbook, worksheet, …])"]
    H --> I["por ficheiro: cabeçalho local + CRC-32 IEEE + offset"]
    I --> J["directório central + EOCD"]
    J --> K["Uint8Array — o LibreOffice e o Excel abrem como livro nativo"]
```

A tabela de CRC-32 é construída **uma vez**, num IIFE de módulo, e não por ficheiro exportado. 🟢 `export.ts:84-95`
