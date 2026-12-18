import type { Project, Row } from "./model";
import { of, schemas, today } from "./model";
import { z } from "zod";
export type Worker = Pick<Row<"worker">, "id" | "name" | "model" | "rate">;
export type Material = Pick<Row<"material">, "id" | "name" | "unit">;
export type Site = {
  id: string;
  clientId: string;
  name: string;
  workers?: Worker[];
  materials?: Material[];
};
export function fieldSite(p: Project): Site {
  return {
    id: p.id,
    clientId: p.clientId,
    name: p.name,
    workers: of(p, "worker")
      .filter((w) => !w.work)
      .map(({ id, name, model, rate }) => ({
        id,
        name,
        model,
        rate,
      })),
    materials: of(p, "material").map(({ id, name, unit }) => ({
      id,
      name,
      unit,
    })),
  };
}
export type Mark = {
  worker: Worker;
  status: Row<"attendance">["status"];
  units: number;
};
export type StockEntry = {
  paidNow?: number;
  material: Material;
  type: Row<"movement">["type"];
  quantity: number;
  rate: number;
  clientOwned: boolean;
  supplier: string;
  notes: string;
};
export const moneyEntry = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("expense"), entry: schemas.expense }),
    z.object({ kind: z.literal("payment"), entry: schemas.payment }),
    z.object({ kind: z.literal("invoice"), entry: schemas.invoice }),
  ])
  .refine(
    (x) =>
      x.entry.date <= today() &&
      (x.kind !== "invoice" || x.entry.due >= x.entry.date),
  );
export function makeMoney(
  kind: "expense" | "payment" | "invoice",
  values: object,
) {
  const r = moneyEntry.safeParse({ kind, entry: values });
  if (!r.success) return;
  return { kind: "money" as const, date: r.data.entry.date, money: r.data };
}
export type Task =
  | { kind: "money"; date: string; money: z.output<typeof moneyEntry> }
  | { kind: "roll"; date: string; records: Mark[] }
  | { kind: "stock"; date: string; entry: StockEntry };
export type Access = {
  user: string;
  key: string;
  sites: Site[];
};
export type Note = {
  user: string;
  nonce: string;
  projectId: string;
  clientId: string;
  task?: Task;
  data: {
    date: string;
    name: string;
    owner: string;
    notes: string;
    topic: string;
    weather: string;
  };
  upload?: { name: string; data: string };
};
export type Pending = { note: Note; site: string; at: number };
type Sealed = { iv: Uint8Array<ArrayBuffer>; body: ArrayBuffer };
type Locked = Sealed & { salt: Uint8Array<ArrayBuffer>; user: string };
type RecordBox = Sealed & { user: string; id: string };
const utf8 = new TextEncoder();
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

// Resolve writes only on transaction completion, including storage quota failures.
async function store<T>(
  table: "pending" | "settings",
  write: boolean,
  run: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const req = indexedDB.open("buildai-site-diary", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("pending").createIndex("owner", "user");
      req.result.createObjectStore("settings");
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(table, write ? "readwrite" : "readonly");
      const request = run(tx.objectStore(table));
      tx.oncomplete = () => ok(request.result);
      tx.onabort = () => no(tx.error);
    });
  } finally {
    db.close();
  }
}
async function dataKey(a: Access) {
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(atob(a.key), (c) => c.charCodeAt(0)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
async function pinKey(pin: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    "raw",
    utf8.encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", iterations: 600000, hash: "SHA-256", salt },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(key: CryptoKey, value: unknown, tag: string) {
  const iv = random(12);
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(tag) },
    key,
    utf8.encode(JSON.stringify(value)),
  );
  return { iv, body };
}
async function read<T>(key: CryptoKey, box: Sealed, tag: string): Promise<T> {
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: box.iv, additionalData: utf8.encode(tag) },
    key,
    box.body,
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function queue(a: Access, item: Pending) {
  const id = item.note.nonce;
  const box = await seal(await dataKey(a), item, a.user + id);
  await store("pending", true, (s) => s.add({ ...box, user: a.user, id }, id));
}
export async function pending(a: Access) {
  const key = await dataKey(a);
  const all: RecordBox[] = await store("pending", false, (s) =>
    s.index("owner").getAll(a.user),
  );
  const items = await Promise.all(
    all.map((x) => read<Pending>(key, x, a.user + x.id)),
  );
  return items.sort((a, b) => a.at - b.at);
}
export async function remove(id: string) {
  await store("pending", true, (s) => s.delete(id));
}
export async function enabled(user: string) {
  const x: Locked | undefined = await store("settings", false, (s) =>
    s.get("access"),
  );
  return x?.user === user;
}
export async function disable(user: string) {
  if (await enabled(user))
    await store("settings", true, (s) => s.delete("access"));
}
export async function prepare(a: Access, pin: string) {
  if (!/^[0-9]{6,12}$/.test(pin)) throw Error("PIN");
  if (!("serviceWorker" in navigator)) throw Error("BROWSER");
  const reg = await navigator.serviceWorker.register("/diary-sw.js", {
    scope: "/diary",
    updateViaCache: "none",
  });
  const worker = reg.installing || reg.waiting || reg.active;
  if (!worker) throw Error("BROWSER");
  if (worker.state !== "activated")
    await new Promise<void>((ok, no) => {
      const timer = setTimeout(() => no(Error("BROWSER")), 45000);
      worker.onstatechange = () => {
        if (worker.state === "activated") {
          clearTimeout(timer);
          ok();
        }
        if (worker.state === "redundant") {
          clearTimeout(timer);
          no(Error("BROWSER"));
        }
      };
    });
  if (!(await caches.match("/diary", { cacheName: "buildai-diary-v1" })))
    throw Error("BROWSER");
  const salt = random(16);
  const box = await seal(await pinKey(pin, salt), a, "diary");
  await store("settings", true, (s) =>
    s.put({ ...box, salt, user: a.user }, "access"),
  );
}
export async function unlock(pin: string) {
  const saved: Locked | undefined = await store("settings", false, (s) =>
    s.get("access"),
  );
  if (!saved) throw Error("SETUP");
  return read<Access>(await pinKey(pin, saved.salt), saved, "diary");
}
export async function post(note: Note) {
  const r = await fetch("/api/diary", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-BuildAI": "1" },
    body: JSON.stringify(note),
    signal: AbortSignal.timeout(20000),
  });
  const res = await r.json();
  if (!r.ok || !res.id) throw Error(res.error || "NETWORK");
  return res.id as string;
}
