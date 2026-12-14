# ADR 0006 — TypeScript corrido nativamente pelo Node, sem passo de compilação para testar

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14)
> **Decide:** como é que o código se corre em desenvolvimento e em teste.
> **Código:** `package.json` (scripts, `engines.node >= 22`)

## 1. Contexto

O ciclo habitual de um projecto TypeScript é `tsc` (ou um *bundler*) antes de cada
teste. Isso introduz um artefacto intermédio entre o que se escreve e o que se corre —
e foi precisamente um artefacto velho (`dist/` de um build anterior) que escondeu o
defeito de ordem de compilação corrigido no ADR 0013.

## 2. Decisão

O Node ≥ 22 corre os `.ts` directamente, por *type-stripping*. Os testes são
`node --test` sobre os ficheiros-fonte:

```
test: node --conditions=development --test packages/*/test/*.test.ts examples/*/test/*.test.ts
```

- `engines.node: ">=22"` 🟢
- A condição `development` resolve os `@dxjs/*` para `src/`, não para `dist/`.
- O `esbuild` entra **só** para medir tamanho e para construir os exemplos e a documentação.
- A verificação de tipos é um **portão à parte** (`gate:jsx-types`, `typecheck:consumer`), não um pré-requisito de correr.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **`tsc` antes de cada teste** | Lento, e põe um artefacto entre o fonte e o teste. |
| **`ts-node` / `tsx` / `vitest`** | Dependência de desenvolvimento a mais para fazer o que o Node 22 já faz. O repositório tem **uma** dependência de execução de terceiros (`chart.js`). |
| **Testar o `dist/`** | Testaria o *bundler*, não o código. E foi um `dist/` velho que escondeu o TS2307 do `aa9f6b3`. |

## 4. Consequências

**Positivas** 🟢
- O que falha num teste é a linha que se lê no editor.
- Árvore limpa e árvore de CI correm o mesmo caminho — quase: ver a nota negativa.
- Zero dependências de execução no motor.

**Negativas** 🟢
- Node 22 é um piso duro: quem estiver em 20 não corre os testes.
- *Type-stripping* **não verifica tipos**: um erro de tipo só aparece nos portões `tsc`, não no `npm test`. Foi o que deixou passar os erros corrigidos em `a8e9968` («tsc type errors in mobilenav/popover/pagination/touch»).
- Correr `src/` em teste e publicar `dist/` cria uma fenda: o comportamento do `dist/` mede-se à parte (foi assim que se verificou que o `dist/` do `@dxjs/charts` mantém o `Chart.register`).

## 5. Prova

`package.json` (scripts e `engines`) · commits `aa9f6b3` e `a8e9968` · sondas sobre `packages/charts/dist/index.js` no cap. 14.

## 6. Confiança

🟢 CONFIRMADO.
