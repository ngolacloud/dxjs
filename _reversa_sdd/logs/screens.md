# Telas — `@dxjs/logs`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> Fonte: `examples/cloud-shell`, separador **Logs**.

## T-16 · Visor de registos

**Captura:** `logs-cloud-shell-logs.png`

Três linhas, cada uma com origem, nível e mensagem: 🟢

| Origem | Nível | Mensagem |
|---|---|---|
| `api` | **INFO** | listening on :8080 |
| `db` | **WARN** | slow query 420ms |
| `api` | **ERROR** | upstream timeout |

Os três níveis aparecem na mesma tela, o que torna esta a captura de referência para o
contraste de cor por nível.

**Lacunas 🔴:**
- Não há tela com **filtro por nível** aplicado, nem com busca.
- Não há tela com volume alto de linhas — e é aí que vive o `O(n²)` de ingestão do capítulo 23.
- Não há tela do estado em que a origem dos registos se perde (ligação caída).
