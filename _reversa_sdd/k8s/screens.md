# Telas — `@dxjs/k8s`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> Fonte: `examples/cloud-shell`, separador **Resources**.

## T-17 · Recursos — lista de Pods

**Captura:** `k8s-cloud-shell-resources.png`

Título **Pods** e uma tabela de quatro colunas: 🟢

| NAME | NAMESPACE | KIND | STATUS |
|---|---|---|---|
| `api-2c4` | default | Pod | **Pending** |
| `web-7f9` | default | Pod | **Running** |

Rodapé de paginação: «Showing 1 – 2 of 2», `‹ Prev`, «Page 1 / 1», `Next ›`. 🟢

**Leitura 🟢:** a paginação aparece mesmo com uma só página e com os dois botões inactivos.
É coerente com o resto do kit (a console Delonix faz igual), e é informação, não ruído: diz ao
utilizador que está a ver tudo.

**Lacunas 🔴:** só o `kind: Pod` aparece. Nenhuma tela mostra outro Kind, nem um recurso em
estado de erro (`CrashLoopBackOff`, `Evicted`), nem a lista vazia.
