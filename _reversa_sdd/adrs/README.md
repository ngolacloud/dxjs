# ADRs retroactivos — dxjs

> **Agente:** Detetive · **Gerado:** 2026-12-14
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Como ler esta pasta

O projecto tinha **uma** decisão registada: `docs/adr/0001-transport-port-and-adapters.md`
(ACEITE, 2026-11-25). As outras quinze decisões estruturais estavam **no código e no
histórico**, nunca num documento.

Esta pasta continua a numeração oficial a partir de **0002**, para que não haja dois
ADR 0001 no mesmo projecto. Cada ficheiro aqui é marcado **retroactivo**: a decisão já
estava tomada e construída; o que é novo é o registo.

**Um ADR retroactivo não inventa a deliberação.** Onde o commit declara a razão, a
secção cita-o. Onde não declara, a secção «Alternativas consideradas» vai marcada 🟡 —
é reconstrução a partir do resultado, não memória do autor.

## Índice

| ADR | Título | Origem da decisão | Conf. |
|---|---|---|---|
| [0001](../../docs/adr/0001-transport-port-and-adapters.md) | Transporte agnóstico de protocolo: porta + adaptadores | **oficial**, 2026-11-25 | 🟢 |
| [0002](0002-reactividade-push-pull-com-coloracao.md) | Reactividade push-pull com coloração, sem Virtual DOM | código (`e782d14`, 2026-11-05) | 🟢/🟡 |
| [0003](0003-templates-sem-eval.md) | `html``` compila sem `eval`, com portão de CI | código + portão | 🟢/🟡 |
| [0004](0004-escape-por-omissao-e-lista-branca-de-esquemas.md) | Escape por omissão e lista branca de esquemas de URL | auditoria 2026-11-25 (H1, M1, M2, M5, L1) | 🟢 |
| [0005](0005-orcamento-de-tamanho-como-portao.md) | O tamanho de cada pacote é contrato | `scripts/size.mjs` | 🟢 |
| [0006](0006-typescript-corrido-nativamente-pelo-node.md) | TypeScript corrido nativamente pelo Node | `package.json` | 🟢 |
| [0007](0007-distribuicao-por-github-release.md) | Distribuição por GitHub Release, não por npm | **commit declara**: `91a137c`, 2026-11-26 | 🟢 |
| [0008](0008-cada-linha-com-chave-tem-raiz-propria.md) | Cada linha de `list()` com chave é dona das suas ligações | **commit declara**: `32869a8`, 2026-11-27 | 🟢 |
| [0009](0009-eventos-e-refs-sao-exclusivos-do-cliente.md) | Eventos e *refs* são exclusivos do cliente | **commit declara**: `99e7d76`, 2026-11-25 | 🟢 |
| [0010](0010-hidratacao-de-grao-fino-por-marcadores.md) | Hidratação de grão fino por marcadores, sem re-render | código (`e8ee306`, `c702501`) | 🟢/🟡 |
| [0011](0011-resiliencia-do-streaming-por-fronteira.md) | Uma fronteira que falha degrada para o seu *fallback* | auditoria 2026-11-25 (M11) | 🟢 |
| [0012](0012-auditoria-de-seguranca-como-teste-de-regressao.md) | A auditoria entrega-se como testes, não como relatório | PR #4, 2026-11-25 | 🟢 |
| [0013](0013-monorepo-com-ordem-de-build-topologica.md) | Monorepo de 24 pacotes com ordem de compilação topológica | **commit declara**: `aa9f6b3`, 2026-11-25 | 🟢 |
| [0014](0014-contraste-medido-por-teste.md) | O contraste do tema mede-se a partir do CSS, por teste | **commit declara**: `6fad4fb`, 2026-12-08 | 🟢 |
| [0015](0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md) | As fatias do `appShell` compõem-se | **commit declara**: `c8b3c07`, 2026-12-13 | 🟢/🟡 |
| [0016](0016-templates-aninhados-herdam-o-namespace-svg.md) | Um template aninhado compila-se no espaço de nomes do pai | **commit declara**: `5a9b725`, 2026-11-27 | 🟢 |

## Dependências entre decisões

```mermaid
graph TD
  A0002["0002 · push-pull com coloração"]
  A0003["0003 · sem eval"]
  A0004["0004 · escape + esquemas"]
  A0005["0005 · orçamento de tamanho"]
  A0006["0006 · TS nativo no Node"]
  A0007["0007 · GitHub Release"]
  A0008["0008 · raiz por linha"]
  A0009["0009 · eventos só no cliente"]
  A0010["0010 · hidratação de grão fino"]
  A0011["0011 · fronteira degrada"]
  A0012["0012 · auditoria = testes"]
  A0013["0013 · ordem topológica"]
  A0014["0014 · contraste medido"]
  A0015["0015 · fatias compõem-se"]
  A0016["0016 · namespace do pai"]
  A0001["0001 · porta de transporte (oficial)"]

  A0002 --> A0008
  A0002 --> A0010
  A0003 --> A0004
  A0003 --> A0016
  A0004 --> A0010
  A0009 --> A0010
  A0012 --> A0004
  A0012 --> A0011
  A0005 -.custo medido de.-> A0004
  A0005 -.custo medido de.-> A0011
  A0005 -.custo medido de.-> A0016
  A0006 -.fenda src/dist.-> A0013
  A0007 --> A0003
  A0014 --> A0015
  A0001 -.a única oficial.-> A0002
```

## Decisões **não** registadas como ADR, e porquê

| Tema | Porque não tem ADR | Onde está |
|---|---|---|
| Feriados de Angola no `@dxjs/ui` | Não é decisão de arquitectura, é dado de negócio — e sem fonte citada é uma lacuna, não uma decisão | 🔴 D-L1 em `domain.md` |
| `@dxjs/query`: último a registar ganha | Não há sinal de que tenha sido decidido; parece consequência da implementação | I7 em `domain.md` |
| Níveis de registo a desaparecer (`fatal`, `trace`) | Idem — é comportamento, não decisão | I4 em `domain.md` |
| JSX dentro de `<svg>` no espaço XHTML | Lacuna aberta, por decidir | Consequências do ADR 0016 |
