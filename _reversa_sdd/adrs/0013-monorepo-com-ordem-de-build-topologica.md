# ADR 0013 — Monorepo de 24 pacotes com grafo acíclico e ordem de compilação topológica

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14; a prova de necessidade é `aa9f6b3`, 2026-11-25)
> **Decide:** como é que 24 pacotes se compilam em árvore limpa.
> **Código:** `scripts/build.mjs` (lista `PKGS`) · `package.json` (`workspaces: ["packages/*"]`)

## 1. Contexto

24 pacotes `@dxjs/*`, todos na versão 1.5.0, com dependências entre si. O `fan-in`
medido concentra-se em poucos: `core 18 · dom 10 · transport 5 · component 2 · ui 2 ·
canvas 1 · query 1 · edge 1`. **16 dos 24 são folhas.**

Em árvore limpa (o caso do CI), compilar `@dxjs/devtools` antes de `@dxjs/dom` dava
`TS2307`: o `.d.ts` do `dom` ainda não existia. Localmente passava — havia `dist/` de
builds anteriores. O defeito só era visível onde interessa.

## 2. Decisão

1. **Grafo de dependências acíclico**, com o `@dxjs/core` na base e as folhas em cima.
2. O `scripts/build.mjs` compila por **ordem topológica**, mantida no array `PKGS`.
3. A condição `development` resolve os `@dxjs/*` para `src/`, pelo que **testar** não
   depende desta ordem — só **compilar** depende.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Um pacote só** | Mata o orçamento por pacote (ADR 0005) e obriga o consumidor a levar tudo. |
| **Referências de projecto do TypeScript** (`composite`) | Resolveria a ordem automaticamente, ao preço de configuração em cada pacote e de um `tsc -b` no caminho crítico. |
| **Ferramenta de monorepo** (nx, turbo) | Dependência pesada para ordenar 24 nós. |
| **Ordem alfabética ou por omissão** | Era o estado que produziu o `TS2307`. |

## 4. Consequências

**Positivas** 🟢
- Compilação determinista em árvore limpa.
- `sideEffects: false` no `@dxjs/ui` faz o *tree-shaking* funcionar nos consumidores.
- Importar um pacote não arrasta o kit inteiro.

**Negativas** 🟢
- **A ordem é mantida à mão.** Um pacote novo mal colocado no `PKGS` só falha no CI, nunca localmente — é uma classe de defeito que volta.
- A fenda entre o que se testa (`src/`) e o que se publica (`dist/`) é real (ver ADR 0006).

## 5. Prova

`aa9f6b3` («compilar devtools depois de dom»), com a validação escrita no próprio commit: `rm -rf packages/*/dist && npm run build` → rc 0, sem TS2307 · `_reversa_sdd/dependencies.md` (fan-in medido, 16 folhas de 24).

## 6. Confiança

🟢 CONFIRMADO.
