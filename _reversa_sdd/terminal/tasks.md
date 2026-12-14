# `terminal` — Tarefas de Implementação

> **Unit:** módulo `terminal` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom`
- [ ] Opcional: um `LiveSource` do `@dxjs/transport` (entra **por forma**, R239)
- [ ] CSS próprio: o pacote só põe classes (`dx-term-out`, `dx-term-in`) e **não traz folha**
- [ ] 🔴 **Decidir o tratamento do `\r` antes de ligar a saída de uma CLI real**

## Tarefas

- [ ] **T-01** — `createTerminal` com as omissões
  - Origem: `index.ts:25-35`
  - Pronto: tópico `"output"`, eco ligado, `maxLines` 1000 (R241); sem `source` ⇒ local (R240)
  - Confiança: 🟢

- [ ] **T-02** — `write(chunk)` com linha pendente
  - Origem: `index.ts:71-80`
  - Pronto: `\r\n` ⇒ `\n`; parte por `\n`; o último pedaço fica em `pending` (A94)
  - Confiança: 🔴 — **corrige F118:** tratar `\r` como **«limpa a linha pendente»**, em vez de o apagar; e dar tecto ao `pending`

- [ ] **T-03** — Tecto do *scrollback*
  - Origem: `index.ts:78`
  - Pronto: corta pelo topo, conta linhas completas (R244)
  - Confiança: 🟡 — **F123:** a linha pendente faz exceder o tecto em 1

- [ ] **T-04** — `publish()`
  - Origem: `index.ts:67-69`
  - Pronto: o sinal das linhas acompanha
  - Confiança: 🟡 — **F119:** usar `list()` com chave, ou `virtualList`, em vez de copiar 1000 referências por pedaço

- [ ] **T-05** — Ligação ao `LiveSource`
  - Origem: `index.ts:93-110`
  - Pronto: `fold` com `seq` incremental, para saída repetida não ser engolida (A95); guarda por `lastSeq`
  - Confiança: 🟢 — ⚠️ **a hipótese de colisão de `seq` após reconexão foi REFUTADA**: o sinal nunca volta ao `initial`

- [ ] **T-06** — `input(line)` com eco
  - Origem: `index.ts:82-85`
  - Pronto: eco `"$ "`; `onInput` com `\n` (R242)
  - Confiança: 🟢

- [ ] **T-07** — `view()`
  - Origem: `index.ts:122-132`
  - Pronto: `<pre role="log" aria-live="polite">` por `textContent` (R245, R248); só `Enter` submete, campo limpo antes do `onInput` (R246)
  - Confiança: 🟡 — **F120** seguimento da saída · **F121** histórico nas setas · **F122** uma vista por terminal

- [ ] **T-08** — `clear()` e `dispose()`
  - Origem: `index.ts:136-143`
  - Pronto: `dispose` pára o efeito do *feed* e **não** limpa o *scrollback* (R247)
  - Confiança: 🟡 — **sem teste hoje**

## Tarefas de Teste

- [ ] **TT-01** — Saída pelo `LiveSource`: divisão por linhas e linha parcial exposta *(existe)*
- [ ] **TT-02** — Saída repetida **não** é engolida (o truque do `seq`) *(existe)*
- [ ] **TT-03** — `<img …>` renderizado como **texto** *(existe)*
- [ ] **TT-04** — *Scrollback* limitado às últimas `maxLines` *(existe)*
- [ ] **TT-05** — Submeter ecoa, chama o `onInput` com `\n`, limpa o campo e intercala com saída ao vivo *(existe)*
- [ ] **TT-06** — 🔴 2000 pedaços `\rA descarregar N%` com `maxLines: 10` ⇒ **uma linha curta**, não 36 890 caracteres (F118)
- [ ] **TT-07** — 🔴 16 000 pedaços com `\r` ⇒ tempo **da mesma ordem** dos 16 000 com `\n` (F118)
- [ ] **TT-08** — `\r\n` ⇒ uma linha, sem resíduo (R243)
- [ ] **TT-09** — 🟡 Saída a alta cadência ⇒ só as linhas novas mudam no DOM (F119)
- [ ] **TT-10** — 🟡 Saída maior do que a altura ⇒ a vista acompanha (F120)
- [ ] **TT-11** — 🟡 Seta para cima ⇒ a linha anterior volta (F121)
- [ ] **TT-12** — 🟡 `view()` chamado duas vezes ⇒ um só `<input>`, ou aviso (F122)
- [ ] **TT-13** — 🟡 `maxLines: 10` com saída parcial ⇒ **10** linhas, não 11 (F123)
- [ ] **TT-14** — `echo: false` ⇒ não ecoa, mas o `onInput` recebe
- [ ] **TT-15** — Terminal sem `source` ⇒ só `write()` anda
- [ ] **TT-16** — Tópico diferente de `"output"` ⇒ é esse que é subscrito
- [ ] **TT-17** — `clear()` e `dispose()` ⇒ R247 cumprida

## Ordem Sugerida

1. **T-02** com **TT-06, TT-07 e TT-08 primeiro** — o `\r` é o único 🔴, e é o padrão mais
   comum de saída de CLI.
2. **T-03** com **TT-13** — o tecto como o nome promete.
3. **T-07** com **TT-10 e TT-11** — sem seguimento da saída, deixa de ser um terminal.
4. **T-04** com **TT-09** — a publicação por `list()`.
5. **T-08** com **TT-14…TT-17** — o que hoje não tem teste nenhum.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F118 — `\r` apagado ⇒ linha pendente sem tecto e custo quadrático** (medido: 36 890 caracteres numa linha; 16 000 pedaços ⇒ 2352 ms vs 124 ms). O comentário diz «we keep it simple and strip it», e a consequência real é muito mais severa | Tratar `\r` como «limpa a linha pendente» (uma linha de código), ou dar tecto ao `pending`? |
| 🟡 2 | **F120/F121 — sem seguimento da saída e sem histórico.** Nenhum é VT/ANSI; o tipo chama-lhe «command line» | Entram? |
| 🟡 3 | **F119, F122, F123** — cópia do *scrollback*, duas vistas, tecto excedido em 1 | Quais entram? |
