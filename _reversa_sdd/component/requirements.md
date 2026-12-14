# `component` — `@dxjs/component`

> **Unit:** módulo `component` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

A camada de componentes e o router. Um componente é uma função `(props) => TemplateResult`
corrida **uma só vez** dentro de um dono reactivo — a reactividade vive nos signals, não
em re-correr a função. O router é a peça mais complexa do pacote: achata a árvore de
rotas, compila padrões, corre *loaders* e guardas, e preserva *layouts* partilhados. 🟢

`packages/component` · 3 ficheiros, 497 linhas (`router.ts` 347, `element.ts` 77,
`index.ts` 73) · 6 ficheiros de teste · depende de `core` e `dom` · usado por `ui` e `charts`. 🟢

## Responsabilidades

- Montar um componente num dono reactivo e devolver um `dispose` idempotente. 🟢
- Recolher e correr os `onMount`, tratando o retorno como *cleanup*. 🟢
- Encaminhar por History API: achatar rotas, compilar padrões, casar o caminho. 🟢
- Preservar *layouts* partilhados por identidade de remontagem por nível. 🟢
- Correr *loaders* (síncronos ou assíncronos) e guardas (de raiz para folha). 🟢
- Carregar níveis preguiçosamente, com testemunho de geração contra corridas. 🟢
- Registar elementos personalizados, no *light DOM* por omissão. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R31 | **As guardas são só de experiência de utilizador:** decidem o que *mostrar*. **A autorização é sempre do backend** — está escrito no cabeçalho do ficheiro (`router.ts:15-16`) | 🟢 |
| R32 | **Um escape malformado não derruba o router:** `safeDecode` devolve o segmento por decodificar quando `decodeURIComponent` lança `URIError` (achado L3) | 🟢 |
| R33 | **A primeira guarda a bloquear ou redirigir ganha**, por ordem de raiz para folha | 🟢 |
| R34 | **O `loader` pode ser síncrono ou assíncrono:** com `.then`, o valor entra em `ctx.data()` ao resolver; uma **rejeição põe `undefined`** e nunca rebenta a navegação | 🟢 |
| R35 | **O `Outlet` só funciona dentro de um componente roteado:** sem `RouterContext`, não monta nada | 🟢 |
| R36 | **`defineElement` é idempotente:** redefinir a mesma etiqueta, ou uma já registada por outro código, não faz nada | 🟢 |
| R37 | **Os signals do elemento nascem no construtor**, porque o `attributeChangedCallback` pode disparar durante o *upgrade*, antes do `connectedCallback` | 🟢 |
| R38 | **Luz por omissão, sombra a pedido:** monta no *light DOM* para que o `ui.css` da aplicação se aplique, e continue seguro sob CSP estrita | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `mount(comp, host, props)` corre o componente **uma vez** dentro de `createRoot` | Must | A função do componente é chamada exactamente uma vez, por muitas mudanças de signal que haja |
| RF-02 | O `dispose` devolvido é **idempotente** | Must | Chamar duas vezes não lança nem descarta duas vezes |
| RF-03 | `onMount` recolhido durante a construção e corrido depois do `render` | Must | A ordem é: construir → render → onMount |
| RF-04 | `onMount` **fora** de um `mount` corre já, com o *cleanup* no âmbito corrente | Should | Não lança; o *cleanup* é registado onde estiver |
| RF-05 | Achatar a árvore de rotas em profundidade, **uma entrada por folha** | Must | Cada folha carrega o padrão completo e a cadeia de ascendentes |
| RF-06 | Compilar o padrão escapando metacaracteres nos segmentos literais | Must | `:param` → `([^/]+)`; `*` → `(.*)` com nome `rest`; um ponto literal não vira «qualquer caracter» |
| RF-07 | Identidade de remontagem por nível: `path + "|" + params desse nível` | Must | Navegar entre irmãos remonta **só** a folha; os signals do layout sobrevivem |
| RF-08 | Guardas corridas de raiz para folha; a primeira a decidir ganha | Must | `false` → bloqueia; *string* → redirecciona; `true`/ausente → continua |
| RF-09 | Bloqueio com `fallback` navega para lá, **excepto** se o próprio `fallback` falhar | Must | A condição `pathname !== options.fallback` evita o ciclo de redireccionamento |
| RF-10 | Bloqueio **sem** `fallback` deixa ecrã vazio | Must | `matchesSig.set([])`, sem aviso — é comportamento declarado (F14) |
| RF-11 | Parâmetros decodificados por `safeDecode` | Must | `%E0%A4` não derruba o router (R32) |
| RF-12 | Carregamento preguiçoso com testemunho de geração | Must | Uma navegação lenta **não** monta por cima de uma mais recente |
| RF-13 | `Outlet` lê a profundidade do `RouterContext` | Should | Fora de rota, não monta nada |
| RF-14 | `defineElement` idempotente, signals no construtor, luz por omissão | Should | Redefinir não faz nada; atributo durante o *upgrade* não lança |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Guardas **não** são autorização: a decisão é do backend (lição SEC-007) | `router.ts:15-16` | 🟢 |
| Disponibilidade | Caminho malformado não derruba o router | `router.ts:31-39` | 🟢 |
| Disponibilidade | Rejeição de *loader* não rebenta a navegação (`ctx.data()` fica `undefined`) | `router.ts:186-194` | 🟢 |
| Disponibilidade | Testemunho de geração contra corridas de navegação | `router.ts:263-275` | 🟢 |
| Performance | Tecto de **2560 B** gzip | `scripts/size.mjs:18` | 🟢 |
| Performance | Componente corre uma vez; não há re-render por mudança de estado | `index.ts:1-14` | 🟢 |
| Segurança | Elemento personalizado monta no *light DOM*, compatível com CSP estrita | `element.ts:5-8, 60-62` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um componente montado com mount()
Quando um signal que ele lê muda dez vezes
Então a função do componente foi chamada exactamente uma vez

