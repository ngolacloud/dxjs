# F6 — Desenvolver e publicar

> **Units:** `dev` · `jsx` · `devtools` · `charts` · **Gerado:** 2026-12-14

## História

> **Como** programador,
> **quero** guardar um ficheiro e ver o resultado sem recarregar nem perder o estado,
> **para** iterar depressa; e depois publicar com a garantia de que não cresci o *bundle*.

## Fluxo

```mermaid
sequenceDiagram
  participant P as Programador
  participant V as dxjs dev
  participant B as Browser
  participant CI as CI
  P->>V: npx dxjs dev
  V->>V: 4 guardas (caminho, tipo, tamanho, HMR)
  V->>V: TypeScript corrido nativamente (ADR 0006)
  P->>V: guarda um ficheiro
  V-->>B: evento de HMR
  B->>B: troca o módulo, mantém o estado dos signals
  P->>B: abre o painel de devtools
  B->>B: inspector instalado → o core aloca handles
  P->>CI: git push
  CI->>CI: gate:no-eval · gate:jsx-types · npm test · gate:size
  CI-->>P: verde ou vermelho
```

## Critérios de Aceitação

```gherkin
Dado um pedido com .. no caminho
Quando o dev server o serve
Então é recusado pelo guarda de caminho

Dado um ficheiro .ts pedido pelo browser
Quando é servido
Então é transformado e entregue com o tipo certo

Dado um ficheiro guardado
Quando o HMR corre
Então o módulo é trocado e o estado dos signals sobrevive

Dado nenhum inspector instalado
Quando o core corre
Então o caminho quente é uma só verificação de nulo

Dado um push
Quando o CI corre
Então nenhum eval passa, os tipos de JSX batem certo, os testes passam e o tamanho cabe nos tectos

Dado um pacote que cresceu
Quando o gate:size corre
Então falha, e só um comentário com valor antigo, razão e custo medido o autoriza

Dado um <svg><path/></svg> escrito em JSX
Quando se rende
Então 🔴 hoje sai em xhtml e não desenha nada (F81)

Dado uma linha de list() escrita em JSX
Quando se rende
Então 🔴 hoje lança TypeError (F82)

Dado 8000 nós com o inspector ligado
Quando se captura o grafo
Então 🔴 hoje custa 261 ms, 273× o caminho sem devtools (F106)

Dado o exemplo escrito no comentário do devtoolsPanel
Quando se segue
Então 🔴 hoje aparece o código-fonte da função no ecrã (F107)
```

## Regras envolvidas

R71–R86 (`dev`) · R184–R195 (`jsx`) · R221–R229 (`devtools`) · R170–R183 (`charts`) ·
[ADR 0005](../adrs/0005-orcamento-de-tamanho-como-portao.md) ·
[ADR 0006](../adrs/0006-typescript-corrido-nativamente-pelo-node.md) ·
[ADR 0007](../adrs/0007-distribuicao-por-github-release.md) ·
[ADR 0013](../adrs/0013-monorepo-com-ordem-de-build-topologica.md)

## Notas

🟡 **Os portões que apanhariam uma regressão de integração são os que não correm por omissão.**
O `npm run check` nunca compila um `.tsx` (F87), e `test:csp`, `test:hmr` e
`typecheck:consumer` estão igualmente de fora. A prova forte do `@dxjs/jsx` — esbuild a sério
contra happy-dom — existe e está fora do portão.
