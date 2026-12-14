# Modelo de Domínio — dxjs

> **Agente:** Detetive · **Fase:** Interpretação · **Nível:** Detalhado
> **Gerado:** 2026-12-14 · **Fonte:** `_reversa_sdd/code-analysis.md` (R1–R285, F1–F146, A1–A109), `_reversa_sdd/soul.md`, `_reversa_sdd/data-dictionary.md`, histórico Git (119 commits, 2026-11-05 → 2026-12-13)
> **Escala:** 🟢 CONFIRMADO (lido/medido no código) · 🟡 INFERIDO (padrão, pode estar errado) · 🔴 LACUNA (precisa de validação humana)

---

## 0. Aviso de natureza do domínio

O dxjs **não é uma aplicação de negócio**: é um *framework* de interface — 24 pacotes
`@dxjs/*` publicados como biblioteca. Não há base de dados, não há utilizadores
registados, não há transacções. 🟢

Isto muda o que «domínio» significa aqui. As entidades do domínio não são *Cliente*,
*Factura* ou *Pedido* — são **o nó reactivo, o template, o componente, o pedido de
transporte, a fronteira de suspensão**. As regras de negócio não são políticas
comerciais: são **invariantes do motor**, e a sua violação não dá prejuízo
financeiro, dá **ecrã errado, fuga de memória ou XSS**.

Quem procurar aqui o domínio de *negócio* de uma aplicação feita **com** o dxjs não
o encontra: esse vive na aplicação. O que está aqui é o domínio **do motor**.
🟢 (`package.json` da raiz, 24 pacotes; nenhum esquema, migração, ORM ou `.env` no
inventário — ver `_reversa_sdd/inventory.md`.)

---

## 1. Linguagem ubíqua

Termos que o código usa com sentido próprio e consistente. Quem escrever specs novas
tem de usar estas palavras com este sentido — mudar o vocabulário aqui parte a
rastreabilidade com os 24 capítulos da escavação.

| Termo | Significado no dxjs | Onde se fixa | Confiança |
|---|---|---|---|
| **signal** | Célula de valor lida por função (`s()`) e escrita por `set`. Ler dentro de um efeito **subscreve**. | `core/src/graph.ts` | 🟢 |
| **memo / derived** | Nó calculado, *lazy*, memoizado por `Object.is` (R15). Só recalcula quando lido e sujo. | `core/src/graph.ts` | 🟢 |
| **effect** | Nó-folha com efeito colateral; corre no *flush* da microtarefa. É **dono** do que cria. | `core/src/graph.ts` | 🟢 |
| **owner / root** | Nó da árvore de posse. `createRoot` abre uma raiz **fora** da árvore: ninguém a descarta por si. | `core/src/graph.ts` | 🟢 |
| **coloração** | O estado `CLEAN`/`CHECK`/`DIRTY` de um nó. É o coração do push-pull (ver §4.1). | `core/src/graph.ts` | 🟢 |
| **thunk** | Função sem argumentos passada a um binding. **É** o contrato de reactividade: valor nu é estático, função é vivo. | `dom/src/dom.ts` | 🟢 |
| **template** | Literal com etiqueta `` html`…` ``. As **partes estáticas são sempre literais do código-fonte**, nunca dados (R23). | `dom/src/dom.ts` | 🟢 |
| **binding** | Ligação entre um thunk e um ponto do DOM (texto, atributo, `.prop`, `?attr`, `@event`, `ref`). | `dom/src/dom.ts` | 🟢 |
| **porta (port)** | A interface `Transport` — neutra de protocolo. Tudo acima dela ignora REST/gRPC/SOAP. ADR 0001. | `transport/src/port.ts` | 🟢 |
| **adaptador** | Implementação da porta para um protocolo. | `transport/src/{rest,connect,soap}.ts`, `edge/src/grpc.ts` | 🟢 |
| **perfil (profile)** | Conjunto de descritores de método para um backend concreto (ex.: Seiva). Não é o núcleo (ADR 0001 §7). | `seiva/src/index.ts` | 🟢 |
| **descritor de método** | Normalização IDL-neutra de uma operação (OpenAPI, protobuf, WSDL, registo Seiva). | `transport/src/port.ts` | 🟢 |
| **hidratação de grão fino** | O cliente **não** re-renderiza: adopta o DOM do SSR e liga só os bindings, por marcadores. | `server/src/hydrate.ts` | 🟢 |
| **fronteira (boundary)** | `suspense` ou `errorBoundary`: a unidade de degradação. Falha dentro dela não derruba o documento. | `server/src/render.ts` | 🟢 |
| **orçamento de tamanho** | Tecto em bytes gzip por pacote, verificado por portão de CI. Subi-lo é decisão explícita no commit. | `scripts/` + `package.json` | 🟢 |
| **portão (gate)** | Teste que recusa a entrega: `no-eval`, `jsx-types`, `size`, `contrast`. | CI (`npm run check`) | 🟢 |

