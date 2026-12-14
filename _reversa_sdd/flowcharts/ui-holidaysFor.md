# Fluxograma — `holidaysFor(locale, year)` e o computus

> `packages/ui/src/holidays.ts` · motor de feriados offline, tudo em UTC.

## Resolução de locale

```mermaid
flowchart TD
    A["holidaysFor(locale, year)"] --> B["lang = locale.split('-')[0]"]
    B --> C{"REGISTRY[locale]?"}
    C -- "sim" --> D["provider exacto (ex. pt-AO)"]
    C -- "não" --> E{"REGISTRY[lang]?"}
    E -- "sim" --> F["provider do prefixo de língua"]
    E -- "não" --> G{"REGISTRY['en']?"}
    G -- "sim" --> H["fallback internacional"]
    G -- "não" --> I["[] — devolve vazio sem erro"]
    D --> J["provider(year) → Holiday[]"]
    F --> J
    H --> J
```

🟡 Nota de leitura: o registo tem `pt-AO`, `en` e `pt-PT`, mas **não** tem a chave nua `pt`. Um `locale = "pt-BR"` cai no `en`, não no `pt-PT`. 🟢 `holidays.ts:50-96`

## Datas móveis: computus gregoriano

```mermaid
flowchart TD
    A["easterSunday(year) — Meeus/Jones/Butcher"] --> B["a = y%19 · b = ⌊y/100⌋ · c = y%100"]
    B --> C["d = ⌊b/4⌋ · e = b%4 · f = ⌊(b+8)/25⌋ · g = ⌊(b-f+1)/3⌋"]
    C --> D["h = (19a + b - d - g + 15) % 30"]
    D --> E["i = ⌊c/4⌋ · k = c%4 · l = (32 + 2e + 2i - h - k) % 7"]
    E --> F["m = ⌊(a + 11h + 22l)/451⌋"]
    F --> G["mês = ⌊(h + l - 7m + 114)/31⌋  (3=Março, 4=Abril)"]
    G --> H["dia = ((h + l - 7m + 114) % 31) + 1"]
    H --> I["Date.UTC(year, mês-1, dia)"]
    I --> J["easterPlus(y, offset) = Páscoa + offset * 86 400 000 ms"]
    J --> K["-47 Carnaval · -2 Sexta-feira Santa · +1 Segunda-feira de Páscoa"]
```

## Índice por data

```mermaid
flowchart TD
    A["holidayIndex(locale, years[])"] --> B["Map&lt;string, Holiday&gt; vazio"]
    B --> C["para cada ano → holidaysFor"]
    C --> D{"m.has(h.date)?"}
    D -- "sim" --> E["ignora — a primeira ocorrência manda"]
    D -- "não" --> F["m.set(h.date, h)"]
    E --> G["Map final: data ISO → feriado"]
    F --> G
```

**Tudo em UTC, de propósito:** `iso()` corta `toISOString()` nos 10 primeiros caracteres e `utc()` constrói com `Date.UTC`, para que nenhum fuso horário empurre um feriado para o dia anterior. 🟢 `holidays.ts:16-18`
