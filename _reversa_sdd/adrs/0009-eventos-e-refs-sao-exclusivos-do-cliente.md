# ADR 0009 — Eventos e *refs* são exclusivos do cliente; o SSR nunca os invoca

> **Status:** ACEITE · **retroactivo** (a decisão é a correcção `99e7d76`, 2026-11-25)
> **Decide:** o que o renderizador do servidor faz com um `@event` e um `ref`.
> **Código:** `packages/server/src/render.ts` (`appendAttr`)

## 1. Contexto

O `appendAttr` **desembrulhava todo o valor de atributo antes de olhar para o nome**.
Um `@event` e um `ref` são funções — mas não são *thunks* reactivos. O desembrulho
chamava-os. Resultado: um `renderToString` de `<button @click=${buy}>` **corria
`buy()` no servidor**. Um *handler* que lesse o seu evento lançava; um que gravasse
alguma coisa, gravava.

## 2. Decisão

`@event` e `ref` são **descartados antes de se tocar no valor**, nos três
renderizadores: string, hidratável e streaming.

A regra geral que daqui sai (P6 do `domain.md`): **o servidor não corre o cliente**.
A ordem das operações importa — primeiro decidir pelo *nome* do atributo, só depois
olhar para o valor.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Distinguir *thunk* de *handler* pela aridade** | Um *handler* sem parâmetros é indistinguível de um *thunk*. A aridade não separa. |
| **Envolver a chamada num `try/catch`** | Esconde o sintoma e mantém o efeito colateral: um *handler* que escreve continua a escrever. |
| **Marcar os *handlers* com um símbolo** | Mudava a API pública por causa de um defeito interno de ordenação. |

## 4. Consequências

**Positivas** 🟢
- O SSR deixa de ter efeitos colaterais do cliente, em qualquer caminho.
- A mesma marcação serve string, hidratação e streaming.

**Negativas** 🟢
- Um `ref` **não** corre no servidor: código que dependa dele para medir ou preparar nada tem de correr depois da hidratação. É semântica, não omissão.

## 5. Prova

Teste de regressão do commit, a cobrir os três renderizadores. 🟢

## 6. Confiança

🟢 CONFIRMADO.