---

## 2. Entidades centrais

As 123 entidades do `data-dictionary.md` agrupam-se em **sete famílias**. A tabela dá
a família, o agregado-raiz e a invariante que a define.

| # | Família | Raiz do agregado | Invariante que a define | Módulos | Conf. |
|---|---|---|---|---|---|
| E1 | **Grafo reactivo** | `Owner` (árvore) / `Node` (coloração) | Um nó só é recalculado quando **lido** e **não-CLEAN**; um efeito descarta tudo o que possui a cada re-corrida | `core` | 🟢 |
| E2 | **Template compilado** | `TemplateResult` + cache por *call-site* | As partes estáticas vêm do código-fonte; os dados só entram pelos buracos | `dom`, `jsx` | 🟢 |
| E3 | **Componente e rota** | `Component` / `Route` | Montar é criar um *owner*; desmontar é descartá-lo. A rota resolve-se por correspondência, não por `eval` | `component` | 🟢 |
| E4 | **Chamada de transporte** | `Transport` (porta) + `MethodDescriptor` | O chamador nunca vê o protocolo; o adaptador nunca vê a aplicação | `transport`, `edge`, `soap`, `openapi`, `proto`, `seiva` | 🟢 |
| E5 | **Render do servidor** | `RenderContext` + `Boundary` | O que já foi emitido nunca é retirado; uma fronteira degrada para o seu próprio *fallback* | `server`, `stream` | 🟢 |
| E6 | **Estado assíncrono** | `Resource` / `QueryEntry` | Um pedido em voo não é duplicado por chave; o erro velho continua visível durante o novo pedido | `query`, `transport` (`resource`) | 🟢 |
| E7 | **Vista de consola** | `UiComponent` (kit) + tokens CSS | Cada componente é uma função pura de dados → template; o contraste é medido por teste | `ui`, `charts`, `canvas`, `shell`, `terminal`, `k8s`, `logs`, `forms`, `i18n`, `devtools` | 🟢 |

### 2.1 Mapa de agregados

```mermaid
graph TD
  subgraph E1["E1 · Grafo reactivo (core)"]
    OWNER[Owner]
    SIG[Signal]
    MEMO[Memo]
    EFF[Effect]
    OWNER --> EFF
    SIG -.observado por.-> MEMO
    MEMO -.observado por.-> EFF
  end
  subgraph E2["E2 · Template (dom/jsx)"]
    TPL[TemplateResult]
    BIND[Binding]
    TPL --> BIND
  end
  subgraph E3["E3 · Componente (component)"]
    COMP[Component]
    ROUTE[Route]
    ROUTE --> COMP
  end
  subgraph E4["E4 · Transporte"]
    PORT[Transport · porta]
    DESC[MethodDescriptor]
    ADPT[Adaptadores]
    PORT --> DESC
    ADPT -.implementam.-> PORT
  end
  subgraph E5["E5 · SSR (server/stream)"]
    RCTX[RenderContext]
    BOUND[Boundary]
    RCTX --> BOUND
  end
  subgraph E6["E6 · Estado assíncrono"]
    RES[Resource]
    QE[QueryEntry]
  end
  subgraph E7["E7 · Kit de consola (ui…)"]
    UIC[UiComponent]
    TOK[Tokens CSS]
    UIC --> TOK
  end

  EFF --> BIND
  COMP --> TPL
  QE --> PORT
  RES --> PORT
  UIC --> TPL
  RCTX --> TPL
  BOUND --> RES
```

---

## 3. Regras de negócio consolidadas

As 285 regras estão nos capítulos por módulo. Aqui ficam os **doze princípios
transversais** que as governam: cada um é uma regra que aparece em mais do que um
módulo e cuja violação é, por definição, um defeito.