Dado um dispose devolvido por mount()
Quando é chamado duas vezes
Então não lança e o descarte acontece uma só vez

Dado uma rota /equipas/:id com layout partilhado
Quando se navega de /equipas/1 para /equipas/2
Então só a folha é remontada e os signals do layout sobrevivem

Dado uma guarda de raiz que devolve false e um fallback configurado
Quando se navega para a rota protegida
Então o router navega para o fallback

Dado que é o PRÓPRIO fallback a falhar na guarda
Quando o resolve corre
Então não há novo redireccionamento (sem ciclo) e o ecrã fica vazio

Dado um caminho com escape malformado (%E0%A4)
Quando o router resolve
Então o segmento é entregue por decodificar e o router não lança

Dado um loader que rejeita
Quando a navegação resolve
Então ctx.data() fica undefined e a navegação acontece

Dado duas navegações em sequência rápida, a primeira mais lenta
Quando ambas resolvem
Então só a segunda monta (token === gen)

Dado defineElement chamado duas vezes para a mesma etiqueta
Quando a segunda chamada corre
Então nada acontece
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| `mount` e posse (RF-01, RF-02) | **Must** | É a base de `ui` e `charts` |
| Achatamento, compilação e casamento (RF-05, RF-06) | **Must** | Sem isto não há router |
| Identidade por nível (RF-07) | **Must** | É o que preserva *layouts*; sem isto, cada navegação remonta tudo |
| Guardas e `fallback` (RF-08…RF-10) | **Must** | Caminho crítico de qualquer consola |
| Testemunho de geração (RF-12) | **Must** | Sem ele, a navegação lenta ganha à recente |
| `safeDecode` (RF-11) | **Must** | Entrada vinda do utilizador, sempre |
| `Outlet` (RF-13) | Should | Alternativa: compor à mão |
| Elementos personalizados (RF-14) | Should | Funcionalidade de fronteira, não caminho crítico |
| Guardas como autorização | **Won't** | Proibido por escrito (R31) |
| Shadow DOM por omissão | **Won't** | Recusado: quebraria o `ui.css` da aplicação (R38) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `packages/component/src/index.ts` | `component`, `mount`, `onMount` | 🟢 |
| `packages/component/src/router.ts` | `createRouter`, `resolve`, `buildLevels`, `mountLevel`, `Outlet`, `safeDecode`, `navigate` | 🟢 |
| `packages/component/src/element.ts` | `defineElement` | 🟢 |
| `packages/component/test/*` | 6 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 4 (R31–R38, F12–F14, A16–A19) · `flowcharts/component-resolve.md` ·
`flowcharts/component-mountLevel.md` · [ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) ·
`permissions.md` (porque R31 é central) · `component/legacy-mapping.md`
