# `server` — Casos Extremos

> **Unit:** módulo `server` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Segurança na emissão

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | `<script>${x}</script>` ou `<style>${x}</style>` | **Recusado**, não escapado: dentro de texto cru as entidades HTML não são descodificadas, e não há escape seguro para CSS/JS (L1) | 🟢 |
| EC-02 | `<SCRIPT>` em maiúsculas | Também entra em `rawtext`: a máquina não distingue maiúsculas | 🟢 |
| EC-03 | `<button @click=${buy}>` no servidor | O atributo é cortado **antes de o valor ser desembrulhado** ⇒ `buy()` nunca corre. Antes de `99e7d76`, corria | 🟢 |
| EC-04 | `.innerHTML=${v}` no servidor | Cortado **por inteiro** — nem um atributo inerte, que reintroduziria o desacordo com a hidratação (M2) | 🟢 |
| EC-05 | `onclick=${v}` sem `@` | Cortado (M1) | 🟢 |
| EC-06 | `href=${() => "javascript:…"}` | `sanitizeUrl` **antes** do `escape` ⇒ vazio (H1) | 🟢 |
| EC-07 | Atributo com `null` ou `false` | Omitido | 🟢 |
| EC-08 | Atributo com `true` | Booleano: só o nome | 🟢 |

## Interpolação mal formada

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-09 | 🔴 `class="a ${b}"` | **Cliente lança, servidor cala-se:** a cauda não casa `nome=` e `appendAttr` devolve `out` intacto ⇒ HTML silenciosamente errado (F21) | 🟢 |
| EC-10 | 🟡 Hidratar esse mesmo atributo | `planParts` devolve `name: ""` e o `attachAttr` executa `el.setAttribute("", s)` ⇒ `InvalidCharacterError` **dentro de um efeito** (F22) | 🟢 |
| EC-11 | 🔴 `ref=${fn}` numa página hidratada | O SSR corta o `ref` mas emite `data-dxh-i`; o `attachAttr` não tem ramo para `ref` ⇒ `el.setAttribute("ref", String(fn))`. **O `ref` nunca dispara** e fica serializado no DOM (F23) | 🟢 |

## Suspense e fronteiras

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-12 | `load()` que nunca resolve | Expira aos 30 000 ms; o `settle` limpa timer **e** *listener* ⇒ nada fica vivo no *event loop* | 🟢 |
| EC-13 | `AbortSignal` **já** abortado | Rejeita **sem invocar `load()`** — senão a promessa sem *handler* daria `unhandledRejection` (R64) | 🟢 |
| EC-14 | Suspense rejeita **com** `errorBoundary` acima | **Re-lança:** a fronteira, que tem a subárvore em buffer, emite o seu *fallback* **atomicamente** | 🟢 |
| EC-15 | Suspense rejeita **sem** fronteira acima | *Fallback* próprio no lugar — a única forma de o stream em ordem emitir o resto em vez de truncar | 🟢 |
| EC-16 | Erro a meio de uma fronteira de erro | Só o *fallback* é emitido: «never a half-written child» | 🟢 |
| EC-17 | Fronteira OOO que expira ou rejeita | **Nada** é emitido; o slot fica com o *fallback* que já está no shell (R68) | 🟢 |
| EC-18 | Suspense **aninhado** dentro de conteúdo OOO que chega | Volta para a fila `waiting` e é resolvido na mesma piscina | 🟢 |
| EC-19 | Mais de 8 fronteiras OOO | A 9.ª espera: `concurrency` limita as cargas em voo | 🟢 |
| EC-20 | *Fallback* da fronteira de erro | É **sempre função** do erro; o do Suspense é **valor** — assimetria deliberada | 🟢 |

## Streaming e hidratação

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-21 | Interpolação de atributo perto de uma fronteira de pedaço | O buffer só descarrega em posições de **filho** ⇒ o atributo nunca é cortado ao meio (R62) | 🟢 |
| EC-22 | 🔴 `<template data-dxs-content=N>` chega e o slot **não** está no documento | O `<template>` é removido à mesma e o `false` é ignorado ⇒ **conteúdo perdido em silêncio** (F20) | 🟢 |
| EC-23 | Marcador de hidratação em falta | **Não liga nada** — comportamento seguro, sem excepção (RF-15) | 🟢 |
| EC-24 | Filho estático hidratado | Mantém o HTML do servidor, intocado | 🟢 |
| EC-25 | Filho **função** hidratado | Primeira corrida: `clearSsr()` e materializa fresco (`adopted = true`); texto sai igual ⇒ **sem cintilação visível** | 🟢 |
| EC-26 | `list()` hidratada | Apaga o conteúdo do servidor **uma vez** e reconcilia por chave daí em diante (R69) | 🟢 |
| EC-27 | Template **aninhado** no SSR | Emitido **sem marcadores** ⇒ substituição gerida, não adopção no lugar (R60) | 🟢 |
| EC-28 | `<ul>` pai de uma lista reactiva | Continua **o mesmo nó**: a marcação fora do intervalo gerido nunca é tocada (R61) | 🟢 |
| EC-29 | 🟡 Tabela grande hidratada | `collectComments` percorre a subárvore inteira e depois faz `find` linear: O(comentários × partes) (F25) | 🟢 |
| EC-30 | Interpolação em `rawtext`, na hidratação | `planParts` mantém-na como posição de filho para alinhar índices; nenhum marcador é encontrado e nada é ligado (R70) | 🟢 |

## O que isto implica para quem reimplementa

1. **EC-03 é a ordem, não o conteúdo.** Desembrulhar antes de olhar para o nome é o defeito — e passa em todos os testes de HTML.
2. **EC-14/EC-15 é a decisão mais fina do módulo:** os dois comportamentos são **opostos** e ambos são correctos, consoante haja ou não fronteira acima.
3. **EC-09/EC-10/EC-11 são três sintomas de uma causa:** o `data-dxh-i` é emitido mesmo quando o valor foi descartado. Fechar a causa fecha os três.
4. **EC-22 é a falha mais difícil de diagnosticar de todo o módulo** — conteúdo que simplesmente não aparece, sem erro.
