# `soap` — Tarefas de Implementação

> **Unit:** módulo `soap` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/transport` (porta, `transportError`, `method`)
- [ ] `fetch` no runtime
- [ ] Ler o teste de auditoria da **M5** antes de mexer na guarda
- [ ] 🔴 **Decidir F63 antes de usar o pacote com pedidos não planos**

## Tarefas

- [ ] **T-01** — `escapeXml` sobre `& < > " '`
  - Origem: `soap.ts:50-58`
  - Pronto: `&` tratado **primeiro** (R156)
  - Confiança: 🟢

- [ ] **T-02** — `isXmlName` e a guarda
  - Origem: `soap.ts:60-76`
  - Pronto: `/^[A-Za-z_][\w.:-]*$/`; lança **antes** de qualquer envelope sair (R148, R149)
  - Confiança: 🟢

- [ ] **T-03** — `renderParams`
  - Origem: `soap.ts:82-91`
  - Pronto: `undefined` saltado, `null` ⇒ `"null"` (R150); a chave passa pela guarda
  - Confiança: 🔴 — **corrige F63:** restringir o tipo a valores planos **ou** aceitar um codec de pedido

- [ ] **T-04** — `buildEnvelope`
  - Origem: `soap.ts:93-110`
  - Pronto: `Envelope`/`Body`/operação, com o namespace da versão
  - Confiança: 🟢

- [ ] **T-05** — Envio: método, cabeçalhos e `content-type`
  - Origem: `soap.ts:170-190`
  - Pronto: `text/xml; charset=utf-8` (1.1) vs `application/soap+xml` (1.2); `SOAPAction` só na 1.1; `ctx.meta` **antes** (R151, R152)
  - Confiança: 🟡 — **F64:** escrever `;action="…"` no `content-type` da 1.2

- [ ] **T-06** — `hasFault` e classificação do erro
  - Origem: `soap.ts:118-121`, `:194-197`
  - Pronto: `!res.ok` **ou** Fault; mensagem por versão (R153)
  - Confiança: 🟡 — **F65:** procurar o Fault **dentro do `Body`**, no elemento de topo

- [ ] **T-07** — `flatXmlCodec.decode` e `unescapeXml`
  - Origem: `soap.ts:133-163`
  - Pronto: primeiro elemento do `Body`, só filhos folha; `&amp;` desescapado **em último** (R155, R156)
  - Confiança: 🟡 — **F66:** distinguir «não compreendi» de «vazio»

- [ ] **T-08** — `codec` substituível na configuração
  - Origem: `soap.ts:3-9`, `:170-176`
  - Pronto: o codec do utilizador substitui o plano por completo
  - Confiança: 🟢

- [ ] **T-09** — `serverStream` ⇒ `unimplemented`
  - Origem: `soap.ts:200-202`
  - Pronto: R154
  - Confiança: 🟢

- [ ] **T-10** — `wsdlOperations`
  - Origem: `wsdl.ts:16-85`
  - Pronto: nome do serviço por `portType` → `service` → `"soap"`; `soapAction` procurada **dentro** do bloco da operação; dedupe por `Set`; nome inválido saltado (R157, R158); **sem `action: ""` inventado**
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — `escapeXml` sobre os 5 caracteres, e `&amp;lt;` na ida e volta (R156)
- [ ] **TT-02** — `isXmlName` recusa `x><script`, `a xmlns=…`, `a/` e `""` (RF-02)
- [ ] **TT-03** — Nome de operação inválido ⇒ lança **e nenhum pedido é feito** (R149)
- [ ] **TT-04** — Chave de parâmetro inválida ⇒ o mesmo (R149)
- [ ] **TT-05** — `undefined` omitido, `null` ⇒ `"null"` (R150)
- [ ] **TT-06** — 🔴 Parâmetro objecto/array/data ⇒ **erro explícito**, não `[object Object]` (F63)
- [ ] **TT-07** — 1.1 ⇒ `text/xml; charset=utf-8` + `SOAPAction` (R151)
- [ ] **TT-08** — 1.2 ⇒ `application/soap+xml`, sem `SOAPAction` (R151)
- [ ] **TT-09** — 🟡 1.2 com `wire.action` ⇒ `;action="…"` no `content-type` (F64)
- [ ] **TT-10** — `ctx.meta` com `SOAPAction` em 1.1 ⇒ o do descritor prevalece (R152)
- [ ] **TT-11** — Fault 1.1 ⇒ `faultstring`; Fault 1.2 ⇒ `Reason/Text`; `!res.ok` sem Fault ⇒ `HTTP n` (R153)
- [ ] **TT-12** — 🟡 Resposta de negócio com um campo `<Fault>` ⇒ **não** é tratada como falha (F65)
- [ ] **TT-13** — Invólucro plano ⇒ objecto plano com entidades desescapadas (RF-08)
- [ ] **TT-14** — Filho com elemento dentro ⇒ saltado (só folhas)
- [ ] **TT-15** — 🟡 XML que nenhuma expressão casa ⇒ distinguível de resposta vazia (F66)
- [ ] **TT-16** — `codec` próprio ⇒ é ele que descodifica
- [ ] **TT-17** — `serverStream` ⇒ `unimplemented` (R154)
- [ ] **TT-18** — WSDL sem `portType` ⇒ cai no nome do `service`, depois em `"soap"` (R157)
- [ ] **TT-19** — WSDL com operação de nome inválido ⇒ saltada (R158)
- [ ] **TT-20** — Operação sem `soapAction` no *binding* ⇒ `wire.soap` **sem** `action` (A67)

## Ordem Sugerida

1. **T-01 → T-02** com **TT-01…TT-04**: a defesa da M5 antes de tudo.
2. **T-03** com **TT-06 primeiro** — é o defeito 🔴.
3. **T-04 → T-05 → T-06** com **TT-07…TT-12**: envelope, envio e erros.
4. **T-07 → T-08** com **TT-13…TT-16**: descodificação.
5. **T-09, T-10** com **TT-17…TT-20**.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F63 — pedido aninhado vira `[object Object]`, sem erro.** A assimetria é o ponto: a resposta tem codec substituível, o pedido não | Restringir o tipo do `Req` a valores planos, ou abrir um codec de pedido? |
| 🟡 2 | **F64 — na 1.2 o `wire.action` perde-se.** Servidores que encaminham por acção recusam | Escrever `;action="…"` no `content-type`? |
| 🟡 3 | **F65 — `hasFault` varre o documento todo**; **F66** — `{}` indistinguível de falha de descodificação | Restringir ao `Body`; lançar quando o XML não é compreendido? |
