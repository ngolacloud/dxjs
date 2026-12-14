# Mapeamento do legado — módulo `terminal`

**Pacote:** `@dxjs/terminal@1.5.0` · `packages/terminal` · **1 ficheiro**, 145 linhas · 1 ficheiro de teste (3 testes).
**Depende de:** `@dxjs/core`, `@dxjs/dom` — e, **por forma**, de um `LiveSource` do `@dxjs/transport`. **É usado por:** ninguém (folha).

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createTerminal` | `index.ts:60` | a fábrica inteira: estado, *feed*, vista e disposer |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `publish` | `index.ts:67` | copia o *scrollback* a cada pedaço (F119) |
| `write` | `index.ts:71` | normalização e corte (F118, F123) |
| `input` | `index.ts:82` | eco e `onInput` |
| o `effect` do *feed* | `index.ts:104-110` | a ponte para o `LiveSource`, com o guarda do `seq` |
| `onKey` | `index.ts:113` | só o `Enter` (F121) |
| `view` | `index.ts:122` | a vista; recriável (F122) |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/terminal.test.ts` | o `FakeEventSource` alimenta o **`createLiveSource` verdadeiro**: divisão por linhas, linha parcial, saída repetida não engolida, `<img>` como texto · *ring buffer* do `scrollback` · entrada com eco, `onInput` com `\n`, campo limpo e intercalação com saída ao vivo |

**Fora de teste:** `\r` em qualquer forma (F118) · o custo da publicação (F119) · `clear()` · `dispose()` · `echo: false` · terminal sem `source` · tópico diferente do por omissão · `view()` duas vezes (F122). 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Tratar o `\r` como «limpa a linha» | `index.ts:74` | F118; é a correcção mais rentável do pacote — resolve a memória **e** o tempo. A semântica certa num terminal de linhas é: um `\r` descarta o `pending` acumulado até ali. Atenção ao `\r\n`, que tem de continuar a ser uma quebra (a ordem dos dois `replace` já o garante) |
| Pôr um tecto ao `pending` | `index.ts:76-78` | F118; mesmo com o `\r` tratado, um fluxo sem quebras nenhumas continua a crescer — um limite de caracteres por linha é a rede de segurança |
| Não copiar o *scrollback* | `index.ts:67-69` | F119; o `list()` com chave do `@dxjs/dom`, ou o `virtualList` do `@dxjs/ui`, resolvem de vez — mas mudam o tipo de `lines` ou obrigam a vista a mudar de forma |
| Seguir a saída | `index.ts:122-132` | F120; precisa de um `ref` no `<pre>` e de um efeito que ponha `scrollTop = scrollHeight` **só quando o utilizador já está no fundo**, senão rouba o *scroll* a quem está a ler para trás |
| Histórico de comandos | `index.ts:113-120` | F121; `ArrowUp`/`ArrowDown` sobre uma lista própria — não reaproveitar o `scrollback`, que leva eco e saída misturados |
| Uma vista só | `index.ts:122` | F122; memorizar o `TemplateResult` na fábrica |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas. 🟢 medido.

**Mas o `examples/cloud-shell` usa-o a sério:** `src/app.ts:9` importa `createTerminal`, monta-o com um `onInput` que responde `sh: command not found: …` e rende-o em `html\`<div class="cs-panel">${() => term.view()}</div>\`` (`:63`). Esse padrão — chamar `view()` **dentro** de uma ligação de filho — é exactamente o que o F122 descreve: hoje corre uma só vez, porque a função não lê nenhum sinal, mas basta ela passar a depender de um para o terminal ganhar um segundo `<input>`. 🟢 medido
