# ADR 0004 — Escape por omissão e lista branca de esquemas de URL

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14; endurecido na auditoria de 2026-11-25)
> **Decide:** o que acontece a um dado que chega ao DOM.
> **Código:** `packages/dom/src/dom.ts`, `packages/server/src/render.ts`, `packages/server/src/hydrate.ts`

## 1. Contexto

Um dado interpolado pode ir parar a três sítios com semânticas diferentes: texto,
atributo e **atributo que é URL**. Escapar texto resolve o primeiro caso e não resolve
nenhum dos outros: `<a href=${x}>` com `x = "javascript:alert(1)"` é XSS sem um único
caracter especial.

## 2. Decisão

1. **Texto interpolado é texto.** O escape é por omissão, não por opção (R25–R27).
2. **HTML cru exige uma porta explícita** (`unsafeHTML`), e a **hidratação recusa-a**:
   um `.prop` com HTML cru é rejeitado (achado M2).
3. **`href`, `src` e `action` passam por lista branca de esquemas**: `javascript:` e
   `data:` são apagados — **no cliente e no SSR** (achado H1).
4. O SSR deixou de emitir `on*` inline (M1) e nomes de etiqueta/operação SOAP são
   escapados ou validados antes do envelope (M5).
5. Interpolação dentro de `<script>`/`<style>` é **recusada**: não existe escape
   seguro de CSS/JS (achado L1, `@dxjs/server` 3456 → 3584 B).

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Escape só no cliente** | O SSR emite a mesma marcação. Um vector no servidor não é meio vector. A auditoria encontrou exactamente isto e a correcção é simétrica. |
| **Lista negra de esquemas** | `javascript:`, `JaVaScRiPt:`, `java\0script:`… A lista negra perde sempre. |
| **Sanitizar HTML cru em vez de o recusar na hidratação** | Um sanitizador é superfície nova e um orçamento novo. Recusar é mais barato e mais honesto. |
| **Escapar `<script>`/`<style>`** | Não há escape correcto: o contexto é uma linguagem diferente. Recusar é a única resposta certa. |

## 4. Consequências

**Positivas** 🟢
- O caminho inseguro é o explícito; o caminho por omissão é o seguro.
- Cliente e servidor têm a **mesma** política, verificada pelos mesmos testes.

**Negativas** 🟢
- `unsafeHTML` não sobrevive à hidratação: uma página que o use não é hidratável nesse ponto. É uma limitação real, não um defeito.
- Custo em bytes assumido e anotado no orçamento: `@dxjs/server` 3072 → 3200 (H1/M1/M2, ~40 B) → 3456 (M11) → 3584 (L1, ~55 B), «deliberately not obfuscated».

## 5. Prova

PoC vermelho→verde de cada achado (PR #4) · comentários do `scripts/size.mjs:19-27` · cap. 3 e 6 de `code-analysis.md`.

## 6. Confiança

🟢 CONFIRMADO.
