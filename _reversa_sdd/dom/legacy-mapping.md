# Mapeamento do legado — módulo `dom`

**Pacote:** `@dxjs/dom@1.5.0` · `packages/dom` · 4 ficheiros, 776 linhas · 8 ficheiros de teste · depende só de `@dxjs/core`.

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `html` | `packages/dom/src/dom.ts:30` | tag de template |
| `render` | `dom.ts:476` | monta uma vista num host; devolve disposer |
| `list` | `dom.ts:320` | lista com chave |
| `jsxElement` · `Fragment` | `dom.ts:56` · `:46` | ponte para `@dxjs/jsx` |
| `escape` | `escape.ts:18` | escape para contexto de string (SSR) |
| `isUrlAttr` · `isUnsafeProp` · `sanitizeUrl` | `escape.ts:40` · `:50` · `:56` | guardas de segurança |
| `toAsyncSource` · `asyncView` · `suspense` · `awaitBlock` | `async.ts:39` · `:96` · `:113` · `:124` | controlo de fluxo assíncrono |
| Tipos | `dom.ts:23`, `:49`, `:314`, `async.ts:14-28` | `TemplateResult`, `ElementResult`, `ListResult`, `AsyncSource`, `AsyncInput`, `AsyncViewOptions` |

## Internos

| Função | Linha | Papel |
|---|---|---|
| `scanContexts` | `dom.ts:78` | decide atributo vs texto por varrimento |
| `compile` | `dom.ts:109` | compila o call-site uma vez; cache dupla (HTML e SVG) |
| `bindAttr` | `dom.ts:139` | o guarda-portão dos atributos |
| `bindProp` | `dom.ts:214` | equivalente do caminho JSX |
| `bindChild` | `dom.ts:336` | slot reactivo + reconciliador com chave |
| `renderOne` · `realize` · `realizeChildren` | `:193` · `:287` · `:260` | realização de valores e de descritores JSX |
| `walk` · `instantiate` | `:437` · `:455` | percorre o clone e liga os valores |
| `inSvg` | `dom.ts:72` | namespace pelo pai, com excepção do `foreignObject` |

## Segurança: onde está cada guarda

| Marca da auditoria | Guarda | Linha |
|---|---|---|
| M1 | `on*` sem `@` recusado (html e JSX) | `dom.ts:177-182`, `:221-226` |
| M2 | `.prop` recusa `innerHTML`/`outerHTML`/`srcdoc` | `dom.ts:158-167`, `escape.ts:44-52` |
| H1 | `sanitizeUrl` nos atributos de URL | `dom.ts:184-193`, `:253-262`, `escape.ts:56-60` |
| — | interpolação parcial de atributo lança | `dom.ts:443-447` |
| — | o único `innerHTML` é sobre literais estáticos | `dom.ts:118` (`dx-allow-innerHTML`) |

## Rastreabilidade dos achados

| Achado | Caminho:linha |
|---|---|
| F9 — açúcar do JSX ausente no caminho `html` | `dom.ts:205-212`, `:232-251` |
| F10 — assimetria `probe` vs `value.trim()` no `sanitizeUrl` | `escape.ts:56-60` |
| F11 — `ref` não reactivo, contrato só em comentário | `dom.ts:140-147` |