| ID | Princípio | Regras que o instanciam | Conf. |
|---|---|---|---|
| **P1** | **Nunca `eval`.** Nenhum caminho do kit compõe código a partir de dados. O portão `no-eval` recusa a entrega. | R12, R23, R24, R184 | 🟢 |
| **P2** | **Escape por omissão.** Texto interpolado é texto; HTML cru exige uma porta explícita, e a hidratação recusa-a. | R25, R26, R27, M2 | 🟢 |
| **P3** | **Esquema de URL é lista branca.** `javascript:` e `data:` são apagados em `href`/`src`/`action`, no cliente **e** no SSR. | R28, R29 (H1) | 🟢 |
| **P4** | **Função é reactivo; valor é estático.** O contrato é a aridade, não uma marca. | R16, R120, R187, R208 | 🟢 |
| **P5** | **Quem cria, possui; quem é descartado, cala-se.** Cada re-corrida de efeito descarta o que possui — por isso cada linha de lista com chave tem raiz própria. | R17, R18, R31, R121 (fix `32869a8`) | 🟢 |
| **P6** | **O servidor não corre o cliente.** `@event` e `ref` são descartados antes de se tocar no valor, nos três renderizadores. | R55, R56 (fix `99e7d76`) | 🟢 |
| **P7** | **O que já saiu não volta atrás.** Uma fronteira que falha, expira ou é abortada degrada para o seu *fallback*; o documento já emitido fica. | R57, R58, R59 (M11) | 🟢 |
| **P8** | **Tudo o que cresce tem tecto.** Reconexão com tecto + jitter, buffer de SSE limitado, anel de registos, concorrência de carga limitada a 8, regex limitado. | R45, R46, R87, R269, R270 (H2, M6, M7) | 🟢 |
| **P9** | **Repetir é seguro ou não se repete.** `resource()` tem portão de idempotência simétrico para as retentativas. | R47 (M8) | 🟢 |
| **P10** | **O protocolo é detalhe de arranque.** Nada acima da porta conhece REST, gRPC, SOAP ou o canal em processo. | R39–R44, ADR 0001 | 🟢 |
| **P11** | **O tamanho é contrato.** Cada pacote tem tecto gzip; subi-lo aparece no commit com o número novo. | `5a9b725` (3072→3200 B), auditoria (3200→3456 B) | 🟢 |
| **P12** | **A acessibilidade mede-se, não se declara.** Os pares de contraste são lidos do próprio `ui.css` por um teste que falha sem a correcção. | R9, `packages/ui/test/contrast.test.ts` (`6fad4fb`) | 🟢 |

### 3.1 Regras implícitas apuradas por escavação (não escritas em lado nenhum)

Estas não estão documentadas no `DESIGN.md` nem nos ADRs; foram **deduzidas do
código e confirmadas por medição**. São candidatas naturais a spec explícita.

| ID | Regra implícita | Prova | Conf. |
|---|---|---|---|
| I1 | A paleta de gráficos **dá a volta** na 7.ª série (`s0` = `s6` = `#2563eb`): o kit assume que ninguém desenha 7 séries distintas no mesmo gráfico. | medido: `charts` cap. 14 | 🟢 |
| I2 | `pie`/`doughnut` **ignoram** a 2.ª série em diante, em silêncio: assume-se uma série por gráfico circular. | medido: 2 séries → 1 dataset | 🟢 |
| I3 | O `@dxjs/edge` emite códigos gRPC **numéricos**; o `@dxjs/seiva` classifica por *string*. A ponte entre os dois nunca foi exercitada com dados reais. | medido: `code: 7` → `kind: "unknown"` | 🟢 |
| I4 | Um nível de registo fora de `debug/info/warn/error` **desaparece**: `fatal` e `trace` não são rejeitados, são apagados. | medido: 4 linhas → 2 | 🟢 |
| I5 | `method(id)`/`validator(id)` resolvem contra um objecto nu: `"toString"`, `"constructor"`, `"valueOf"` devolvem funções do `Object.prototype`. | medido: `proto` e `openapi` | 🟢 |
| I6 | O `@dxjs/i18n` aceita qualquer etiqueta de língua para `t()`, mas `n()`/`d()` lançam `RangeError` se o `Intl` a recusar (`pt_AO` com sublinhado). | medido: cap. 24 | 🟢 |
| I7 | O `@dxjs/query` é **registo por chave, último a registar ganha**: um segundo observador reescreve o `fetcher` e o `staleTime` do primeiro. | medido: cap. 17 | 🟢 |
| I8 | Não há recolha de lixo no `@dxjs/query`: `getData` continua a devolver valor depois do `dispose`. | medido: cap. 17 | 🟢 |
| I9 | O `@dxjs/k8s` confia no campo `metadata.name`: dois objectos sem ele entram no `apply` e o `list()` lança no `localeCompare`. | medido: cap. 21 | 🟢 |
| I10 | O `refine` do `@dxjs/forms` com `path: []` é **silenciosamente ignorado** — o formulário submete com a regra violada. | medido: cap. 22 | 🟢 |

