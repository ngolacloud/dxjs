// Positive fixture: compiled against the generated api.gen.ts (npm run gate:contract).
import { openapiClient, type OpenApiDocument } from "@dxjs/openapi";
import type { Transport } from "@dxjs/transport";
import type { Api, Operations, Role, User } from "./api.gen.ts";

declare const doc: OpenApiDocument;
declare const transport: Transport;

// The runtime client is assignable to the generated typed facade: no cast.
const api: Api = openapiClient(doc, transport);

export async function use(): Promise<void> {
  const u: User = await api.call("getUser", { id: "7" });
  const id: string = u.id; // int64 arrives as a decimal string (ADR 0026)
  const role: Role = u.role;
  const name: string | null | undefined = u.name;
  const n: number | undefined = u["login-count"];
  const all: User[] = await api.call("listUsers", {});
  const page: User[] = await api.call("listUsers", { limit: 10 });
  const created: User = await api.call("createUser", { email: "a@b.c", role: "admin" });
  const gone: void = await api.call("deleteUser", { id: "7" });
  await api.call("changeItem", { name: "a", dry_run: true, size: null, owner: "admin", labels: { env: "prod" } });
  void [id, role, name, n, all, page, created, gone];
}

export type Req = Operations["createUser"]["request"];
