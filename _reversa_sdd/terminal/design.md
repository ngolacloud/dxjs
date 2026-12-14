# `terminal` — Design Técnico

> **Unit:** módulo `terminal` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createTerminal(opts)` | `{write, input, clear, lines, view, dispose}` |
| `TerminalSource` | Só `signal(topic, {initial, parse, fold})` — **a fatia que precisa** |

```mermaid
flowchart TD
  A["LiveSource.signal(topic, {initial: {seq:0, chunk:''}, parse: raw =&gt; raw,<br/>fold: (prev, d) =&gt; ({seq: prev.seq+1, chunk: String(d)})})"] --> B["effect: se f.seq !== lastSeq"]
  B --> C["write(f.chunk)"]
  D["write(chunk) directo"] --> C
  C --> E["text = (pending + chunk).replace(/\r\n/g, '\n').replace(/\r/g, '')"]
  E --> F["parts = text.split('\n')"]
  F --> G["pending = parts.pop()"]
  F --> H["completed.push(...parts)"]
  H --> I{"completed.length &gt; maxLines?"}
  I -- sim --> J["completed = slice(-maxLines)"]
  I --> K["publish(): linesSig.set(pending ? [...completed, pending] : [...completed])"]
  J --> K
  L["input(line)"] --> M["se echo: write('$ ' + line + '\n')"]
  L --> N["onInput?.(line + '\n')"]
  O["view()"] --> P["pre.dx-term-out role=log aria-live=polite ← lines().join('\n')"]
  O --> Q["input.dx-term-in @keydown → só Enter"]
