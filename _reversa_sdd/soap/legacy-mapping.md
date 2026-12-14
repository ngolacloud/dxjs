# Mapeamento do legado — módulo `soap`

**Pacote:** `@dxjs/soap@1.5.0` · `packages/soap` · 3 ficheiros, 297 linhas · 2 ficheiros de teste · depende só de `@dxjs/transport`.
**ADR:** `docs/adr/0001-transport-port-and-adapters.md` — é um perfil da porta.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `soapAdapter` | `soap.ts:166` | adaptador unário da porta `Transport` |
| `flatXmlCodec` | `soap.ts:133` | codec de resposta por omissão (varrimento limitado) |
| `escapeXml` | `soap.ts:51` | escape de `& < > " '` |
| `isXmlName` | `soap.ts:67` | guarda de nome de elemento (M5) |
| `wsdlOperations` | `wsdl.ts:66` | WSDL 1.1 → `Record<string, MethodDescriptor>` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `assertXmlName` | `soap.ts:72` | lança antes de o envelope sair |
| `renderParams` | `soap.ts:83` | objecto plano → filhos XML |
| `buildEnvelope` | `soap.ts:95` | o envelope completo como string |
| `extractFault` / `hasFault` | `soap.ts:110` / `:119` | leitura da falha |
| `unescapeXml` | `soap.ts:156` | inverso do escape, com `&amp;` em último |
| `findServiceName` / `collectActions` / `collectOperationNames` | `wsdl.ts:16` / `:25` / `:42` | as três varreduras do WSDL |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/soap.test.ts` | envelope bem formado e descodificação, `transportError` numa Fault, o escape, extracção de operações e `soapAction` de um WSDL 1.1 |
| `test/security-m5-xml-injection.audit.test.ts` | `isXmlName` aceita nomes reais e recusa marcação/espaços/vazio; chave hostil e operação hostil recusadas **antes** de qualquer envelope sair; uma chamada benigna continua a produzir envelope bem formado (sem falso positivo); o `wsdlOperations` deixa cair nomes inválidos |

**Nada cobre** pedidos aninhados (F63), a SOAP 1.2 com acção (F64), um elemento de negócio chamado `Fault` (F65) nem uma descodificação que não case (F66).

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Suportar pedidos aninhados | `soap.ts:83-92` | F63; é a simetria que falta — o pacote já tem a ideia de codec substituível, falta aplicá-la ao pedido |
| Acção na SOAP 1.2 | `soap.ts:180-184` | F64; vai no parâmetro `action` do `content-type`, não num cabeçalho |
| Detectar Fault só onde deve | `soap.ts:118-121` | F65; o codec já sabe isolar o `Body`; reaproveitar essa extracção |
| Distinguir «não percebi» de «vazio» | `soap.ts:133-153` | F66; mudar o `flatXmlCodec` para lançar altera o contrato de quem hoje recebe `{}` |

## Dependentes

**Nenhum** — é uma das 16 folhas. 🟢 `dependencies.md`
