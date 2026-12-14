# `ui` — Casos Extremos

> **Unit:** módulo `ui` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

| # | Caso extremo | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | `rowHeight = 0` ou `count = 0` no `visibleRange` | `{start: 0, end: 0}` — guarda explícita contra divisão por zero | 🟢 |
| EC-02 | 100 000 linhas no `virtualList` | Uma mão-cheia de nós no DOM; `overscan` de 4 acima e abaixo. **Altura de linha fixa** é limitação declarada da v1 | 🟢 |
| EC-03 | CSP estrita com `style-src 'self'` | O `virtualList` funciona: escreve pelo **CSSOM**, e a CSP restringe o **atributo** `style`, não a API | 🟢 |
| EC-04 | Valor de célula começado por `=`, `+`, `-`, `@`, TAB ou CR | Prefixado com apóstrofo: **aspas não impedem o Excel de avaliar** (H3, CWE-1236) | 🟢 |
| EC-05 | Página 5 e o filtro passa a devolver 12 linhas | A página é **fixada ao máximo na leitura** ⇒ nunca uma página vazia | 🟢 |
| EC-06 | Rajada de teclas na busca | Um só passe do filtro O(n·m) após 150 ms; o texto esteve sempre visível (`<input>` não-controlado) | 🟢 |
| EC-07 | 🔴 Desmontar o `dataTable` 100 ms depois de escrever na busca | O `setTimeout` **sobrevive** e `applyQuery` escreve em signals de um âmbito disposto (F1) | 🟢 |
| EC-08 | `debounce: 0` | A busca aplica-se já, sem adiamento | 🟢 |
| EC-09 | *Locale* `fr-FR` nos feriados | `[]`, sem erro: exacto → prefixo → `"en"` → vazio (R4) | 🟢 |
| EC-10 | *Locale* `pt-BR` | Cai no prefixo `pt`… e depois no provedor que existir; `pt-AO` e `pt-PT` são os registados | 🟡 |
| EC-11 | Dois feriados na mesma data | Só a **primeira** ocorrência entra no `holidayIndex` (R5) | 🟢 |
| EC-12 | 🔴 4 de Janeiro em pt-AO | **Não consta** das 12 datas — por confirmar com o dono (F2) | 🟢 |
| EC-13 | Páscoa em anos de fronteira de século | `easterSunday` é aritmética de inteiros em UTC ⇒ sem deriva de fuso | 🟢 |
| EC-14 | `Size` numérico 0 ou 99 | **Fixado** em 1 e 6: `TIERS[min(6,max(1,s))-1] ?? "md"` — não rebenta | 🟢 |
| EC-15 | `Size: "md"` | `sizeClass` devolve `""`, para a regra base do CSS se aplicar sem classe | 🟢 |
| EC-16 | Tema `"system"` | O atributo `data-theme` é **removido**, não posto a `"system"` (R8) | 🟢 |
| EC-17 | `toggle()` a partir de `"system"` | Tratado como início de claro→escuro | 🟢 |
| EC-18 | `appShell` com `topbar` **e** `search` | Ambos desenhados, `topbar` primeiro. Até `c8b3c07` o `topbar` desaparecia **em silêncio** | 🟢 |
| EC-19 | `descriptionList({columns:3})` num cartão estreito | 3 → 2 abaixo de 1100 px → 1 abaixo de 760 px. O `auto-fit minmax()` dava quatro num cartão largo e **uma** num estreito | 🟢 |
| EC-20 | Resolvedor de rótulos que devolve texto com `{name}` | A reaplicação do `replace` é **idempotente** (R12) | 🟢 |
| EC-21 | Objecto de rótulos com chave por extenso **e** `resolve()` | A chave explícita ganha — **explícito vence genérico** (R11) | 🟢 |
| EC-22 | Mudar de língua com a consola aberta | **Não** é preciso remontar: o registo é um signal e os rótulos são lidos em *thunks* (R13) | 🟢 |
| EC-23 | Coluna numérica com `align` explícito | O explícito ganha ao alinhamento automático (R6) | 🟢 |
| EC-24 | Caixa de selecção do cabeçalho | `dataTable`: só a **página corrente**. `tableList`: **todas** as linhas. Comportamentos diferentes, ambos documentados (R7) | 🟢 |
| EC-25 | 🟡 `tableList` com um filtro esperado | **Não filtra nem pagina**; exporta `sorted()`, não a vista filtrada (F5) | 🟢 |
| EC-26 | 🟡 `toXls` e a CSP | Emite `style="mso-number-format:General"` **num ficheiro descarregado**, não na página ⇒ não é violação (F3) | 🟢 |
| EC-27 | `icon()` sob um `<svg>` | Depende do namespace SVG do `@dxjs/dom`: na v1.4.0 **todos** os ícones saíam vazios (ADR 0016) | 🟢 |

## O que isto implica para quem reimplementa

1. **EC-03 é a distinção que não se pode perder:** CSP restringe o atributo `style`, não o CSSOM. Quem «corrigir» o `virtualList` para classes parte a virtualização; quem o passar a atributo parte a CSP.
2. **EC-04 é segurança, não formatação.** Um CSV é um programa quando o Excel o abre.
3. **EC-05 mostra onde fixar a página:** na **leitura**, não na escrita. Fixar na escrita deixa a tabela vazia quando o filtro muda.
4. **EC-07 é o defeito aberto do módulo** — e só se vê com um teste de desmontagem.
5. **EC-18 e EC-19 vieram de consumidores reais**, não de revisão de código: a consola do Delonix UI e um cartão largo.
