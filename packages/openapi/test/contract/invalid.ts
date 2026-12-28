// Negative fixture: every marked line MUST stay a type error. If the generated
// types stopped catching one, tsc reports an unused @ts-expect-error and
// `npm run gate:contract` fails.
import type { Api, User } from "./api.gen.ts";

declare const api: Api;

export async function misuse(): Promise<void> {
  // @ts-expect-error — no such operation.
  await api.call("getUsr", { id: "7" });
  // @ts-expect-error — getUser needs its path param.
  await api.call("getUser", {});
  // @ts-expect-error — the path param is a string.
  await api.call("getUser", { id: 7 });
  // @ts-expect-error — createUser needs an email.
  await api.call("createUser", { role: "admin" });
  // @ts-expect-error — "owner" is not a Role.
  await api.call("createUser", { email: "a@b.c", role: "owner" });
  const u = await api.call("getUser", { id: "7" });
  // @ts-expect-error — an int64 is a string, not a number (ADR 0026).
  const n: number = u.id;
  // @ts-expect-error — `name` may be null.
  const s: string = u.name!.length ? u.name : u.name;
  // @ts-expect-error — `nickname` is not a property of User.
  void u.nickname;
  // @ts-expect-error — `role` is required on User.
  const partial: User = { id: "1", email: "e" };
  // @ts-expect-error — `labels` maps to strings.
  await api.call("changeItem", { name: "a", labels: { env: 1 } });
  // @ts-expect-error — `labels` may not be null: only a T-or-null field may.
  await api.call("changeItem", { name: "a", labels: null });
  void [n, s, partial];
}
