# `soap` — Design Técnico

> **Unit:** módulo `soap` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `soapAdapter({endpoint, soapVersion?, codec?})` | Perfil da porta `Transport` |
| `flatXmlCodec` | Descodificador por omissão, para invólucros planos |
| `wsdlOperations(xml, opts)` | WSDL 1.1 → `MethodDescriptor[]` |

```mermaid
flowchart LR
  A[app] --> B["Transport.unary(descritor, req)"]
  B --> C["renderParams: &lt;chave&gt;valor escapado&lt;/chave&gt;"]
  C --> D["buildEnvelope: Envelope · Body · operação"]
  D --> E["fetch POST com content-type por versão"]
  E --> F["texto da resposta"]
  F --> G{"!res.ok ou hasFault?"}
  G -- sim --> H["transportError('soap', faultstring ou Reason/Text ou HTTP n)"]
  G -- não --> I["codec.decode(method, xml)"]
  I --> J["flatXmlCodec (omissão) ou o codec do utilizador"]
```

## Fluxo Principal

### A65 · A guarda de injecção (M5): nomes não são texto (`soap.ts:60-69`) 🟢

```mermaid
flowchart TD
  A["nome de elemento ou operação"] --> B{"casa /^[A-Za-z_][\w.:-]*$/ ?"}
  B -- não --> C["transportError('soap', 'invalid XML … name (possible injection)')<br/>LANÇADO ANTES de qualquer envelope sair"]
  B -- sim --> D["emite &lt;nome&gt;…&lt;/nome&gt;"]
  C --> E["rejeita x&gt;&lt;script · a xmlns=… · a/ · ''"]
  F[VALOR] --> G["escapeXml: &amp; &lt; &gt; \" '"]
  G --> D
```

O escape e a guarda são a mesma defesa vista dos dois lados: **valores escapam-se, nomes
validam-se** (`soap.ts:50-58`, `:71-76`, `:88`, `:96`).

### A66 · O codec plano, e os seus limites declarados (`soap.ts:133-153`) 🟢

```mermaid
flowchart TD
  A["flatXmlCodec.decode(method, xml)"] --> B["isola &lt;Body&gt;…&lt;/Body&gt; (qualquer prefixo)"]
  B --> C["o invólucro da resposta é o PRIMEIRO elemento dentro do Body"]
  C --> D["varre os filhos directos com uma retro-referência ao nome"]
  D --> E{"o texto do filho contém outro elemento?"}
  E -- sim --> F["salta — só folhas"]
  E -- não --> G["result[tag] = unescapeXml(texto.trim())"]
  G --> D
  D --> H["devolve o objecto plano"]
```

A limitação está escrita **em maiúsculas** no próprio ficheiro: **não é um parser de XML**
— assume invólucro plano com filhos folha, sem aninhamento, sem atributos de interesse, sem
etiquetas repetidas e sem espaços de nomes nas folhas.

A ordem do `unescapeXml` importa e está certa: `&amp;` é substituído **em último**, senão um
`&amp;lt;` virava `<`. O `escapeXml` faz o inverso — `&` **primeiro**
(`soap.ts:51-57`, `:156-163`).

### A67 · O leitor de WSDL (`wsdl.ts:16-85`) 🟢

```mermaid
flowchart TD
  A["wsdlOperations(xml, opts)"] --> B["service = nome do portType, ou do service, ou o fallback ('soap')"]
  A --> C["collectActions: por cada &lt;operation name=X&gt;…&lt;/operation&gt;,<br/>procura &lt;soap:operation soapAction=Y/&gt; LÁ DENTRO"]
  A --> D["collectOperationNames: só dentro do &lt;portType&gt; (ou o documento todo se não houver)"]
  D --> E["dedupe por Set"]
  E --> F{"isXmlName(nome)?"}
  F -- não --> G["SALTA — o nome viraria o elemento do Body (M5, defesa em profundidade)"]
  F -- sim --> H["method({id, service, method, wire.soap, idempotent: false})"]
  C --> H
```

O `action` só entra no `wire.soap` quando foi mesmo encontrado no *binding* — **não há
`action: ""` inventado** (`wsdl.ts:72-74`).

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Nome inválido no pedido | `transportError("soap", …)` **antes** do envio (R149) |
| Nome inválido no WSDL | Operação saltada em silêncio (R158) |
| `!res.ok` sem Fault | `transportError` com `HTTP <status>` |
| Fault 1.1 vs 1.2 | `faultstring` vs `Reason/Text` (R153) |
| `serverStream` | `transportError("unimplemented")` (R154) |
| Nenhuma expressão casa | 🟡 `{}` — indistinguível de vazio (F66) |

## Dependências

**`@dxjs/transport`** (porta, `transportError`, `method`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Pedido fixo, resposta por codec substituível | `soap.ts:3-9` | 🟢 |
| Nomes validados, valores escapados | `soap.ts:50-69` | 🟢 |
| `SOAPAction` só na 1.1 | `soap.ts:180-184` | 🟢 |
| `ctx.meta` antes do `SOAPAction`, para não o poder substituir | `soap.ts:180-184` | 🟢 |
| Limites do codec declarados no código, não escondidos | `soap.ts:123-132` | 🟢 |
| Varrimento de WSDL em vez de parser | `wsdl.ts:1-5` | 🟢 |

## Estado Interno

Nenhum entre chamadas: o adaptador é sem estado, e o codec é uma função pura sobre o
texto da resposta. 🟢

## Observabilidade

Nenhuma própria: os erros saem como `transportError("soap", …)` e quem observa é a camada
de cima. 🟢

## Riscos e Lacunas

- 🔴 **F63 — Um pedido aninhado é serializado como `[object Object]`.** O `renderParams`
  faz `String(value)` em cada valor: um objecto vira `[object Object]`, um array vira os
  elementos unidos por vírgula, uma data vira a sua representação local. O tipo do parâmetro
  é o `Req` genérico do descritor, **sem restrição a valores planos**; quem passar uma
  estrutura aninhada — o caso normal em SOAP — envia lixo ao servidor **sem erro nenhum**.
  A assimetria é o ponto: o codec de **resposta** é substituível para cobrir formas ricas;
  o de **pedido** não é.
- 🟡 **F64 — Na SOAP 1.2 o `wire.action` é ignorado por completo.** A acção só é enviada
  como cabeçalho `SOAPAction`, e isso só acontece na 1.1; a 1.2 transporta-a no parâmetro
  `action` do `content-type` (`application/soap+xml;action="…"`), que aqui nunca é escrito.
  Um descritor vindo do `wsdlOperations` traz o `action` do *binding*; com
  `soapVersion: "1.2"` esse valor desaparece em silêncio, e servidores que encaminham por
  acção recusam a chamada.
- 🟡 **F65 — `hasFault` varre a resposta inteira.** A expressão `/<(?:\w+:)?Fault[\s>]/i` é
  aplicada ao documento todo: uma resposta de negócio com um elemento chamado `<Fault>` é
  lida como falha. O domínio SOAP está cheio de campos chamados *Fault*. A verificação devia
  ser feita **dentro do `Body` e no elemento de topo**, como o codec já faz para isolar o
  invólucro.
- 🟡 **F66 — Uma descodificação falhada é indistinguível de uma resposta vazia.** Se nenhuma
  das expressões casar, o `flatXmlCodec` devolve `{}` — o mesmo que devolve para uma operação
  sem resultados. O chamador não tem como saber que o XML não foi compreendido, e o `Res`
  tipado mente. Um `codec` próprio pode lançar; o que vem na caixa **nunca lança**.
