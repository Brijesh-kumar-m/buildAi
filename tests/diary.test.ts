import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { today, of } from "../domain/model";
process.env.BUILDAI_DEMO = "1";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "diary-"));
test("Diary retry is atomic, tenant scoped and checks current site and customer", async () => {
  const { auth, diaryAccess, submitDiary, snapshot, mutate, logout, db } =
    await import("../server/db");
  const a = auth("demo", {}).session,
    b = auth("demo", {}).session;
  const access = diaryAccess(a),
    state = () => snapshot(a),
    p = state().projects[0];
  assert.equal(access.key, diaryAccess(a).key);
  assert.notEqual(access.key, diaryAccess(b).key);
  assert.ok(!JSON.stringify(state()).includes(access.key));
  assert.equal(access.sites[0].name, p.name);
  const note = {
    nonce: randomUUID(),
    projectId: p.id,
    clientId: p.clientId,
    user: access.user,
    data: {
      date: today(),
      name: "दीवार",
      owner: "राम",
      notes: "काम हुआ",
      topic: "work",
      weather: "rain",
    },
    upload: {
      name: "wall.jpg",
      data: readFileSync("public/gupta.jpg").toString("base64"),
    },
  };
  const version = state().version;
  assert.throws(() => submitDiary(b, note), /AUTH/);
  assert.throws(
    () => submitDiary(b, { ...note, user: diaryAccess(b).user }),
    /MISSING/,
  );
  assert.throws(
    () => submitDiary(a, { ...note, clientId: randomUUID() }),
    /CONFLICT/,
  );
  assert.throws(
    () =>
      submitDiary(a, {
        ...note,
        upload: {
          name: "file.pdf",
          data: Buffer.from("%PDF-").toString("base64"),
        },
      }),
    /FILE/,
  );
  assert.equal(state().version, version);
  const id = submitDiary(a, note);
  assert.equal(submitDiary(a, note), id);
  assert.equal(state().version, version + 1);
  const got = of(state().projects[0], "log").filter((x) => x.id === id);
  assert.equal(got.length, 1);
  assert.equal(got[0].weather, "rain");
  assert.ok(got[0].file);
  assert.equal(
    db()
      .prepare("SELECT count(*) AS n FROM files WHERE name=?")
      .get("wall.jpg")!.n,
    1,
  );
  assert.throws(
    () => submitDiary(a, { ...note, data: { ...note.data, name: "wrong" } }),
    /DUPLICATE/,
  );
  mutate(a, { action: "archive", projectId: p.id, version: state().version });
  assert.equal(submitDiary(a, note), id);
  assert.throws(
    () => submitDiary(a, { ...note, nonce: randomUUID() }),
    /ARCHIVED/,
  );
  logout(a);
  assert.throws(() => diaryAccess(a), /AUTH/);
  assert.throws(() => submitDiary(a, note), /AUTH/);
});
