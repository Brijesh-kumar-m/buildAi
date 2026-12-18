// Run daily on a persistent server, with a separate private backup directory.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  realpathSync,
  statSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from "node:fs";
import { resolve, join, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
const path = process.env.BUILDAI_BACKUP_DIR;
if (
  process.env.VERCEL === "1" ||
  !path ||
  !isAbsolute(path) ||
  !isAbsolute(process.env.BUILDAI_DATA || "")
)
  throw Error("Use absolute paths on a persistent server");
const base = realpathSync(path),
  data = realpathSync(process.env.BUILDAI_DATA);
const info = statSync(base);
const root = fileURLToPath(new URL("../", import.meta.url));
if (
  !info.isDirectory() ||
  info.mode & 0o077 ||
  base !== resolve(path) ||
  base === sep ||
  base
    .split(sep)
    .some((x) =>
      ["public", "public_html", "hbuilds", ".next"].includes(x.toLowerCase()),
    ) ||
  [root, data].some(
    (x) =>
      base === resolve(x) ||
      base.startsWith(resolve(x) + sep) ||
      resolve(x).startsWith(base + sep),
  )
)
  throw Error("Use a separate private folder with permissions 0700");
const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const dest = join(base, "buildai-" + day);
if (existsSync(join(dest, "checksums.json"))) {
  console.log("Already backed up", day);
  process.exit(0);
}
const temp = mkdtempSync(join(base, ".checking-"));
const run = (name, ...args) =>
  execFileSync(
    process.execPath,
    [join(root, "scripts", name + ".mjs"), ...args],
    { cwd: root, stdio: "inherit" },
  );
try {
  const saved = join(temp, "snapshot");
  run("backup", saved);
  run("restore", saved, join(temp, "trial"));
  renameSync(saved, dest);
  console.log("Daily restore test passed", day);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
