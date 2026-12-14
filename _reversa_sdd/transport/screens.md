# Telas — `@dxjs/transport`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright),
> contra o servidor verdadeiro do exemplo (`examples/tarefas/server`, Node sem dependências).
> Fonte: `examples/tarefas`. Capturas em [`screenshots/`](screenshots/).

Esta é a prova mais completa do repositório: **um backend real, REST e SSE na mesma origem, sob
CSP estrita**, com duas janelas abertas ao mesmo tempo. Cobre os fluxos
[F3](../user-stories/f3-falar-com-um-backend.md) e
[F4](../user-stories/f4-acompanhar-ao-vivo.md).

## T-19 · Lista inicial

**Captura:** `transport-tarefas-lista-inicial.png`

Três cartões de contagem — **TAREFAS 2**, **POR FAZER 1**, **FEITAS 1**. Cartão **Nova tarefa**
com o campo «O que há para fazer?» e o botão **Adicionar**. Cartão **Tarefas** com duas linhas:
«Ligar o frontend ao backend» (marcada, ficha verde **feita**) e «Mostrar as tarefas ao vivo»
(ficha cinzenta **por fazer**). 🟢

Os dados vêm de `GET /v1/tasks`, verificado com `curl` contra o mesmo servidor. 🟢

## T-20 · Depois de criar (separador A)

**Captura:** `transport-tarefas-apos-criar.png`

Escrevi «Tarefa criada pelo Visor» e carreguei em **Adicionar**. A linha aparece e os
contadores passam a **3 / 2 / 1**. 🟢

## T-21 · O mesmo, noutro separador, sem recarregar

**Captura:** `transport-tarefas-sse-outro-separador.png`

**Esta é a captura que prova o SSE.** O separador B foi aberto *antes* da criação e **nunca foi
recarregado**. Mostra as três tarefas, a nova incluída, e os contadores já em 3 / 2 / 1. 🟢

O servidor difunde a lista inteira a cada alteração (`broadcast()` em `server.js:25`); o cliente
recebe-a por `GET /v1/tasks/stream`. Um só cliente composto faz as duas coisas — REST para
escrever, SSE para ouvir (`composeTransport`, ADR [0001](../adrs/)).

## T-22 · Marcar no B, ver no A

**Captura:** `transport-tarefas-toggle-propagado.png`

Marquei a primeira caixa no separador B; o separador A reflecte a mudança. A propagação é nos
dois sentidos. 🟢

## O que a execução provou, além das telas

**Zero violações de CSP. 🟢** Com a CSP do servidor do exemplo
(`default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'`), um ouvinte de
`securitypolicyviolation` registou **nenhuma** violação ao longo de carregar a página, criar uma
tarefa e marcar outra. `document.querySelectorAll('[style]')` devolveu **0**: o kit não escreve
um único atributo `style` em execução.

Os ADRs [0003](../adrs/0003-templates-sem-eval.md) e
[0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) deixam de ser promessa de
*design* e passam a facto medido sob interacção real.

**Zero erros de consola.** 🟢

## Lacunas 🔴

- Não há tela do **servidor em baixo**: o que o utilizador vê quando o SSE cai é o ponto fraco
  descrito no capítulo 5, e continua sem imagem.
- Não há tela de **reconexão** nem do intervalo em que a lista está obsoleta.
- Não há tela de **erro de escrita** (POST recusado).

As três são a mesma: **o caminho infeliz não está fotografado em lado nenhum do repositório.**
