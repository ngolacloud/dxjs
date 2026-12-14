# `soap` — `@dxjs/soap`

> **Unit:** módulo `soap` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

Um perfil da porta `Transport` (ADR 0001) para SOAP 1.1 e 1.2, com uma separação
deliberada: **o pedido é construído pelo adaptador; a resposta é produzida por um `codec`
substituível**. A razão está escrita no ficheiro — um backend com uma forma de resposta
idiossincrática só tem de trocar o descodificador. O `flatXmlCodec` que vem na caixa cobre
respostas planas, e nada mais. 🟢 `soap.ts:3-9`

A ideia central da auditoria **M5** está dita em duas linhas: **um nome de etiqueta é
estrutura, não texto — não pode ser escapado como um valor**. Daí a dupla defesa:
*valores escapam-se, nomes validam-se*. 🟢

`packages/soap` · 3 ficheiros, 297 linhas · 2 ficheiros de teste (**um é auditoria**) ·
depende de `@dxjs/transport` · **folha**. 🟢

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `soap.ts` | 204 | adaptador SOAP 1.1/1.2, escape de XML, codec plano por omissão |
| `wsdl.ts` | 85 | leitor de WSDL 1.1 → `MethodDescriptor` |
| `index.ts` | 8 | superfície pública |

## Responsabilidades

- Construir o envelope e enviá-lo com o `content-type` da versão certa. 🟢
- Impedir injecção de marcação, tanto em valores como em nomes. 🟢
- Classificar falhas: HTTP e Fault, com a mensagem de cada versão. 🟢
- Ler um WSDL 1.1 comum e produzir descritores. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R148 | **Valores escapam-se, nomes validam-se.** `escapeXml` cobre `& < > " '`; `isXmlName` aceita um subconjunto conservador da produção `Name` do XML | 🟢 |
| R149 | **A guarda lança antes de qualquer envelope sair** — nem a chave de um parâmetro nem o nome da operação chegam à rede se forem inválidos (M5) | 🟢 |
| R150 | **`renderParams` salta `undefined`** mas emite `null` como a string `"null"` | 🟢 |
| R151 | **O `content-type` muda com a versão:** `text/xml; charset=utf-8` (1.1) ou `application/soap+xml` (1.2); o cabeçalho `SOAPAction` **só é enviado na 1.1** | 🟢 |
| R152 | **`ctx.meta` é espalhado nos cabeçalhos antes do `SOAPAction`**, logo não pode substituí-lo na 1.1 | 🟢 |
| R153 | **Uma resposta é erro se `!res.ok` OU se tiver Fault**, e a mensagem vem do `faultstring` (1.1), do `Reason/Text` (1.2) ou de `HTTP <status>` | 🟢 |
| R154 | **O adaptador é só unário:** SOAP não tem streaming nativo, e `serverStream` lança `transportError("unimplemented")` | 🟢 |
| R155 | **O `flatXmlCodec` é um varrimento limitado, não um parser**, e a limitação está declarada no código | 🟢 |
| R156 | **A ordem de (des)escape é a correcta:** `&` **primeiro** a escapar, `&amp;` **último** a desescapar | 🟢 |
| R157 | **O WSDL é lido por varrimento limitado**, só nas formas comuns do WSDL 1.1 — sem grafo de *imports* nem permutações de espaços de nomes | 🟢 |
| R158 | **Operações com nome inválido são saltadas em silêncio** pelo leitor de WSDL (defesa em profundidade da M5) | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `escapeXml` sobre os 5 caracteres | Must | `&` primeiro (R156) |
| RF-02 | `isXmlName` com `/^[A-Za-z_][\w.:-]*$/` | Must | Rejeita `x><script`, `a xmlns=…`, `a/` e `""` |
| RF-03 | Guarda aplicada a chaves de parâmetro e ao nome da operação | Must | **Lança antes** de o envelope sair (R149) |
| RF-04 | `renderParams` | Must | Salta `undefined`; `null` ⇒ `"null"` (R150) |
| RF-05 | `buildEnvelope` com `Envelope`/`Body`/operação | Must | Namespace conforme a versão |
| RF-06 | POST com o `content-type` da versão | Must | `SOAPAction` só na 1.1 (R151) |
| RF-07 | Classificação de erro | Must | `faultstring` / `Reason/Text` / `HTTP n` (R153) |
| RF-08 | `flatXmlCodec.decode` | Must | Só folhas do primeiro elemento do `Body`; `unescapeXml` com `&amp;` em último |
| RF-09 | `codec` substituível | Must | Quem tem resposta rica troca o descodificador |
| RF-10 | `serverStream` ⇒ `unimplemented` | Must | R154 |
| RF-11 | `wsdlOperations(xml, opts)` | Should | Nome de serviço do `portType`, depois `service`, depois `"soap"`; `action` só se encontrada no *binding* |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Dupla defesa contra injecção de marcação (M5) | `soap.ts:50-76` | 🟢 |
| Segurança | O leitor de WSDL repete a guarda | `wsdl.ts:53-56` | 🟢 |
| Correcção | 🔴 **Pedido aninhado vira `[object Object]`, sem erro** | `soap.ts:82-91` (F63) | 🟢 |
| Interop | 🟡 **Na 1.2 o `wire.action` desaparece em silêncio** | `soap.ts:180-184` (F64) | 🟢 |
| Correcção | 🟡 **`hasFault` varre o documento todo**: um `<Fault>` de negócio vira falha | `soap.ts:118-121` (F65) | 🟢 |
| Observabilidade | 🟡 **Descodificação falhada = `{}`, indistinguível de resposta vazia** | `soap.ts:141-151` (F66) | 🟢 |
| Limites declarados | O codec não é parser; o WSDL é varrimento | `soap.ts:123-132`, `wsdl.ts:1-5` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um nome de operação "x><script"
Quando se monta a chamada
Então lança transportError("soap", "invalid XML … name (possible injection)")
E nenhum envelope chega à rede

