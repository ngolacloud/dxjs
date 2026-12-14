// The full-width header shape of `appShell`, under the SAME strict CSP as every
// other proof. This is the layout a console wants when the top bar carries
// product-wide state — here a liveness dot and an environment selector — with
// the navigation pane beneath it and a details pane down the right.
//
// The sidebar shape is proved by dash.html; this page exists so that BOTH are
// proved against the real policy. The two differ only in where the grid puts
// things, which is exactly the kind of difference a unit test in a synthetic DOM
// cannot see: nothing here computes a layout, `ui.css` does, and the assertions
// read `getComputedStyle` to say so.
import { signal } from "@dxjs/core";
import { html } from "@dxjs/dom";
import { component, mount } from "@dxjs/component";
import { appShell, card, pill } from "@dxjs/ui";

const active = signal("Cluster");
const navItem = (label: string) => ({
  label,
  active: active() === label,
  onSelect: () => active.set(label),
});

// `?noaside` drops the details pane, so the SAME page proves both grid branches:
// with it, `.is-header-full.has-aside` (three columns) and without it, plain
// `.is-header-full` (two). They are separate CSS rules, and a mutant planted in
// one of them survived a test that only ever loaded the other — which is how
// this switch came to exist.
const withAside = !new URLSearchParams(location.search).has("noaside");

const Console = component(() => {
  const content = html`
    <h1 class="dx-h1">${() => active()}</h1>
    <p class="dx-sub">A console whose top bar spans the window.</p>
    ${card({ title: "Nodes", body: html`<p id="body">Eleven reachable, two unreachable.</p>` })}
  `;
  return appShell({
    brand: "Delonix UI",
    header: "full-width",
    // The bar's left end: state that is about the whole product, not about the
    // navigation — which is the reason the brand moved up here with it.
    topbar: html`<span id="state">
      ${pill("ao vivo", "pos")}
      <span id="env">casa-lab › default</span>
    </span>`,
    // The bar's right end. A bare button on purpose: `.dx-burger` is the one
    // kit class that would fit the shape, and it is `display:none` above 860px,
    // so using it here would have put an invisible control on the page and the
    // assertion below would have been measuring nothing.
    headerActions: html`<button id="help" type="button" aria-label="Ajuda">?</button>`,
    nav: () => [
      navItem("Cluster"),
      { label: "Computação", items: ["Workloads", "Imagens"].map(navItem) },
      { label: "Governação", collapsible: true, open: false, items: ["Acesso", "Definições"].map(navItem) },
    ],
    user: { name: "Walter Angolar", initials: "WA" },
    content,
    aside: withAside
      ? html`<h2 class="dx-h1" id="detail">Detalhes</h2><p>O mesmo painel em todos os ecrãs.</p>`
      : undefined,
  });
});

mount(Console, document.getElementById("app")!, {});
(window as unknown as { __dxready: boolean }).__dxready = true;
