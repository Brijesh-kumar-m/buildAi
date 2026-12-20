import { existsSync, lstatSync, realpathSync, statSync } from "node:fs";
import { join, resolve, sep, isAbsolute } from "node:path";
import { createHash, timingSafeEqual } from "node:crypto";
import config from "../buildai.config.json";
export const cloud = !!(
  process.env.BUILDAI_SUPABASE_URL ||
  process.env.BUILDAI_SUPABASE_KEY ||
  process.env.BUILDAI_STORAGE === "supabase"
);
export const managed =
  cloud || config.hostinger || process.env.BUILDAI_HOSTINGER === "1";
export const sourceEnabled = !managed && process.env.BUILDAI_SOURCE === "1";
export const storageRoot = resolve(process.env.BUILDAI_DATA || "data");
export const setupEnabled = () =>
  (process.env.BUILDAI_SETUP_CODE?.trim().length ?? 0) >= 24;
export function validSetup(value: unknown) {
  const secret = process.env.BUILDAI_SETUP_CODE?.trim();
  if (
    !secret ||
    !setupEnabled() ||
    typeof value !== "string" ||
    value.length > 512
  )
    return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  const expected = digest(secret);
  const input = value.trim();
  if (timingSafeEqual(expected, digest(input))) return true;
  // Vercel's copy action can include the environment-variable assignment.
  // Accept only a single literal assignment, never evaluate shell input.
  const match = /^(?:export[ \t]+)?BUILDAI_SETUP_CODE[ \t]*=[ \t]*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s"'=]+))$/.exec(input);
  if (!match) return false;
  return timingSafeEqual(expected, digest(match[1] ?? match[2] ?? match[3]));
}
// Never initialise a second, empty workspace in a replaceable build directory.
export function checkStorage() {
  if (cloud) throw Error("CLOUD");
  if (!managed) return;
  try {
    if (!isAbsolute(process.env.BUILDAI_DATA || "")) throw Error();
    const path = realpathSync(storageRoot),
      cwd = realpathSync(process.cwd());
    if (
      path !== storageRoot ||
      !statSync(path).isDirectory() ||
      path === sep ||
      path === cwd ||
      path.startsWith(cwd + sep) ||
      cwd.startsWith(path + sep) ||
      path
        .split(sep)
        .some((x) =>
          ["public", "public_html", "hbuilds", "nodejs", ".next"].includes(
            x.toLowerCase(),
          ),
        )
    )
      throw Error();
    for (const name of [
      "uploads",
      "buildai.db",
      "buildai.db-wal",
      "buildai.db-shm",
    ]) {
      const child = join(path, name);
      try {
        if (lstatSync(child).isSymbolicLink()) throw Error();
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
    }
    const db = join(path, "buildai.db");
    if (!setupEnabled() && (!existsSync(db) || statSync(db).size === 0))
      throw Error();
  } catch {
    throw Error("HOST_SETUP");
  }
}