---

## 4. Invariantes do motor

As quatro que, se caírem, tornam tudo o resto indefinido.

### 4.1 Invariante da coloração (core)

> Um nó `CLEAN` tem valor correcto. Um nó `CHECK` **pode** estar sujo — só se sabe
> perguntando aos pais. Um nó `DIRTY` está sujo de certeza.
> Uma escrita marca os descendentes directos `DIRTY` e os indirectos `CHECK`; a
> leitura resolve o `CHECK` subindo. 🟢

Consequência medida: **nenhum recálculo sem leitura** — o `memo` que ninguém lê não
corre, por muito que a sua fonte mude. (A1, A2 no cap. 2.)

### 4.2 Invariante de posse (core + dom)

> Tudo o que é criado dentro de um nó pertence a esse nó e morre com ele — **excepto**
> o que nasce dentro de `createRoot`. 🟢

Foi a violação desta invariante que deu o defeito de 2026-11-27 (`32869a8`): as linhas
de uma `list()` com chave nasciam dentro do efeito da lista, logo a primeira mudança
matava as ligações das linhas **que ficavam**. Os *handlers* de evento, sendo
*listeners* nus, continuavam a funcionar — e foi isso que escondeu o defeito.

### 4.3 Invariante de proveniência (dom)

> O que é **estrutura** vem do código-fonte; o que é **dado** entra pelos buracos do
> template e é escapado. Nunca o contrário. 🟢

É o que torna a CSP estrita possível sem `unsafe-inline` nem `unsafe-eval`.

### 4.4 Invariante de monotonia do documento (server + stream)

> Bytes emitidos não se retiram. Toda a degradação acontece **para dentro** da
> fronteira que falhou. 🟢

---

## 5. Lacunas de domínio 🔴

| ID | Lacuna | Porque importa | Quem decide |
|---|---|---|---|
| 🔴 **D-L1** | A lista de feriados de Angola do `@dxjs/ui` (`holidaysFor`) não tem fonte citada; falta confirmar se 4 de Janeiro (Dia dos Mártires da Repressão Colonial) devia constar. | É dado de negócio real embutido num kit de UI; errado, aparece em todos os calendários dos consumidores. | Dono do produto |
| 🔴 **D-L2** | Não há política declarada sobre **quem** valida autorização numa aplicação dxjs: o kit não traz nenhuma (ver `permissions.md`). | Um consumidor pode presumir que o `@dxjs/k8s` ou o `@dxjs/transport` filtram por permissão. Não filtram. | Dono do produto |
| 🔴 **D-L3** | A fronteira entre `@dxjs/edge` (códigos numéricos) e `@dxjs/seiva` (códigos em *string*) nunca foi exercitada ponta a ponta — ver I3. | Classificação de erro errada ⇒ retentativa que não acontece. | Engenharia |
| 🔴 **D-L4** | Não existe critério declarado para o que entra no kit `@dxjs/ui` e o que fica na aplicação (o `holidaysFor` e o `exportTable` são domínio, não widget). | Sem o critério, o kit cresce para dentro do domínio dos consumidores. | Dono do produto |

---

## 6. Rastreabilidade

| Artefacto | Relação com este documento |
|---|---|
| `_reversa_sdd/code-analysis.md` | Origem de R1–R285, F1–F146, A1–A109 — cada princípio de §3 cita as suas |
| `_reversa_sdd/data-dictionary.md` | As 123 entidades por módulo que as sete famílias de §2 agrupam |
| `_reversa_sdd/state-machines.md` | Os estados de E1, E4, E5 e E6 em diagrama |
| `_reversa_sdd/permissions.md` | Porque §5 · D-L2 é lacuna e não omissão |
| `_reversa_sdd/adrs/` | As decisões (retroactivas) que produziram estas invariantes |
| `docs/adr/0001-transport-port-and-adapters.md` | A única decisão que o projecto já tinha registada — é a origem de P10 |
