# ADR 0007 — Distribuição por GitHub Release com tarballs, não por npm

> **Status:** ACEITE · **retroactivo** (a decisão está no commit `91a137c`, 2026-11-26)
> **Decide:** como é que um consumidor instala os `@dxjs/*`.
> **Prova directa:** `chore(release): v1.2.0 — GitHub Release com tarballs em vez de npm`

## 1. Contexto

A v1.0.0 saiu a 2026-11-24 (`09d5d17`). Dois dias depois, a v1.2.0 mudou o canal de
distribuição. É a única decisão deste conjunto cujo **título do commit a declara por
extenso** — as outras tiveram de ser reconstruídas.

## 2. Decisão

Publicar cada versão como **GitHub Release com tarballs** dos pacotes, e documentar a
instalação a partir daí. Duas consequências visíveis na documentação:

- `ecb4e21` — «instalar os `@dxjs/*` pela GitHub Release em todo o site, **sem esm.sh**».
- `b69ba8e` — «arranque sem build com **import map** e instalação pela release».

Seis versões seguiram este canal: v1.0.0 … v1.5.0, todas etiquetadas.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada (inferido) |
|---|---|
| **Publicar no npm** | Nome de *scope* por reservar, publicação irreversível por versão, e 24 pacotes a publicar em lote a cada release. |
| **CDN de módulos (esm.sh, skypack)** | Foi **usada e removida** (`ecb4e21`): põe um terceiro entre a aplicação e o código, o que contradiz a CSP estrita e o arranque sem build. |
| **Só `git clone` + build** | Obrigaria todo o consumidor a ter *toolchain*. O import map existe para não obrigar. |

## 4. Consequências

**Positivas** 🟢
- Arranque sem *bundler*: `<script type="importmap">` apontando aos ficheiros da release.
- Nenhum terceiro no caminho do código — coerente com a CSP estrita.
- O consumidor fixa a versão pela etiqueta.

**Negativas** 🟢
- Sem `npm install @dxjs/ui`: a descoberta pelo registo público não acontece, e as ferramentas que leem o registo (auditoria de dependências, *dependabot*) não vêem estes pacotes.
- Resolver transitivamente é com o consumidor: o import map tem de listar os 24 nomes que usar.
- A documentação passou a ter de ensinar o import map — e teve de ser corrigida duas vezes (`fdc5fdd`, `240d934`).

## 5. Prova

`git tag` (v1.0.0 … v1.5.0) · commits `91a137c`, `ecb4e21`, `b69ba8e` · `docs/transport.html`.

## 6. Confiança

🟢 CONFIRMADO quanto à decisão e ao canal. 🟡 INFERIDO quanto às alternativas.
