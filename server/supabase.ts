// One small contractor office per project. The server runs the existing
// domain transactions on an isolated working copy. Only Postgres can commit.
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import type { DatabaseSync } from "node:sqlite";
import { cloud } from "./platform";

interface Work {
  path: string;
  db?: DatabaseSync;
  additions: Record<string, string>;
}
const scope = new AsyncLocalStorage<Work>();
export function workspace() {
  const work = scope.getStore();
  if (cloud && !work) throw Error("CLOUD");
  return work;
}
async function rpc(name: string, args: object) {
  const url = process.env.BUILDAI_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.BUILDAI_SUPABASE_KEY?.trim();
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key)
    throw Error("CLOUD");
  const gateway = /^[a-f0-9]{64}$/.test(key);
  const res = await fetch(
    url +
      (gateway ? "/functions/v1/buildai-book/" : "/rest/v1/rpc/buildai_") +
      name,
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(18000),
      headers: {
        "content-type": "application/json",
        ...(gateway ? { "x-buildai-server": key } : { apikey: key }),
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      },
      body: JSON.stringify(args),
    },
  );
  if (!res.ok) throw Error("CLOUD");
  return res.json();
}
export async function cloudFile(id: string) {
  const bytes = await rpc("file", { document_id: id });
  if (!bytes || typeof bytes !== "string") throw Error("CLOUD");
  return Buffer.from(bytes, "base64");
}
const changes = (db?: DatabaseSync) =>
  Number(db?.prepare("select total_changes() as n").get()?.n ?? 0);

// Revalidate every request, including logouts and permission revocations.
// Postgres can omit unchanged bytes. A failed read never uses stale data.
let memo: { tag: string; revision: number; body: string } | undefined;

export async function withBook<T extends Response>(action: () => Promise<T>) {
  if (!cloud) return action();
  const prev = memo;
  const book = await rpc("read", { day_to_read: null, cached: prev?.tag ?? null });
  if (prev && book?.tag === prev.tag && book.revision === prev.revision && book.body === null)
    book.body = prev.body;
  if (
    !Number.isSafeInteger(book?.revision) ||
    book.revision < 0 ||
    (book.revision === 0
      ? book.body !== null
      : !book.body || typeof book.body !== "string")
  )
    throw Error("CLOUD");
  const dir = mkdtempSync(join(tmpdir(), "buildai-"));
  const work: Work = { path: join(dir, "book.db"), additions: {} };
  try {
    if (book.revision) {
      const bytes = gunzipSync(Buffer.from(book.body, "base64"), {
        maxOutputLength: 128 * 1024 * 1024,
      });
      if (bytes.subarray(0, 16).toString() !== "SQLite format 3\0")
        throw Error("CLOUD");
      if (typeof book.tag === "string" && book.body.length < 4 * 1024 * 1024)
        memo = { tag: book.tag, revision: book.revision, body: book.body };
      writeFileSync(work.path, bytes, { mode: 0o600, flag: "wx" });
    }
    const response = await scope.run(work, action);
    if (response.ok && changes(work.db)) {
      work.db!.close();
      work.db = undefined;
      const bytes = readFileSync(work.path);
      if (bytes.length > 128 * 1024 * 1024) throw Error("CLOUD");
      const saved = await rpc("save", {
        expected: book.revision,
        payload: gzipSync(bytes).toString("base64"),
        additions: work.additions,
      });
      if (saved === false) throw Error("CONFLICT");
      if (saved !== true) throw Error("CLOUD");
    }
    return response;
  } finally {
    try {
      if (work.db?.isOpen) work.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
