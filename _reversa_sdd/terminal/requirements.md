# `terminal` — `@dxjs/terminal`

> **Unit:** módulo `terminal` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «Scope: a **LINE-oriented** terminal (scrollback + a command line). Full VT/ANSI cursor
> emulation, colors and xterm.js integration are out of scope.» 🟢 `index.ts:10-11`

A ideia boa deste pacote é **não ter rede nenhuma: a resiliência é herdada**. A saída viaja
num `LiveSource` do `@dxjs/transport`, por isso a reconexão, o recuo e a retoma vêm da camada
de SSE **sem uma linha de código aqui**. O acoplamento é por forma, não por dependência —
`TerminalSource` declara só a fatia que precisa
(`signal(topic, {initial, parse, fold})`). 🟢 `index.ts:16-22`

`packages/terminal` · **1 ficheiro**, 145 linhas · 1 ficheiro de teste (3 testes, 98 linhas) ·
depende de `@dxjs/core` e `@dxjs/dom` (e, **por forma**, de um `LiveSource`) · nenhum pacote o
importa, mas o `examples/cloud-shell` usa-o. 🟢

## Responsabilidades

- Acumular saída em linhas, com uma linha pendente para a saída parcial. 🟢
- Limitar o *scrollback* a um tecto, cortando pelo topo. 🟢
- Mostrar a saída como **texto**, numa região viva acessível. 🟢
- Submeter a entrada com `Enter`, com eco opcional. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R238 | **A resiliência é herdada, não implementada:** reconexão, recuo e retoma vêm do `LiveSource` | 🟢 |
| R239 | **O acoplamento ao transporte é estrutural:** `TerminalSource` declara só o método `signal`, **sem importar o pacote** | 🟢 |
| R240 | **Sem `source`, o terminal é local** e só anda com `write()` | 🟢 |
| R241 | **Tópico por omissão `"output"`**, eco ligado, `maxLines` 1000 | 🟢 |
| R242 | **O eco prefixa `"$ "`** e o `onInput` recebe a linha **com** `\n` | 🟢 |
| R243 | **`\r\n` vira `\n` e o `\r` solto é apagado** (decisão explícita de um terminal de linhas) | 🟢 |
| R244 | **O tecto corta pelo topo** (*ring buffer*) e conta **linhas completas** | 🟢 |
| R245 | **A saída é texto pelo sink seguro:** `textContent` do `<pre>`, logo `<img …>` aparece como texto e não como elemento | 🟢 teste |
| R246 | **Só o `Enter` submete**, e o campo é limpo **antes** de o `onInput` correr | 🟢 |
| R247 | **`dispose()` só pára o efeito do *feed*** — não limpa o *scrollback* nem fecha a fonte | 🟢 |
| R248 | **A saída é uma região viva acessível:** `role="log"`, `aria-live="polite"` e rótulos em ambos os elementos | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createTerminal({source?, topic?, echo?, maxLines?, onInput?})` | Must | Omissões de R241 |
| RF-02 | `write(chunk)` com linha pendente | Must | Normaliza `\r\n`; apaga `\r` solto (R243) |
| RF-03 | Tecto do *scrollback* | Must | Corta pelo topo; 🟡 **excedido em 1 pela linha pendente** (F123) |
| RF-04 | Ligação ao `LiveSource` pelo truque do `seq` | Must | Saída repetida **não** é engolida |
| RF-05 | `input(line)` com eco e `onInput` | Must | Eco `"$ "`; `onInput` com `\n` (R242) |
| RF-06 | `view()` com `<pre>` e `<input>` | Must | `role="log"`, `aria-live="polite"` (R248) |
| RF-07 | Saída como texto | Must | `<img …>` aparece literal (R245) |
| RF-08 | `clear()` e `dispose()` | Should | `dispose` só pára o efeito (R247) |
| RF-09 | Seguimento automático da saída | Should | 🟡 **não existe** (F120) |
| RF-10 | Histórico da linha de comandos | Could | 🟡 **só `Enter` existe** (F121) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Resiliência | Herdada do `LiveSource`, sem código próprio | `index.ts:3-5` | 🟢 |
| Acoplamento | Estrutural, por forma, não por importação | `index.ts:16-22` | 🟢 |
| Segurança | Saída por `textContent` | `index.ts:123` | 🟢 teste |
| Acessibilidade | Região viva com rótulos | `index.ts:123-131` | 🟢 |
| Memória | 🔴 **O `\r` cria uma linha pendente sem tecto: 2000 pedaços ⇒ 36 890 caracteres numa linha** | `index.ts:74`, `:78` (F118, medido) | 🟢 |
| Performance | 🔴 **E o custo é quadrático: 16 000 pedaços com `\r` ⇒ 2352 ms, contra 124 ms com `\n`** | `index.ts:71-80` (F118, medido) | 🟢 |
| Performance | 🟡 **Cada pedaço copia o *scrollback* inteiro** (1000 referências por escrita) | `index.ts:67-69` (F119, medido) | 🟢 |
| UX | 🟡 **Sem seguimento da saída: nem `scrollTop` nem `scrollIntoView` em todo o pacote** | varrimento (F120) | 🟢 medido |
| Robustez | 🟡 **`view()` chamado duas vezes cria dois `<input>`** no mesmo terminal | `index.ts:122-132` (F122) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado saída com várias linhas pelo LiveSource
Quando chega ao buffer
Então é dividida por linhas e a parcial fica exposta

Dado o mesmo texto enviado duas vezes
Quando chega
Então aparece duas vezes (o truque do seq)

Dado saída com <img src=x onerror=...>
Quando se renderiza
Então aparece como texto, não como elemento

Dado maxLines 10 e 20 linhas
Quando se publica
Então ficam as últimas 10, cortadas pelo topo

Dado uma linha submetida com Enter
Quando se processa
Então é ecoada com "$ ", o onInput recebe-a com \n e o campo é limpo

Dado qualquer outra tecla
Quando se carrega
Então nada acontece

Dado 2000 pedaços no formato "\rA descarregar N%"
Quando se escreve
Então 🔴 hoje fica 1 linha com 36 890 caracteres (F118)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Acumulação, tecto e saída segura (RF-02, RF-03, RF-07) | **Must** | É o pacote |
| Ligação ao `LiveSource` (RF-04) | **Must** | É o que dá a resiliência de graça |
| Tratamento do `\r` (F118) | **Must** | 🔴 enche a memória num `docker pull` |
| Seguimento da saída (RF-09) | **Should** | Sem ele deixa de ser um terminal assim que passa a altura |
| Histórico (RF-10) | Could | O tipo chama-lhe «command line» |
| Emulação VT/ANSI, cores, cursor | **Won't** | Declarado fora de âmbito |
| Rede própria | **Won't** | É herdada, por desenho |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:16-22` | `TerminalSource` (acoplamento por forma) | 🟢 |
| `index.ts:61-80` | `write`, `publish`, tecto | 🟡 **sem `\r`** |
| `index.ts:82-85` | `input`, eco | 🟢 teste |
| `index.ts:93-110` | ligação ao `LiveSource`, `fold` com `seq` | 🟢 teste |
| `index.ts:113-132` | `onKey`, `view` | 🟡 |
| `index.ts:140-143` | `dispose` | 🟡 **sem teste** |

**Não coberto:** `\r` em qualquer forma (F118) · o custo da publicação (F119) · `clear()` ·
`dispose()` · `echo: false` · terminal **sem** `source` · tópico diferente de `"output"` · e
`view()` chamado duas vezes (F122). 🟢

## Referências

`code-analysis.md` cap. 20 (R238–R248, F118–F123, A94–A95) ·
`state-machines.md` M3 (reconexão SSE, herdada) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) ·
`_reversa_sdd/transport/` · `terminal/legacy-mapping.md`
