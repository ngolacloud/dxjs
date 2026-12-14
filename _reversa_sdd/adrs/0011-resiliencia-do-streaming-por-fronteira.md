# ADR 0011 — Uma fronteira que falha degrada para o seu *fallback*, nunca trunca o documento

> **Status:** ACEITE · **retroactivo** (a decisão é o achado M11 da auditoria de 2026-11-25)
> **Decide:** o que acontece a uma resposta de streaming SSR quando uma carga não assenta.
> **Código:** `packages/server/src/render.ts` (`loadBounded`)

## 1. Contexto

No streaming SSR, os bytes vão saindo. Quando o `load()` de um `suspense` não assenta,
há três maus caminhos: **pendurar** a resposta para sempre, **truncar** o documento a
meio, ou deixar o erro subir e derrubar o que já estava bom.

## 2. Decisão

`renderToString`, `renderToChunks` e `renderToStream` (incluindo o caminho **fora de
ordem**) passam a aceitar `StreamOptions { timeout, concurrency, signal }`. Cada
`load()` corre dentro de **`loadBounded`**:

| Limite | Omissão | Comportamento |
|---|---|---|
| `timeout` | 30000 ms | expira a carga; o temporizador é **sempre** limpo ao assentar |
| `signal` (`AbortSignal`) | nenhum | aborta a carga |
| `concurrency` (fora de ordem) | 8 | limita as cargas em voo |

Uma fronteira que **expira, rejeita ou é abortada** degrada para o **seu próprio
*fallback***, em vez de pendurar a resposta ou truncar o documento já emitido. Um
sinalizador `guarded` preserva a semântica do `errorBoundary`: volta a lançar para
uma fronteira que a envolva.

**Invariante que isto fixa:** bytes emitidos não se retiram; toda a degradação
acontece **para dentro** da fronteira que falhou.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Sem tecto** (esperar indefinidamente) | Era o estado anterior: uma dependência lenta pendura a resposta. |
| **Abortar o documento inteiro** | Deita fora o que já estava correcto e já tinha saído. |
| **Tecto global em vez de por fronteira** | Uma carga lenta gastaria o orçamento de todas as outras. |
| **Concorrência ilimitada no caminho fora de ordem** | 1000 fronteiras = 1000 cargas em voo: o servidor derruba-se a si próprio. |

## 4. Consequências

**Positivas** 🟢
- Nenhuma resposta pendura por causa de uma fronteira.
- Nenhum documento sai truncado.
- O `errorBoundary` mantém a semântica que já tinha.

**Negativas** 🟢
- Custou 3200 → 3456 B gzip no `@dxjs/server` (~270 B), «deliberately not obfuscated».
- 30 s por omissão é uma escolha, não uma verdade: uma consola com SLA apertado tem de a baixar à mão.
- Fora de ordem com `concurrency: 8`, a 9.ª fronteira espera — latência que não existia.

## 5. Prova

PoC vermelho→verde do M11 (PR #4) · comentário do `scripts/size.mjs:22-24` · máquina M6 de `state-machines.md`.

## 6. Confiança

🟢 CONFIRMADO.
