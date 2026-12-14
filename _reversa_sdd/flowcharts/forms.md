# Fluxogramas — módulo `forms`

> Arqueólogo, nível `detalhado`.

## O grafo da forma

```mermaid
flowchart TD
    A["initial (POR REFERÊNCIA)"] --> B["values = signal({...initial})"]
    A --> C["base do dirty e do reset — se mutar por fora, a forma mente (F133)"]
    B --> D["errors = computed(validate ? validate(values()) : {})"]
    D --> E["isValid = computed(Object.keys(errors()).length === 0)"]
    B --> F["dirty = computed: Object.keys(initial).some(k => !Object.is(v[k], initial[k]))"]
    F --> G["um campo que não esteja no initial NUNCA conta (F132)"]
    H["touchedMap = signal({})"] --> I["touched(name)"]
    D --> J["error(name) = errors()[name]"]
    B --> K["value(name) = values()[name]"]
```

## Submissão

```mermaid
flowchart TD
    A["handleSubmit(onValid)(event?)"] --> B["event?.preventDefault?.()"]
    B --> C["touchedMap.set(todas as chaves DE initial a true)"]
    C --> D["os campos fora do initial continuam por tocar (F132)"]
    C --> E{"untrack(isValid())?"}
    E -- sim --> F["onValid(untrack(values()))"]
    E -- não --> G["não submete, mas já marcou tudo tocado"]
    F --> H["síncrono: sem isSubmitting, sem bloqueio de duplo clique (F134)"]
```

## `zodValidate` — o que sobrevive à travessia

```mermaid
flowchart TD
    A["schema.safeParse(values)"] --> B{"success ou sem error?"}
    B -- sim --> C["{} — forma válida"]
    B -- não --> D["por cada issue"]
    D --> E["key = issue.path[0]"]
    E --> F{"key !== undefined?"}
    F -- não --> G["DESCARTADA — o refine de esquema desaparece<br/>e o isValid diz true → SUBMETE (F130)"]
    F -- sim --> H{"errors[key] já existe?"}
    H -- sim --> I["ignorada (fica a primeira)"]
    H -- não --> J["errors[key] = issue.message"]
    J --> K["key numérica → errors['0'], que nenhum campo mostra:<br/>forma inválida e ecrã sem mensagens (F131)"]
```
