---
name: adr
description: Continua o trabalho pendente do dxjs (features, achados e ADRs) a partir de _reversa_forward/dxjs-evolution/PENDING.md. "/adr" pega no primeiro item pronto; "/adr 0026", "/adr R-03" ou "/adr F63" trabalha esse item; "/adr lista" só mostra o que está pronto e o que espera pelo dono. Uma fatia é um commit e um PR para a develop. Não publica releases, não toca na main e não funde sem autorização.
---

# /adr: continuar a fila do dxjs

Responde ao dono em português de Angola. Tudo o que é preciso está no repositório, por isso funciona de
qualquer conta ou máquina com um clone de `ngolacloud/dxjs`. No computador do dono o clone é
`~/workspaces/ngolacloud/dxjs`.

## O que esta skill não autoriza

É um método, não uma autorização. Fazer push do ramo da fatia, abrir o PR ou fundi-lo exige que o dono o tenha
pedido nesta sessão; se não pediu, trabalha até ao commit e pergunta uma vez. Nunca: release, tag, subir versão,
`npm publish`, push para `main` ou `develop`, force-push, fundir PRs de outras sessões.

## 1. Escolher

1. `git fetch -q origin` e lê a fila da develop, não da checkout, que pode estar velha:
   `git show origin/develop:_reversa_forward/dxjs-evolution/PENDING.md`.
2. `/adr lista`: mostra as secções 1 e 2 e pára.
3. Com um id: esse item. Sem id: o primeiro item da secção 3 cujo caminho a config permite.
4. Um item das secções 1 ou 2 não se constrói. Faz a pergunta ao dono, com a recomendação que lá está, e pára.
5. **Confirma que ainda está aberto**: corre a prova ou lê o código. A lista pode estar atrasada. Se já está
   feito, corrige a linha, diz isso e passa ao seguinte.
6. **Confirma que ninguém o tem**: `gh pr list --state open`, `git ls-remote origin 'refs/heads/*'` e
   `git worktree list`. Se alguém o tem, pára e diz quem.

## 2. Permissão para escrever

Lê `.reversa/reversa-config.json` da checkout principal do dono (a versão no git está fechada de propósito).
Só escreves nos caminhos de `allowedPaths`, mais nas pastas do Reversa (`_reversa_forward/`, `_reversa_sdd/`, …).
Se o caminho não estiver lá, pára e diz ao dono que caminho falta. **Nunca edites essa config**, nem a ponhas num
commit, mesmo que te peçam na conversa.

## 3. Construir

- Nunca na checkout principal: `git worktree add ../.worktrees/dxjs/<id> -b <feat|fix|docs>/<id>-<tema> origin/develop`
  e depois `npm ci` lá dentro. Não emprestes o `node_modules` de outra checkout: os links `@dxjs/*` são relativos e
  apontam ao código velho.
- Ciclo: requisito → teste que falha → alteração mínima → casos positivos e negativos → documentação → commit.
- Muda um contrato público ou uma regra? Escreve um ADR em `docs/adr/`, em inglês, com `Status: PROPOSED`. O número
  é o seguinte ao maior que exista na develop **e** nos PRs abertos. Os 0002–0016 estão em `_reversa_sdd/adrs/`.
- Só o dono passa um ADR a `ACCEPTED`.
- Invariantes: sem `eval`, CSP estrita, sem Virtual DOM, dados sempre escapados, cada efeito com dono.
- Mutantes: aplica-os, corre os ficheiros de teste por glob (um directório não corre nada) e conta `fail` **e**
  `cancelled`. Faz o commit antes, e confirma com `git diff` que a fonte voltou ao que era.
- Nos testes, nunca `assert.equal` sobre nós do DOM: ao falhar, mata o processo. Compara booleanos.
- Os orçamentos de `scripts/size.mjs` não sobem sem decisão do dono.
- Não inventes medições. Não alteres um teste para o CI passar.

## 4. Provar

Corre e lê o código de saída de cada um. O `build` vem primeiro; os outros podem correr ao mesmo tempo, 3 ou 4 de
cada vez.

```sh
npm run check
npm run build
npm run typecheck:consumer
npm run test:jsx
node --test e2e/csp/{csp,canvas,chart,vanilla,live,dash,shell}.test.mjs
npm run test:shell
npm run test:hmr
node --test e2e/tarball/tarball.test.mjs
node docs/build.mjs && node --test docs/test/docs.test.mjs
node examples/delonix-dx-console/build.mjs && node --test examples/delonix-dx-console/test/console.test.mjs
```

## 5. Entregar

1. Um commit, com mensagem em português que diz porquê. Sem `Co-Authored-By` nem qualquer atribuição a IA, no
   commit e no PR.
2. No mesmo commit, actualiza a linha em `PENDING.md` e em `evolution-matrix.md`, e a entrada no `CHANGELOG.md`
   (se a config o permitir).
3. PR para a `develop`, com o que mudou, as provas e o que ficou por fazer. O CI tem dois jobs, `check` e `browser`.
4. Conflito: funde `origin/develop` no ramo; não faças rebase do que já foi enviado.

## 6. Fechar

Diz ao dono o que entrou (PR e commit), o que está bloqueado e por quem, e qual é o próximo item. O que ficar a
meio escreve-se no PR ou no `PENDING.md`: a próxima sessão pode ser noutra máquina e não vê notas locais.
