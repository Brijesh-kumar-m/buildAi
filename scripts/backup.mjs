import { DatabaseSync, backup } from "node:sqlite";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  realpathSync,
  lstatSync,
} from "node:fs";
import { resolve, join, sep } from "node:path";
import { createHash } from "node:crypto";
const source = realpathSync(process.env.BUILDAI_DATA || "data");
const dest = resolve(
  process.argv[2] || "backups/" + new Date().toISOString().replaceAll(":", "-"),
);
const pub = resolve("public");
if (
  dest === source ||
  dest.startsWith(source + sep) ||
  dest === pub ||
  dest.startsWith(pub + sep)
)
  throw Error("Choose a new private directory outside the live data folder");
const db = new DatabaseSync(join(source, "buildai.db"), { readOnly: true });
mkdirSync(resolve(dest, ".."), { recursive: true, mode: 0o700 });
const parent = realpathSync(resolve(dest, ".."));
if ([source, pub].some((p) => parent === p || parent.startsWith(p + sep)))
  throw Error("Unsafe backup location");
mkdirSync(dest, { mode: 0o700 });
const database = join(dest, "buildai.db");
await backup(db, database);
db.close();
const check = new DatabaseSync(database, { readOnly: true });
if (
  check.prepare("pragma integrity_check").get().integrity_check !== "ok" ||
  check.prepare("pragma foreign_key_check").get()
)
  throw Error("Backup integrity check failed");
const uploads = check.prepare("SELECT id,bytes FROM files").all();
check.close();
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const files = {};
mkdirSync(join(dest, "uploads"), { mode: 0o700 });
for (const { id, bytes } of uploads) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error("Invalid attachment id");
  const path = join(source, "uploads", id);
  if (!lstatSync(path).isFile()) throw Error("Missing attachment");
  const data = readFileSync(path);
  if (data.length !== bytes) throw Error("Attachment length mismatch");
  writeFileSync(join(dest, "uploads", id), data, { flag: "wx", mode: 0o600 });
  files[id] = hash(data);
}
writeFileSync(
  join(dest, "checksums.json"),
  JSON.stringify({ database: hash(readFileSync(database)), files }),
  { flag: "wx", mode: 0o600 },
);
console.log("Backup verified", dest);
