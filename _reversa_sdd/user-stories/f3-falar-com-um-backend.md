# F3 — Falar com um backend

> **Units:** `transport` · `openapi` · `proto` · `soap` · `seiva` · `edge` · `query`
> **Gerado:** 2026-12-14

## História

> **Como** programador cuja aplicação tem de falar com REST hoje e com gRPC amanhã,
> **quero** escrever a chamada uma vez contra uma porta,
> **para** trocar de protocolo sem tocar na aplicação.

É a tese do **ADR 0001**, e tem a prova mais forte do monorepo: o 5.º teste do `@dxjs/seiva`
corre a **mesma** função `createAccount` sobre `restAdapter` e sobre `embeddedAdapter`, e o
erro que sai é indistinguível. 🟢

## Fluxo

```mermaid
sequenceDiagram
  participant A as Aplicação
  participant Q as @dxjs/query
  participant T as Transport (porta)
  participant X as Adaptador
  participant S as Backend
  A->>Q: query(client, key, () => call(id, req))
  Q->>T: unary(descritor, req, ctx) — deduplicado
  T->>T: interceptors (seivaErrors, retry)
  T->>X: rest / connect / grpc nativo / soap / embedded
  X->>S: HTTP, HTTP/2 ou em processo
  S-->>X: resposta ou erro
  X-->>T: valor, ou transportError
  T-->>Q: SeivaError normalizado
  Q-->>A: data / error / isLoading, como sinais
```

Os descritores vêm de um documento: `openapi(doc)` para REST, `protoServices(fd)` para gRPC,
`wsdlOperations(xml)` para SOAP. Nenhum deles exige passo de compilação. 🟢

## Critérios de Aceitação

```gherkin
Dado a mesma função de aplicação
Quando corre sobre restAdapter e sobre embeddedAdapter
Então o resultado e o erro são indistinguíveis

Dado um 422 com erros de campo
Quando se normaliza
Então chega um SeivaError com kind validation e os campos preenchidos

Dado um 412
Quando se normaliza
Então kind é conflict — é a concorrência optimista a chegar à UI

Dado dois componentes a pedir a mesma chave ao mesmo tempo
Quando montam
Então há um só pedido em voo

Dado um 503
Quando se classifica
Então retryable é verdadeiro e a camada de retentativa pode repetir

Dado um GrpcError do @dxjs/edge com código 14
Quando se normaliza
Então 🔴 hoje chega como unknown e não retentável (F89)

Dado um TypeError de programação dentro do adaptador
Quando se normaliza
Então 🔴 hoje é apresentado como falha de rede, segura de repetir (F90)

Dado dois componentes com staleTime diferente na mesma chave
Quando o segundo monta
Então 🔴 hoje a política do primeiro é substituída (F97)

Dado clear() no logout
Quando se invalida a seguir
Então 🔴 hoje a UI anterior continua a mostrar dados do utilizador anterior (F98)

Dado um pedido SOAP com uma estrutura aninhada
Quando se serializa
Então 🔴 hoje sai [object Object], sem erro (F63)

Dado um pattern de um openapi.json de terceiros
Quando se valida um campo
Então 🔴 hoje três formas conhecidas congelam o separador (F67)

Dado um RPC com client streaming
Quando se produz o descritor
Então 🔴 hoje nada diz ao adaptador que é preciso enquadrar (F114)
```

## Regras envolvidas

R39–R54 (`transport`) · R159–R169 (`openapi`) · R230–R237 (`proto`) · R148–R158 (`soap`) ·
R196–R207 (`seiva`) · R104–R119 (`edge`) · R208–R220 (`query`) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md)

## Notas

É o fluxo com **mais 🔴 de todos**: sete. A tese está provada; são as bordas dos perfis que
estão por fechar. Dois deles (F89 e F114) são a mesma fronteira — a lacuna **D-L3** do
`domain.md`: o `@dxjs/edge` classifica por código numérico e o `@dxjs/seiva` por string.
