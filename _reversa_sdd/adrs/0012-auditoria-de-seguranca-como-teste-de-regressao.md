# ADR 0012 — A auditoria de segurança entrega-se como testes, não como relatório

> **Status:** ACEITE · **retroactivo** (a decisão é o PR #4, 2026-11-25)
> **Decide:** qual é a forma de uma conclusão de segurança neste projecto.
> **Prova directa:** commit `Security audit 2026-11-25 (H1–H5, M1–M11, L1–L13) + transport docs (#4)`

## 1. Contexto

A 2026-11-25 fez-se uma auditoria com 29 achados classificados (H1–H5 altos, M1–M11
médios, L1–L13 baixos). Um relatório em markdown teria registado 29 frases. Nove dias
depois, ninguém saberia quais continuavam verdadeiras.

## 2. Decisão

Cada remediação entra com **um PoC vermelho→verde**: um teste que falha contra o
código antigo e passa contra o novo. A auditoria deixa de ser documento e passa a ser
**superfície de regressão**, corrida por `npm run check` a cada entrega (375 testes à
data do commit, mais os portões `no-eval`, `jsx-types` e `size`).

Agrupamento dos achados, tal como o commit os descreve:

- **XSS e injecção (cliente/SSR):** H1 esquemas de URL, H3 injecção de fórmulas em CSV, M1 `on*` inline no SSR, M2 `.prop` com HTML cru na hidratação, M5 nomes XML/SOAP.
- **Fiabilidade e limites:** H2 regex limitado (ReDoS), H5 efeito que lança já não entope o grafo, M6 reconexão SSE com tecto e jitter (e `retry:0` ignorado), M7 buffer SSE limitado, M8 portão de idempotência no `resource()`, M9 `wsAdapter.auth` como *frame* de autorização.
- **Resiliência do streaming:** M11 (ver ADR 0011).
- **Servidor de desenvolvimento:** M3/M4, mais os guardas L4 (*realpath*) e L13 (URL de módulo HMR).

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Relatório em markdown** | Envelhece em silêncio; ninguém sabe que achado voltou. |
| **Corrigir sem teste** | A correcção regride na refactorização seguinte e ninguém dá por isso. |
| **Ferramenta de análise estática** | Não vê nenhum destes: o H1 é semântica de URL, o M11 é topologia de streaming, o M8 é semântica HTTP. |

## 4. Consequências

**Positivas** 🟢
- Cada ❌ da matriz de `permissions.md` tem um teste por trás, e é isso que a torna verdadeira.
- O custo em bytes de cada endurecimento ficou anotado no orçamento (ADR 0005) — rastreável achado a achado.

**Negativas** 🟢
- A suite cresce com cada achado e o `check` fica mais lento.
- Um achado **só** existe se houver um teste: o que não é testável fica fora do registo. É o caso das lacunas 🔴 de `permissions.md` (P-L1 … P-L4), que são de política e não de código.

## 5. Prova

PR #4 · `npm run check` (375 testes à data) · os comentários de orçamento do `scripts/size.mjs`.

## 6. Confiança

🟢 CONFIRMADO.
