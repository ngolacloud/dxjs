// Consumer smoke-test — a downstream TS app that imports @dxjs/* by bare
// specifier and is typechecked with `tsc --noEmit` (see tsconfig.json). It never
// runs; the point is that every symbol below resolves to a real published type
// from dist/index.d.ts. A missing build or a src-only package breaks `npm run
// typecheck:consumer`. This is the "Node + static typing" guarantee.

import { signal, computed, effect, batch, type Accessor } from "@dxjs/core";
import { html, list } from "@dxjs/dom";
import { component, mount, createRouter } from "@dxjs/component";
import { createClient, resource, createLiveSource } from "@dxjs/transport";
import { createQueryClient, query } from "@dxjs/query";
import { createForm, problemErrors } from "@dxjs/forms";
import { openChannel, type Channel } from "@dxjs/transport/channel";
import { createFetchLiveSource } from "@dxjs/transport/live-source";
import { createScreenTerminal } from "@dxjs/terminal/screen";

// --- core: signals are callable + have typed methods ----------------------
const n = signal(0);
const doubled: Accessor<number> = computed(() => n() * 2);
const dispose = effect(() => void doubled());
batch(() => {
  n.set(1);
  n.update((x) => x + 1);
});
const _peeked: number = n.peek();
dispose();

// --- dom + component: html is a TemplateResult; mount returns a disposer ---
interface Row {
  id: string;
  label: string;
}
const rows = signal<Row[]>([]);
const App = component(() => {
  return html`<ul>
    ${list(
      () => rows(),
      (r) => r.id,
      (r) => html`<li>${() => r.label}</li>`,
    )}
  </ul>`;
});
const unmount: () => void = mount(App, document.body, {});
unmount();

// --- component router ------------------------------------------------------
const router = createRouter([
  { path: "/accounts/:id", component: (ctx) => html`<div>account ${() => ctx.params.id}</div>` },
]);
void router;

// --- transport: typed REST + reactive resource + multiplexed SSE ----------
const api = createClient({ baseUrl: "/v1", auth: () => "token" });
async function load(): Promise<Row[]> {
  return api.get<Row[]>("/accounts");
}
const accounts = resource<Row[]>((sig) => api.get<Row[]>("/accounts", { signal: sig }), { initial: [] });
const _loading: boolean = accounts.loading();
accounts.refetch();

const live = createLiveSource("/v1/stream");
const online: Accessor<number> = live.signal<number>("online", { initial: 0 });
void online;

// --- query: cached/deduped async ------------------------------------------
const qc = createQueryClient();
const accountsQuery = query<Row[]>(qc, ["accounts"], load, { staleTime: 5000 });
const _data: Row[] | undefined = accountsQuery.data();

// --- forms: typed field accessors -----------------------------------------
const form = createForm<{ name: string; email: string }>({
  initial: { name: "", email: "" },
  validate: (v) => (v.email.includes("@") ? {} : { email: "invalid" }),
});
const submit = form.handleSubmit((values) => void values.name);
void submit;
const _valid: boolean = form.isValid();

// FM-02/FM-03: an async check, and a submit whose onValid returns a promise.
const signup = createForm<{ name: string }>({
  initial: { name: "" },
  asyncValidate: async (v, { signal }) => (signal.aborted || v.name === "root" ? { name: "taken" } : {}),
  asyncDebounce: 250,
});
const _pending: boolean = signup.validating() || signup.isSubmitting();
const _sent: Promise<void> = signup.handleSubmit(async (v) => void v.name)();
void _sent;
void _pending;

// FM-03: the server's answer on the fields, and the first error to focus.
signup.setErrors(problemErrors<{ name: string }>({ errors: [{ detail: "taken", pointer: "#/name" }] }));
const _first: string | undefined = signup.firstError();
void signup.handleSubmit(
  async () => {},
  (first) => void first?.length,
);
void _first;

// FM-01: nested paths and field arrays, typed; each @ts-expect-error is a
// negative test (tsc fails if the line stops being an error).
interface Encomenda extends Record<string, unknown> {
  cliente: { nome: string; nif: string };
  linhas: Array<{ nome: string; qtd: number }>;
}
const enc = createForm<Encomenda>({ initial: { cliente: { nome: "", nif: "" }, linhas: [] } });
enc.setValue("linhas.0.qtd", 3);
enc.setValue("cliente.nif", "5417");
enc.setValue("cliente", { nome: "Kianda", nif: "1" });
const _qtd: number = enc.value("linhas.0.qtd")();
const _nif: string = enc.field("cliente.nif").value();
const linhas = enc.array("linhas");
linhas.append({ nome: "disco", qtd: 1 });
const _rows: Array<{ nome: string; qtd: number }> = linhas.items();
const _keys: number[] = linhas.keys();
// @ts-expect-error a quantity is a number
enc.setValue("linhas.0.qtd", "três");
// @ts-expect-error no such field in a row
enc.setValue("linhas.0.preco", 1);
// @ts-expect-error a row's index is a number
enc.value("linhas.x.qtd");
// @ts-expect-error cliente is not an array
enc.array("cliente");
// @ts-expect-error a row has nome and qtd
linhas.append({ nome: "rack" });
// The README's row pattern: a row looks its index up by its key.
const at = (k: number): number => linhas.keys().indexOf(k);
enc.setValue(`linhas.${at(1)}.qtd`, 2);
void [_qtd, _nif, _rows, _keys];

export { _peeked, _loading, _data, _valid };

// --- entry points of their own ----------------------------------------------
const why: unknown = createFetchLiveSource("/events").error();
export async function consoleOf(ticket: string): Promise<void> {
  const channel: Channel = await openChannel("/console", { ticket: async () => ticket });
  const term = createScreenTerminal({ onData: (b) => channel.send(b) });
  for await (const frame of channel) term.write(frame);
}
void why;
