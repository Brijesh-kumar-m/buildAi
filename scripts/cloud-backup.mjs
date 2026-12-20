// Run from a trusted machine with server credentials, never in the browser.
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
const [, , destination, day] = process.argv;
if (!destination || (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)))
  throw Error("Use a new private backup path and an optional YYYY-MM-DD date");
const url = process.env.BUILDAI_SUPABASE_URL?.trim().replace(/\/$/, "");
const key = process.env.BUILDAI_SUPABASE_KEY?.trim();
if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key)
  throw Error("Supabase settings missing");
const gateway = /^[0-9a-f]{64}$/.test(key);
async function rpc(op, data) {
  const res = await fetch(
    url +
      (gateway ? "/functions/v1/buildai-book/" : "/rest/v1/rpc/buildai_") +
      op,
    {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        ...(gateway ? { "x-buildai-server": key } : { apikey: key }),
        ...(key.startsWith("eyJ") ? { authorization: "Bearer " + key } : {}),
      },
      body: JSON.stringify(data),
    },
  );
  if (!res.ok) throw Error("Cannot read backup");
  return res.json();
}
const result = await rpc("read", { day_to_read: day || null });
if (!result?.body) throw Error("No snapshot available");
const temp = mkdtempSync(join(tmpdir(), "buildai-export-"));
try {
  const path = join(temp, "buildai.db");
  writeFileSync(
    path,
    gunzipSync(Buffer.from(result.body, "base64"), {
      maxOutputLength: 128 * 1024 * 1024,
    }),
    { mode: 0o600 },
  );
  const db = new DatabaseSync(path, { readOnly: true });
  const files = db.prepare("select id,bytes from files").all();
  db.close();
  mkdirSync(join(temp, "uploads"), { mode: 0o700 });
  for (const f of files) {
    if (!/^[a-f0-9-]{36}$/i.test(f.id)) throw Error("Invalid attachment");
    const bytes = Buffer.from(
      await rpc("file", { document_id: f.id }),
      "base64",
    );
    if (bytes.length !== f.bytes) throw Error("Incomplete file");
    writeFileSync(join(temp, "uploads", f.id), bytes, {
      flag: "wx",
      mode: 0o600,
    });
  }
  const run = (name, ...args) =>
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL(name, import.meta.url)), ...args],
      { env: { ...process.env, BUILDAI_DATA: temp }, stdio: "inherit" },
    );
  run("backup.mjs", resolve(destination));
  run("restore.mjs", resolve(destination), join(temp, "trial"));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
