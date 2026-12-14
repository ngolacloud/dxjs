# Telas — `@dxjs/terminal`

> Levantadas pelo **Visor** em 2026-12-14, de execução real em Chromium 158 (Playwright).
> Fonte: `examples/cloud-shell`, separador **Terminal**.

## T-14 · Terminal — estado inicial

**Captura:** `terminal-cloud-shell-terminal.png`

Um único `<pre>` com a linha de boas-vindas «Welcome to the dxjs Cloud Shell.» e, por baixo, o
campo de entrada `input.dx-term-in`, com `aria-label="Terminal input"`, `autocomplete="off"` e
`spellcheck="false"`. 🟢

## T-15 · Terminal — depois de três comandos

**Captura:** `terminal-cloud-shell-apos-comandos.png`

Escrevendo `help`, `ls` e `xyz`, cada um seguido de Enter, o buffer fica: 🟢

```
Welcome to the dxjs Cloud Shell.
$ help
sh: command not found: help
$ ls
sh: command not found: ls
$ xyz
sh: command not found: xyz
```

**Leitura 🟢:** o eco do comando (`$ help`) e a resposta de erro vêm do componente; o exemplo
**não regista nenhum comando**, por isso tudo cai no mesmo ramo. O que a tela prova é o ciclo
— entrada, eco, resposta, nova linha — não o repertório de comandos.

**Lacuna 🔴:** não há tela de um comando **bem sucedido**, nem de saída longa (onde o `O(n²)` de
ingestão do capítulo 20 se manifestaria), nem de entrada enquanto um comando corre.
