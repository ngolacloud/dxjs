// SR-04: a streaming render keeps the context it was started under, through every
// `await`, and two renders interleaved on the same event loop never see each other's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { html, list } from "@dxjs/dom";
import { createContext, inject, provide } from "@dxjs/core";
import {
  renderToStringAsync, renderToChunks, renderToStream, renderToChunksOOO, renderToStreamOOO, suspense, errorBoundary,
} from "../src/index.ts";

const Tenant = createContext("none");
const later = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** A page whose pieces read the tenant at every point a streaming render
 *  evaluates user code: a child thunk, an attribute thunk, a Suspense load, the
 *  content it resolves to (after the render's own await), and — read eagerly,
 *  as a component reads inject() at its top — a list row and an error fallback. */
const page = (delay: number) => html`<main data-t=${() => inject(Tenant)}>
  <h1>${() => inject(Tenant)}</h1>
  ${suspense("…", async () => {
    // Read before the first await (the core contract for async code): the
    // renderer runs load() under the render's context, but no library can
    // restore it after the user's own await without AsyncLocalStorage.
    const seen = inject(Tenant); // e.g. picking the tenant's API client
    await later(delay);
    return html`<p>${seen}/${() => inject(Tenant)}</p>`;
  })}
  <ul>${list(() => [1], (n) => n, () => html`<li>${inject(Tenant)}</li>`)}</ul>
  ${errorBoundary(() => { throw new Error("x"); }, () => html`<i>${inject(Tenant)}</i>`)}
</main>`;

const render = (tenant: string, delay: number, how: (v: ReturnType<typeof html>) => Promise<string>) =>
  provide(Tenant, tenant, () => how(page(delay)));

const drain = async (gen: AsyncGenerator<string>): Promise<string> => {
  let s = "";
  for await (const c of gen) s += c;
  return s;
};
const read = async (stream: ReadableStream<Uint8Array>): Promise<string> => new Response(stream).text();

const ways: Array<[string, (v: ReturnType<typeof html>) => Promise<string>]> = [
  ["renderToStringAsync", (v) => renderToStringAsync(v)],
  ["renderToChunks", (v) => drain(renderToChunks(v))],
  ["renderToStream", (v) => read(renderToStream(v))],
  ["renderToChunksOOO", (v) => drain(renderToChunksOOO(v))],
  ["renderToStreamOOO", (v) => read(renderToStreamOOO(v))],
];

for (const [name, how] of ways) {
  test(`${name}: two interleaved renders each keep their own tenant, through every await`, async () => {
    // B starts second but finishes first: their awaits interleave.
    const [a, b] = await Promise.all([render("A", 15, how), render("B", 3, how)]);
    for (const [out, t] of [[a, "A"], [b, "B"]] as const) {
      assert.match(out, new RegExp(`data-t="${t}"`), `${name}: attribute thunk`);
      assert.match(out, new RegExp(`<h1>${t}</h1>`), `${name}: child thunk`);
      assert.match(out, new RegExp(`<p>${t}/${t}</p>`), `${name}: Suspense load after await, and its content`);
      assert.match(out, new RegExp(`<i>${t}</i>`), `${name}: error fallback`);
      assert.match(out, new RegExp(`<li>${t}</li>`), `${name}: list row`);
      assert.doesNotMatch(out, /none/, `${name}: nothing fell back to the default`);
    }
  });
}

test("the render leaves no context behind for code that runs after it", async () => {
  await render("A", 1, (v) => renderToStringAsync(v));
  assert.equal(inject(Tenant), "none");
});
