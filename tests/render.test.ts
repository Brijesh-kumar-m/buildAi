import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "ba-pictures-"));
process.env.BUILDAI_RENDER_DIR = join(process.env.BUILDAI_DATA, "no-model");
process.env.BUILDAI_DEMO = "1";
test("AI images require a session, an active owned project, fixed design options and a local model", async () => {
  const { auth, snapshot } = await import("../server/db");
  const { renderStatus, startRender, stopRender } =
    await import("../server/render");
  const a = auth("demo", {}).session,
    b = auth("demo", {}).session;
  const before = snapshot(a);
  const data = {
    projectId: before.projects[0].id,
    space: "Living",
    style: "modern",
    evening: false,
    reference: "a".repeat(200),
  };
  assert.throws(() => renderStatus(""), /AUTH/);
  assert.throws(() => startRender("", data), /AUTH/);
  assert.throws(() => startRender(b, data), /MISSING/);
  assert.throws(() => startRender(a, { ...data, style: "custom" }), /style/);
  assert.throws(() => startRender(a, { ...data, prompt: "custom" }), /prompt/);
  assert.throws(
    () => startRender(a, { ...data, reference: "short" }),
    /reference/,
  );
  assert.throws(() => stopRender(a, "unknown"), /MISSING/);
  assert.deepEqual(renderStatus(a), { enabled: false });
  assert.throws(() => startRender(a, data), /NO_MODEL/);
  assert.deepEqual(snapshot(a).projects, before.projects);
});
