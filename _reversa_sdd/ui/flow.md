# Fluxo de navegação — dxjs

> Produzido pelo **Visor** em 2026-12-14, de navegação real em Chromium 158.
> Cada seta foi percorrida; nenhuma é suposição. 🟢

## Mapa geral

As três aplicações de prova **não se ligam entre si**: são três raízes independentes, cada uma
com o seu `index.html`. Não existe navegação entre elas.

```mermaid
flowchart TB
  subgraph G["examples/ui-gallery — unit ui"]
    G0["Galeria<br/>(página única, 11 secções)"]
    G0 -->|"âncoras na barra superior"| G0
    G0 -->|"botão Theme"| GT["data-theme: dark ⇄ light"]
    GT --> G0
    G0 -->|"Open modal"| GM["Modal «Edit account»"]
    G0 -->|"Open drawer"| GD["Drawer lateral"]
    G0 -->|"Open palette (⌘K)"| GP["Paleta de comandos"]
    G0 -->|"Actions ▾"| GME["Menu dropdown"]
    G0 -->|"Show popover"| GPO["Popover"]
    G0 -->|"Delete"| GPC["Popconfirm"]
    GM -->|"clique no fundo · × · Cancel"| G0
    GM -.->|"❌ Escape NÃO fecha (F148)"| GM
    GD -.->|"❌ Escape NÃO fecha (F148)"| GD
    GP -.->|"❌ Escape NÃO fecha (F148)"| GP
    G0 -->|"☰ a 390 px"| GMB["Navegação móvel"]
  end
```

```mermaid
flowchart TB
  subgraph S["examples/cloud-shell"]
    SD["Dashboard<br/>unit shell"]
    ST["Terminal<br/>unit terminal"]
    SL["Logs<br/>unit logs"]
    SR["Resources — Pods<br/>unit k8s"]
    SD <--> ST
    ST <--> SL
    SL <--> SR
    SR <--> SD
    SD -->|"Toggle theme"| SD
    SD -->|"Ctrl+K"| SP["Paleta de comandos"]
    SP -->|"Ctrl+K · Escape ✅"| SD
    SP -->|"escrever «log» → Go to Logs"| SL
    ST -->|"comando + Enter"| ST
  end
```

```mermaid
flowchart TB
  subgraph D["examples/delonix-dx-console"]
    DD["Dashboard<br/>unit charts"]
    DC["Containers<br/>unit ui"]
    DX["Images · Stacks · Networks · Volumes<br/>painel «Outside this proof of concept»"]
    DD <--> DC
    DC <--> DX
    DX --> DD
    DC -->|"campo «Filter this list…»"| DCF["Lista filtrada<br/>10 → 8 linhas"]
    DC -->|"fichas All · Running · Paused · Stopped"| DCS["Lista por estado"]
    DC -->|"Next › / ‹ Prev"| DC
    DCF --> DC
    DCS --> DC
  end
```

```mermaid
flowchart LR
  subgraph T["examples/tarefas — unit transport"]
    TA["Separador A"]
    TB["Separador B"]
    SRV[("Servidor Node<br/>REST + SSE<br/>CSP estrita")]
    TA -->|"POST /v1/tasks"| SRV
    TB -->|"POST /v1/tasks/:id/toggle"| SRV
    SRV -->|"GET /v1/tasks/stream<br/>lista inteira a cada alteração"| TA
    SRV -->|"GET /v1/tasks/stream"| TB
  end
```

## Pontos de entrada e saída

| Aplicação | Entrada | Saída |
|---|---|---|
| ui-gallery | `/` (página única) | nenhuma |
| cloud-shell | `/` → Dashboard | nenhuma |
| console Delonix | `/` → Dashboard | nenhuma |
| tarefas | `/` servido pelo backend | nenhuma |

**Nenhuma das quatro tem rota, URL por vista ou histórico.** 🟢 A vista activa vive num *signal*
em memória: recarregar devolve sempre ao estado inicial, e o botão «voltar» do browser não
desfaz uma navegação dentro da aplicação. Medido em `app.ts` de cada exemplo.

Isto é coerente com a ausência de um pacote de encaminhamento no monorepo — **o dxjs não traz
router**, e o inventário de telas acaba de o tornar visível.

## Fluxos principais percorridos

1. **Ver um componente** — Galeria → âncora → secção → alternar tema. 🟢
2. **Abrir e fechar um overlay** — Galeria → Open modal → fundo/×/Cancel. ⚠️ **a saída por
   Escape está partida (F148)**.
3. **Mudar de vista num painel** — Cloud Shell → separador → vista. 🟢
4. **Encontrar pelo teclado** — Cloud Shell → Ctrl+K → escrever → Enter → vista. 🟢
5. **Filtrar uma lista** — Console → Containers → filtro ou ficha de estado. 🟢
6. **Escrever e ver ao vivo** — Tarefas, separador A escreve, separador B actualiza sem
   recarregar. 🟢 É o fluxo mais completo do repositório.