Dado um valor com & < > " '
Quando se renderiza o parâmetro
Então todos ficam escapados, com & tratado primeiro

Dado um parâmetro undefined e outro null
Quando se renderizam
Então o primeiro é omitido e o segundo vira "null"

Dado soapVersion 1.1
Quando se envia
Então o content-type é text/xml; charset=utf-8 e há cabeçalho SOAPAction

Dado soapVersion 1.2
Quando se envia
Então o content-type é application/soap+xml e não há SOAPAction
E 🟡 hoje o wire.action perde-se (F64)

Dado ctx.meta com uma chave SOAPAction em 1.1
Quando se montam os cabeçalhos
Então o SOAPAction do descritor prevalece

Dado uma resposta com Fault 1.2
Quando se classifica
Então o erro traz o Reason/Text

Dado um invólucro plano com filhos folha
Quando o flatXmlCodec descodifica
Então devolve o objecto plano, com as entidades desescapadas

Dado um WSDL com uma operação de nome inválido
Quando se lêem as operações
Então essa é saltada em silêncio
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Guarda e escape (RF-01…RF-03) | **Must** | É a auditoria M5 |
| Envelope e content-type (RF-05, RF-06) | **Must** | Sem isso não há SOAP |
| Classificação de erro (RF-07) | **Must** | R153 |
| Pedido aninhado (F63) | **Must** | 🔴 hoje envia lixo sem erro |
| Codec substituível (RF-09) | **Must** | É a separação declarada |
| Leitor de WSDL (RF-11) | Should | Varrimento limitado, assumido |
| Parser de XML completo | **Won't** | Declarado em maiúsculas no ficheiro |
| Streaming | **Won't** | SOAP não o tem (R154) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `soap.ts:50-76` | `escapeXml`, `isXmlName`, guarda | 🟢 |
| `soap.ts:82-110` | `renderParams`, `buildEnvelope` | 🟢 |
| `soap.ts:118-163` | `hasFault`, `flatXmlCodec`, `unescapeXml` | 🟢 |
| `soap.ts:170-202` | adaptador, `unary`, `serverStream` | 🟢 |
| `wsdl.ts:16-85` | `wsdlOperations`, `collectActions`, `collectOperationNames` | 🟢 |
| `test/*` | 2 ficheiros, 1 auditoria (M5) | 🟢 |

## Referências

`code-analysis.md` cap. 12 (R148–R158, F63–F66, A65–A67) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) · [ADR 0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) ·
`permissions.md` · `soap/legacy-mapping.md`
