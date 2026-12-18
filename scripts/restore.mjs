// Restore only operator-owned backups, always into a new private directory.
import { DatabaseSync, backup } from "node:sqlite";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  lstatSync,
  realpathSync,
  existsSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve, dirname, basename, sep } from "node:path";
const [, , from, to] = process.argv;
if (!from || !to)
  throw Error(
    "Usage: npm run restore -- /path/to/backup /path/to/new-private-directory",
  );
const source = realpathSync(from);
const dest = join(realpathSync(dirname(resolve(to))), basename(resolve(to)));
const pub = resolve("public");
if (
  dest === pub ||
  dest.startsWith(pub + sep) ||
  dest.startsWith(source + sep) ||
  existsSync(dest)
)
  throw Error("Use a new private directory outside the backup");
const verify = (file, expected) => {
  if (!lstatSync(file).isFile()) throw Error("Expected a regular file");
  const bytes = readFileSync(file);
  if (
    !expected ||
    createHash("sha256").update(bytes).digest("hex") !== expected
  )
    throw Error("Backup file missing or damaged");
  return bytes;
};
const manifest = JSON.parse(
  readFileSync(join(source, "checksums.json"), "utf8"),
);
const file = join(source, "buildai.db");
verify(file, manifest.database);
const original = new DatabaseSync(file, { readOnly: true });
if (
  original.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
  original.prepare("PRAGMA foreign_key_check").get()
)
  throw Error("Invalid backup");
const uploads = original.prepare("SELECT id,bytes FROM files").all();
mkdirSync(dest, { mode: 0o700 });
mkdirSync(join(dest, "uploads"), { mode: 0o700 });
for (const { id, bytes } of uploads) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error("Invalid attachment id");
  const contents = verify(join(source, "uploads", id), manifest.files[id]);
  if (contents.length !== bytes) throw Error("Attachment length mismatch");
  writeFileSync(join(dest, "uploads", id), contents, {
    flag: "wx",
    mode: 0o600,
  });
}
await backup(original, join(dest, "buildai.db"));
original.close();
const restored = new DatabaseSync(join(dest, "buildai.db"));
restored.exec(
  "BEGIN IMMEDIATE; DELETE FROM sessions; DELETE FROM customer_sessions; COMMIT;",
);
if (
  restored.prepare("pragma integrity_check").get().integrity_check !== "ok" ||
  restored.prepare("pragma foreign_key_check").get()
)
  throw Error("Restore verification failed");
restored.close();
console.log(
  "Restore verified, sessions cleared. Live data has not been changed.",
  dest,
);