```

## Fluxo Principal

### A94 · Acumulação de linhas com linha pendente (`index.ts:71-80`) 🟢

O estado são duas peças: `completed` (array) e `pending` (string, a linha ainda sem `\n`).
Cada escrita reconstrói o texto a partir de `pending + chunk`, normaliza `\r\n` → `\n`,
**apaga** os `\r` soltos, parte por `\n`, devolve o último pedaço ao `pending` e empurra os
restantes para o `completed`, cortando pelo tecto.

### A95 · O truque do `seq` (`index.ts:93-110`) 🟢

Um `fold` que incrementa um contador garante um valor **novo** a cada evento, mesmo que o
pedaço de texto seja idêntico ao anterior — sem isso, o sinal não mudava e o efeito não
corria. É o que faz um `dup` repetido aparecer duas vezes no *scrollback*, e é o 3.º `assert`
do primeiro teste.

> **Refutação, para registo.** Levantei a hipótese de o `seq` poder colidir depois de uma
> reconexão (o sinal voltar ao `initial`, o `fold` recomeçar em 1 e o `lastSeq` já valer 1,
> perdendo um pedaço em silêncio). **É falsa:** o `signal` do `LiveSource` é criado **uma só
> vez** e **nunca** é reposto ao `initial` — o `fold` continua a incrementar através das
> reconexões — e ainda existe um segundo guarda, por `lastEventId` e por tópico, contra a
> reentrega inclusiva da retoma. 🟢 `packages/transport/src/sse.ts:139-153`

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Sem `source` | Terminal local, só por `write()` (R240) |
| `echo: false` | Não ecoa; o `onInput` continua a receber (R242) |
| Tecla que não `Enter` | O `onKey` devolve sem fazer nada (R246) |
| `dispose()` | Pára o efeito do *feed*; o *scrollback* fica (R247) |
| Saída com `\r` | 🔴 apagado ⇒ a linha pendente cresce sem tecto (F118) |

## Dependências

`@dxjs/core` (sinais, efeitos) e `@dxjs/dom` (`html`, `textContent`). O `LiveSource` entra
**por forma**, não por importação. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Nenhuma rede: a resiliência é herdada | `index.ts:3-5` | 🟢 |
| Acoplamento estrutural ao transporte | `index.ts:16-22` | 🟢 |
| Terminal **de linhas**, não emulador | `index.ts:10-11` | 🟢 |
| `\r` apagado, por simplicidade declarada | `index.ts:74` | 🟢 |
| `seq` no `fold` para forçar mudança | `index.ts:93-110` | 🟢 |
| Saída por `textContent`, nunca HTML | `index.ts:123` | 🟢 |
| Região viva acessível | `index.ts:123-131` | 🟢 |

## Estado Interno

| Campo | Evolução |
|---|---|
| `completed` | Cresce até ao tecto; cortado pelo topo (R244) |
| `pending` | A linha sem `\n`; 🔴 **fora do tecto** (F118, F123) |
| `lastSeq` | Compara com o `seq` do *fold* para não reprocessar |
| `linesSig` | 🟡 novo array a **cada** escrita (F119) |

## Observabilidade

Nenhuma própria: a observabilidade da ligação é do `LiveSource`. 🟢

## Riscos e Lacunas

- 🔴 **F118 — Apagar o `\r` transforma uma barra de progresso numa linha única que cresce sem
  tecto — e o custo é quadrático.** O `maxLines` conta **linhas completas**; a linha pendente
  é uma string só, **fora do tecto**. **Medido:** 2000 pedaços no formato
  `\rA descarregar N%` com `maxLines: 10` produzem **1** linha de **36 890** caracteres
  (`"A descarregar 0%A descarregar 1%A descar…"`). E como cada escrita refaz `(pending +
  chunk)` e volta a partir tudo, o tempo explode: 2000 pedaços ⇒ 26 ms · 4000 ⇒ 64 · 8000 ⇒
  304 · 16000 ⇒ **2352 ms**; os mesmos 16 000 pedaços terminados em `\n` custam **124 ms**.
  O `\r` sem `\n` é o padrão mais comum de saída de CLI: barras de progresso, *spinners*,
  `docker pull`, `npm install`. O âmbito exclui emulação de cursor, e isso é legítimo — mas a
  consequência escrita no comentário («we keep it simple and strip it») é muito mais suave do
  que a real: uma sessão longa de `docker pull` enche a memória e trava o separador. **Tratar
  `\r` como «limpa a linha pendente» custa uma linha e resolve as duas metades.**
- 🟡 **F119 — Cada pedaço copia o *scrollback* inteiro.** `publish()` faz
  `[...completed, pending]` em **todas** as escritas: com o tecto por omissão são 1000
  referências copiadas por pedaço. **Medido:** 16 000 escritas terminadas em `\n` custam
  124 ms com `maxLines: 1000` — 16 milhões de cópias para 16 000 linhas de texto. É a mesma
  forma do F106 do `@dxjs/devtools`, mas aqui limitada pelo tecto, por isso **linear e não
  quadrática**. Ainda assim, um terminal é o sítio onde se espera saída a alta cadência, e o
  kit tem `list()` com chave e `virtualList` precisamente para isto.
- 🟡 **F120 — Não há seguimento automático da saída.** Não existe uma única referência a
  `scrollTop` ou `scrollIntoView` em todo o pacote, e o `files` do `package.json` não inclui
  folha de estilo nenhuma. Um terminal que não acompanha a saída deixa de ser um terminal
  assim que o `<pre>` passa a altura do contentor: o utilizador vê as primeiras linhas e tem
  de rolar à mão a cada comando.
- 🟡 **F121 — Só o `Enter` existe.** O `onKey` devolve em tudo o resto: sem histórico nas
  setas, sem `Ctrl+C`, sem `Tab`, sem `Ctrl+L`. O âmbito exclui VT/ANSI, e bem; **não** exclui
  o histórico de uma linha de comandos, que o próprio tipo `Terminal` promete ao chamar-lhe
  «command line». Com o `scrollback` já em memória, o histórico é uma lista e dois ramos.
- 🟡 **F122 — `view()` pode ser chamado mais do que uma vez e cada chamada cria outro
  `<input>`** ligado ao mesmo `onKey` e ao mesmo terminal: dois campos a escrever no mesmo
  *scrollback*, sem nada que o impeça ou avise. O tipo de retorno (`view(): TemplateResult`)
  convida a tratá-lo como uma vista recalculável.
- 🟡 **F123 — O tecto pode ser excedido em uma linha:** o corte é feito sobre `completed` e a
  linha pendente é acrescentada **depois**, no `publish`. `maxLines: 10` mostra 11 linhas
  enquanto houver saída parcial. Trivial, mas o nome da opção diz outra coisa.
