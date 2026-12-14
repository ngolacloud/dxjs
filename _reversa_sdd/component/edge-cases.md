# `component` — Casos Extremos

> **Unit:** módulo `component` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

| # | Caso extremo | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | **Rota bloqueada por guarda, com `loader`** | O `loader` **já correu**: o pedido parte mesmo com a guarda a dizer não (F12) — 🔴 por decidir | 🟢 |
| EC-02 | **Bloqueio sem `fallback` configurado** | `matchesSig.set([])` ⇒ **ecrã vazio**, sem aviso nem rota de erro (F14) | 🟢 |
| EC-03 | **É o próprio `fallback` a ser bloqueado** | Sem novo redireccionamento: a condição `pathname !== options.fallback` quebra o ciclo | 🟢 |
| EC-04 | **Caminho com escape malformado** (`%E0%A4`) | `safeDecode` devolve o segmento por decodificar; o router não lança (R32) | 🟢 |
| EC-05 | **`loader` que rejeita** | `ctx.data()` fica `undefined`; a navegação acontece à mesma (R34) | 🟢 |
| EC-06 | **Duas navegações em sequência, a primeira mais lenta** | Só a segunda monta: `token === gen` falha para a primeira (A19) | 🟢 |
| EC-07 | **Guarda que devolve *string*** | Redirecciona e **termina** a resolução ali; as guardas seguintes não correm (R33) | 🟢 |
| EC-08 | **Rota com ponto literal** (`/v1.0/estado`) | Casa só o ponto, porque os metacaracteres são escapados na compilação (A16) | 🟢 |
| EC-09 | **Rota `*`** | Captura o resto com o nome `rest` | 🟢 |
| EC-10 | **Navegar entre irmãos sob o mesmo layout** | Só a folha é remontada; os signals do layout sobrevivem (A17) | 🟢 |
| EC-11 | **`Outlet` usado fora de um componente roteado** | Não monta nada, em silêncio (R35) | 🟢 |
| EC-12 | **`onMount` chamado fora de `mount`** | Corre **já**, e o seu *cleanup* vai para o âmbito corrente (`index.ts:28-34`) | 🟢 |
| EC-13 | **`dispose` chamado duas vezes** | Idempotente | 🟢 |
| EC-14 | **Atributo que muda durante o *upgrade* do elemento personalizado** | Não lança: os signals nascem no **construtor**, antes do `connectedCallback` (R37) | 🟢 |
| EC-15 | **`defineElement` para uma etiqueta já registada por outro código** | Não faz nada (R36) | 🟢 |
| EC-16 | **Componente que lê um signal durante a construção** | Subscreve o dono da montagem — o componente **não** volta a correr; o binding é que actualiza | 🟡 |

## O que isto implica para quem reimplementa

1. **EC-01 é a decisão em aberto deste módulo.** Qualquer reimplementação tem de escolher uma ordem, e a escolha é visível no registo do backend.
2. **EC-02 obriga a tratar o `fallback` como obrigatório** em qualquer aplicação com guardas.
3. **EC-06 é a razão de existir do testemunho de geração** — uma implementação que cancele promessas em vez de contar gerações tem de provar o mesmo resultado.
4. **EC-08 é a prova de que o escape de metacaracteres não é cosmético.**
