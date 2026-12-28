# ADR 0036 — Release: a tarball names its siblings by URL

> **Status:** PROPOSED (the owner chose this option on 2026-12-28; the ADR waits for the
> owner's acceptance)
> **Date:** 2026-12-28
> **Upstream context:** issue #84. Amends how `release.yml` packs.

---

## 1. Context

The packages are tarballs on a GitHub Release, not on npm: the `@dxjs` scope there belongs
to an unrelated project. Each tarball named its siblings by exact version, so a person who
installed one alone sent npm to the public registry for the others. Today that fails. If
the other project published the same number, it would install their code with no error.

## 2. Decision

1. **`scripts/pack.mjs` packs a release.** It runs `npm pack`, and then writes in each
   tarball the URL of each sibling's tarball in the same release.
2. **The repository does not change.** The workspace keeps exact versions, and no import
   changes. The script works on copies.
3. **It stops on a doubt:** a sibling at another version, a sibling that is not in the
   release, or a tarball whose list of files is not that of `npm pack`.
4. **The test of the tarballs uses the same script**, with a local address in the place of
   GitHub.

## 3. What npm does with it

`allow-remote` is npm's setting for packages that come from a URL. Measured with npm 11.21:

| `allow-remote` | One package alone | Every sibling listed |
| --- | --- | --- |
| `all` (default up to npm 11) | installs, one copy of each | installs |
| `root` | refused (`EALLOWREMOTE`) | installs |
| `none` (default since npm 12) | refused | refused |

So with npm 12 this decision is not enough: the project has to set `allow-remote`. That was
already so for the tarballs of 1.5.0. npm 12 itself was not run; its default is from the
source of npm. In no case does npm ask the registry for a sibling.

## 4. Alternatives

- **A scope of our own on npm.** The complete answer: `npm install` works with no setting.
  It changes every import, so it is a 2.0, and the scope has to be registered. npm 12 makes
  the case for it stronger.
- **Bundle the siblings in each tarball.** Two packages would bring two copies of
  `@dxjs/core`, whose signals do not know each other.
- **Only the text in the README.** Leaves the risk with the person who does not read it.

## 5. Consequences

- A release is tied to its address: if the repository moves and GitHub does not redirect,
  the published tarballs cannot find their siblings.
- Two releases in one project bring two copies of `@dxjs/core`, as before.
- `release.yml` calls the script instead of `npm pack --workspaces`, and a test keeps it so.
