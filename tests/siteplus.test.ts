import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { makeMoney } from "../domain/diary";
import { of, today } from "../domain/model";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "siteplus-"));
process.env.BUILDAI_DEMO = "1";
test("Queued money is site-bound, retry-safe and bills are not receipts", async () => {
  const { auth, snapshot, diaryAccess, submitDiary } =
    await import("../server/db");
  const s = auth("demo", {}).session,
    { user, sites } = diaryAccess(s),
    p = () => snapshot(s).projects[0];
  const x = sites.find((i) => i.id === p().id)!;
  const data = { date: today(), name: "हिसाब" },
    money = { date: data.date, amount: 500 };
  const task = makeMoney("payment", {
    ...money,
    method: "UPI",
    reference: "TX218",
  });
  assert.ok(task);
  assert.equal(
    makeMoney("invoice", { ...money, name: "Bad", due: today(-1) }),
    undefined,
  );
  assert.equal(
    makeMoney("expense", { ...money, date: today(1), category: "Other" }),
    undefined,
  );
  const note = {
    user,
    projectId: x.id,
    clientId: x.clientId,
    nonce: randomUUID(),
    data,
    task,
  };
  const before = p().totals;
  assert.throws(() => submitDiary(s, { ...note, clientId: randomUUID() }));
  const id = submitDiary(s, note);
  assert.equal(submitDiary(s, note), id);
  assert.throws(
    () =>
      submitDiary(s, {
        ...note,
        nonce: randomUUID(),
        task: makeMoney("payment", {
          ...money,
          method: "UPI",
          reference: "tx218",
        }),
      }),
    /DUPLICATE/,
  );
  for (const task of [
    makeMoney("invoice", { ...money, name: "Final", due: today() }),
    makeMoney("expense", { ...money, category: "Other" }),
  ]) {
    assert.ok(task);
    submitDiary(s, { ...note, task, nonce: randomUUID() });
  }
  assert.equal(p().totals.received, before.received + 500);
  assert.equal(p().totals.spent, before.spent + 500);
  assert.ok(of(p(), "invoice").some((r) => r.name === "Final"));
});
test("Stock transfer pairs two sites atomically without double charging", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    sites = () => root().projects;
  const [a, b] = sites(),
    m = a.totals.stock[0];
  const move = (quantity: number, id = b.id, materialId = m.id) =>
    mutate(s, {
      version: root().version,
      action: "transfer",
      projectId: a.id,
      id,
      data: { materialId, quantity, date: today(), own: true },
    });
  assert.throws(() => move(1, a.id));
  assert.throws(() => move(1, randomUUID()));
  move(1.5);
  const [src, dst] = sites();
  assert.equal(src.totals.stock[0].left, m.left - 1.5);
  assert.equal(dst.totals.stock[0].left, b.totals.stock[0].left + 1.5);
  assert.equal(src.totals.spent, a.totals.spent);
  assert.equal(dst.totals.spent, b.totals.spent);
  const out = of(src, "movement").find((x) => x.transfer)!;
  assert.ok(out.transfer?.id);
  assert.equal(
    of(dst, "movement").find((x) => x.transfer)?.transfer?.id,
    out.transfer.id,
  );
  assert.throws(() =>
    mutate(s, {
      version: root().version,
      action: "save",
      projectId: a.id,
      id: out.id,
      kind: "movement",
      data: { ...out, transfer: undefined, quantity: 1 },
    }),
  );
  const mat = (id: string, unit: string) =>
    mutate(s, {
      version: root().version,
      action: "save",
      projectId: id,
      kind: "material",
      data: { name: "New supply", unit, date: today() },
    });
  const fresh = mat(a.id, "bags");
  const before = root().version;
  assert.throws(() => move(1, b.id, fresh), /STOCK/);
  assert.equal(root().version, before);
  assert.ok(!of(sites()[1], "material").some((r) => r.name === "New supply"));
  mat(b.id, "kg");
  assert.throws(() => move(1, b.id, fresh), /TRANSFER/);
});
test("Printed Hindi totals and second-pass disagreement", async () => {
  const { readLines, verifyTotal } = await import("../server/bill");
  assert.deepEqual(
    readLines(["बिल संख्या : ४५२३", "दिनांक : ०२/०८/२०२५", "कुल राशि : ₹१,२५०.५०"]),
    { amount: 1250.5, reference: "4523", date: "2025-08-02" },
  );
  const tsv = ["5", 1, 1, 1, 1, 1, 200, 320, 80, 40, 91, "1250.50"].join("\t");
  assert.ok(verifyTotal(1250.5, [[245, 342]], tsv));
  assert.equal(verifyTotal(250.5, [[245, 342]], tsv), false);
  assert.equal(verifyTotal(1250.5, [[245, 125]], tsv), false);
});
