// Negative type fixture: each marked line MUST be rejected by tsc. If one
// stopped being an error, tsc reports an unused @ts-expect-error and
// `npm run gate:router-types` fails.
import { component, href, type PathParams, type RouteContext } from "@dxjs/component";
import { html } from "@dxjs/dom";

// @ts-expect-error — the pattern needs `id`.
href("/users/:id");
// @ts-expect-error — `id` is missing.
href("/users/:id", {});
// @ts-expect-error — `uid` is not a param of this pattern (typo for `id`).
href("/users/:id", { uid: "1" });
// @ts-expect-error — `org` is missing.
href("/orgs/:org/projects/:id", { id: "1" });
// @ts-expect-error — a param is a string.
href("/users/:id", { id: 1 });
// @ts-expect-error — a pattern without params takes none.
href("/home", { id: "1" });
// @ts-expect-error — `*` is read as `rest`.
href("/files/*", { path: "a" });

type P = PathParams<"/orgs/:org/projects/:id">;
// @ts-expect-error — `name` is not a param of P.
export const Bad = component<RouteContext<P>>((c) => html`<h1>${c.params.name}</h1>`);
