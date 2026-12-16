// Positive type fixture: every line must type-check (npm run gate:router-types).
import { component, href, type PathParams, type RouteContext } from "@dxjs/component";
import { html } from "@dxjs/dom";

export const a: string = href("/users/:id", { id: "1" });
export const b: string = href("/orgs/:org/projects/:id", { org: "o", id: "7" });
export const c: string = href("/home");
export const d: string = href("/files/*", { rest: "a/b" });

// The params type of a pattern, for a component that declares what it reads.
type P = PathParams<"/orgs/:org/projects/:id">;
export const p: P = { org: "o", id: "1" };
export const Project = component<RouteContext<P>>((c) => html`<h1>${c.params.org}/${c.params.id}</h1>`);

// A pattern only known at run time: any string params are accepted.
const dynamic: string = "/x/:y";
export const e: string = href(dynamic, { y: "1" });
