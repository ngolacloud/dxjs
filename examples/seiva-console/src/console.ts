// SeivaConsole — the Delonix Seiva "Console Admin" reproduced with dxjs, dressed
// in the @dxjs/ui design system (dashboard shell + stat tiles + data table).
//
// Parity with the script of seiva/crates/seiva/src/console_admin/mod.rs:
//   - a bearer-token input whose `change` reloads the console (so entering a
//     token reveals the resources the caller is authorized to see);
//   - it fetches /admin/registry.json and /admin/openapi.json (both with the token),
//     then renders the page of the chosen resource (resource.ts): the admin table
//     when it has a `list` op and can.view, or else its operation forms;
//   - EVERY value is written through dxjs safe sinks (textContent / setAttribute),
//     never innerHTML of data, so an attacker-controlled field cannot inject an
//     element — the strict admin CSP needs no unsafe-inline. @dxjs/ui only toggles
//     CSS classes (the look lives in a same-origin stylesheet), so it keeps that
//     guarantee: no inline <style>, no eval.
//
// The `can.*` flags only hide affordances the caller lacks. They are NOT a
// security boundary: the Seiva backend enforces every operation server-side via
// the module's #[seiva::controller]. We mirror that stance exactly.

import { batch, computed, signal } from "@dxjs/core";
import { html, type TemplateResult } from "@dxjs/dom";
import { component, onMount } from "@dxjs/component";
import type { Transport } from "@dxjs/transport";
import { appShell, statGrid } from "@dxjs/ui";
import type { OpenApiSpec } from "./contract.ts";
import { loadRegistry, loadSpec, type AdminResource } from "./api.ts";
import { resourcePage, type Env } from "./resource.ts";

/** A stable id for a resource (its nav key / active selector). */
const resKey = (r: AdminResource): string => `${r.namespace}/${r.resource}`;

/** The Seiva admin console as a dxjs component, built on @dxjs/ui. */
export const SeivaConsole = component<{ transport: Transport; confirm?: Env["confirm"] }>((props) => {
  const token = signal("");
  const intro = signal("Loading the service contract…");
  const spec = signal<OpenApiSpec>({ paths: {} });
  const resources = signal<AdminResource[]>([]);
  const activeKey = signal("");

  // The selected resource, defaulting to the first one the caller may administer.
  const active = computed<AdminResource | null>(() => {
    const rs = resources();
    return rs.find((r) => resKey(r) === activeKey()) ?? rs[0] ?? null;
  });

  const env: Env = {
    transport: props.transport,
    token: () => token(),
    confirm: props.confirm ?? ((question) => globalThis.confirm(question)),
  };

  const load = (): void => {
    Promise.all([loadRegistry(props.transport, token()), loadSpec(props.transport, token())])
      .then(([reg, sp]) => {
        const rs = (reg && reg.resources) || [];
        // Together: apart, each would build the page and list its records again.
        batch(() => {
          spec.set(sp);
          resources.set(rs);
        });
        intro.set(
          rs.length
            ? `${rs.length} resource(s) you may administer.`
            : "No resources are registered for you. A module appears here when it registers an admin resource and you hold its view permission.",
        );
      })
      .catch((e: unknown) => {
        resources.set([]);
        intro.set("could not load the console: " + String(e));
      });
  };

  // Re-run on token change so entering a token reveals the authorized resources.
  const onTokenChange = (ev: Event): void => {
    token.set((ev.target as HTMLInputElement).value.trim());
    load();
  };

  onMount(() => {
    load();
  });

  // The sidebar: one entry per resource, the active one highlighted.
  const nav = (): { label: string; active: boolean; onSelect: () => void }[] =>
    resources().map((r) => ({
      label: r.label,
      active: !!active() && resKey(active()!) === resKey(r),
      onSelect: () => activeKey.set(resKey(r)),
    }));

  // The token field lives in the shell top bar (persistent across resource
  // switches). It reuses the `.dx-search` styling; its id is `#token` for parity
  // with the inline console and the E2E harness.
  const tokenBar = html`<div class="dx-search">
    <input id="token" @change=${onTokenChange} placeholder="Bearer token (for guarded operations)" autocomplete="off" />
  </div>`;

  const content = (): TemplateResult => {
    const r = active();
    return html`
      <h1 class="dx-h1">Seiva Admin</h1>
      <p class="dx-sub muted" id="intro">${() => intro()}</p>
      ${statGrid([
        { label: "Resources", value: () => String(resources().length), tone: "mut" },
        { label: "Viewable", value: () => String(resources().filter((x) => x.can && x.can.view).length), tone: "pos" },
        { label: "Writable", value: () => String(resources().filter((x) => x.can && (x.can.create || x.can.change)).length), tone: "mut" },
      ])}
      <div id="resources">${r ? resourcePage(env, r, spec()) : ""}</div>
    `;
  };

  return appShell({
    brand: "Seiva Admin",
    nav,
    user: { name: "Console", initials: "SA" },
    topbar: tokenBar,
    content,
  });
});
