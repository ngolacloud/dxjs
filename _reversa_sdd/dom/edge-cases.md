# `dom` — Casos Extremos

> **Unit:** módulo `dom` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

| # | Caso extremo | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | `` html`<path/>` `` interpolado sob `<svg>` | Compilado na **segunda** cache, com invólucro `<svg>` → nasce em `…/2000/svg` (ADR 0016) | 🟢 |
| EC-02 | **JSX** `<svg><path/></svg>` | `namespaceURI` **xhtml**, e o atributo sai `viewbox`. Medido a 2026-12-13 — 🔴 lacuna aberta | 🟢 |
| EC-03 | JSX dentro de um `<svg>` de `` html`` `` | Também xhtml: `dom.ts:199` deita fora a marca | 🟢 |
| EC-04 | Linha **JSX** dentro de `list()` | `TypeError: Cannot read properties of undefined (reading 'length')` | 🟢 |
| EC-05 | Filho de `<foreignObject>` dentro de `<svg>` | Volta a HTML — excepção explícita (R28) | 🟢 |
| EC-06 | `class="a ${b}"` (interpolação parcial) | **Lança**: `"dxjs: an interpolation must be the entire attribute value"` (R26) | 🟢 |
| EC-07 | `.innerHTML=${}` / `.outerHTML` / `.srcdoc` | Recusado **em silêncio**: sem erro, sem aviso (R23) | 🟢 |
| EC-08 | `onclick=${}` sem `@`, inclusive vindo de um *spread* JSX | Recusado e o atributo removido (R24) | 🟢 |
| EC-09 | `href="java\tscript:alert(1)"` | Bloqueado: os caracteres U+0000–U+0020 são removidos **antes** do teste de esquema | 🟢 |
| EC-10 | `src="data:\timage/png;…"` | **Bloqueado** — o `data:` é testado no valor original, não no limpo. A assimetria falha **fechada** (F10) | 🟢 |
| EC-11 | `src="data:image/png;base64,…"` | Permitido, para `<img src=data:image/…>` funcionar sob `img-src 'self' data:` | 🟢 |
| EC-12 | `style` como **objecto** no caminho JSX | Escrito pelo CSSOM — e **não é reactivo**: medido, `width` ficou em `10px` depois de `w.set("99px")` | 🟢 |
| EC-13 | `${s()}` em vez de `${() => s()}` | Fica estático, sem erro. É o contrato (função = vivo), e a armadilha mais comum | 🟢 |
| EC-14 | `ref=${}` | Dispara **uma vez**, não é reactivo; o contrato só está em comentário (F11) | 🟢 |
| EC-15 | Binding de filho instanciado no fragmento e depois movido | `into()` relê `anchor.parentNode`; o `parent` original ficaria obsoleto (A14) | 🟢 |
| EC-16 | Lista com chave, primeira mudança, linha **mantida** | As ligações continuam vivas **porque** cada linha tem raiz própria. Sem isso, os `@event` continuariam a funcionar e o texto não — o sintoma que escondeu o defeito | 🟢 |
| EC-17 | Lista descartada com linhas acrescentadas depois da montagem | Também essas são derrubadas (`32869a8`) | 🟢 |
| EC-18 | Forma assíncrona **já com dados** a revalidar | **Não** é «pendente»: é disso que o `keepPrevious` vive (R30) | 🟢 |
| EC-19 | Dois literais de template textualmente iguais em sítios diferentes | Compilam **duas** vezes: a chave é a identidade do `TemplateStringsArray`, não o texto | 🟢 |
| EC-20 | `tsc` sobre JSX: `d`, `viewBox`, `cx`, `onDrop`, `onWheel`, `onPaste`, `<my-widget value>`, `style={() => …}` | **Rejeitados** pelos tipos; em contrapartida `<dvi class>` e `<li key={1}>` são **aceites**. Medido | 🟢 |

## O que isto implica para quem reimplementa

1. **EC-16 é o caso que separa uma implementação correcta de uma que parece correcta.** Testar a lista por cliques passa; testar por texto falha.
2. **EC-10 parece um defeito e é uma protecção.** Quem «harmonizar» o `probe` com o `value.trim()` abre um vector.
3. **EC-02/EC-03/EC-04 são a dívida do caminho JSX** — três sintomas da mesma causa: a marca de namespace não atravessa a fronteira JSX.
4. **EC-20 mostra que o portão `gate:jsx-types` não cobre tudo**: aceita um nome de etiqueta errado (`<dvi>`).
