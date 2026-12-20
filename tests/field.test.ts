import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { today, of, payroll } from "../domain/model";
import { markSpeech, stockSpeech, moneySpeech } from "../domain/voice";
process.env.BUILDAI_DEMO = "1";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "field-"));
test("Hindi and English voice drafts require unambiguous names and amounts", () => {
  const worker = {
    name: "Ramesh Kumar",
    id: "1",
    model: "Daily" as const,
    rate: 700,
  };
  const cement = { name: "Cement", unit: "bags", id: "2" };
  assert.equal(markSpeech("रमेश आधी दिहाड़ी", [worker])?.status, "Half day");
  assert.equal(markSpeech("रमेश नहीं आया", [worker])?.status, "Absent");
  assert.equal(
    markSpeech("रमेश हाजिर", [worker, { ...worker, name: "Ramesh Singh" }]),
    undefined,
  );
  assert.equal(stockSpeech("सीमेंट पाँच बोरी इस्तेमाल", [cement])?.quantity, 5);
  assert.equal(stockSpeech("सीमेंट १० बोरी खरीदी रेट ३६५", [cement])?.rate, 365);
  assert.equal(
    stockSpeech("Cement 5 bags used", [cement])?.type,
    "Consumption",
  );
  assert.equal(stockSpeech("सीमेंट 5 बोरी खरीदी 1800 रुपये", [cement]), undefined);
  assert.equal(stockSpeech("सीमेंट 5 बोरी इस्तेमाल नहीं किया", [cement]), undefined);
  assert.equal(moneySpeech("पाँच हजार रुपये मिले"), 5000);
  assert.equal(moneySpeech("₹१,२०० मिले"), 1200);
  assert.equal(moneySpeech("दो बार 500"), undefined);
  assert.equal(moneySpeech("दो लाख पाँच हजार सात सौ मिले"), 205700);
  assert.equal(moneySpeech("माइनस 100"), undefined);
  assert.equal(moneySpeech("2,00 खर्च"), undefined);
  assert.equal(moneySpeech("0 सौ खर्च"), undefined);
});
test("Offline attendance checks worker and day, replay never overwrites a changed mark", async () => {
  const { auth, diaryAccess, submitDiary, snapshot, mutate } =
    await import("../server/db");
  const session = auth("demo", {}).session;
  const { user, sites } = diaryAccess(session);
  const p = sites[0],
    worker = p.workers![0];
  const state = () => snapshot(session),
    project = () => state().projects[0];
  const data = { date: today(), name: "हाज़िरी" };
  const note = {
    user,
    projectId: p.id,
    clientId: p.clientId,
    nonce: randomUUID(),
    data,
    task: {
      kind: "roll",
      date: data.date,
      records: [{ worker, status: "Half day", units: 0 }],
    },
  };
  const before = payroll(project(), of(project(), "worker")[0]);
  const id = submitDiary(session, note);
  assert.equal(
    payroll(project(), of(project(), "worker")[0]).earned,
    before.earned + worker.rate / 2,
  );
  const conflict = {
    ...note,
    nonce: randomUUID(),
    task: { ...note.task, records: [{ worker, status: "Present" }] },
  };
  assert.throws(() => submitDiary(session, conflict), /MARKED/);
  assert.throws(
    () =>
      submitDiary(session, {
        ...conflict,
        task: {
          ...note.task,
          records: [{ worker: { ...worker, rate: 1 }, status: "Present" }],
        },
      }),
    /ROSTER/,
  );
  mutate(session, {
    action: "attendance",
    version: state().version,
    projectId: p.id,
    data: {
      records: [{ workerId: worker.id, status: "Absent", date: today() }],
    },
  });
  assert.equal(submitDiary(session, note), id);
  assert.equal(
    of(project(), "attendance").find((r) => r.date === today())?.status,
    "Absent",
  );
});
test("Offline stock is transactional, ignores retries and keeps other accounts and customer receipts separate", async () => {
  const { auth, diaryAccess, submitDiary, snapshot } =
    await import("../server/db");
  const session = auth("demo", {}).session;
  const { user, sites } = diaryAccess(session),
    p = sites[0],
    material = p.materials![0];
  const get = () => snapshot(session).projects[0].totals;
  const add = (
    type: string,
    quantity: number,
    rate = 0,
    clientOwned = false,
  ) => ({
    user,
    projectId: p.id,
    clientId: p.clientId,
    nonce: randomUUID(),
    data: { date: today(), name: "सामान" },
    task: {
      kind: "stock",
      date: today(),
      entry: { type, quantity, rate, material, clientOwned },
    },
  });
  const base = get();
  const purchase = add("Purchase", 10, 380);
  assert.throws(() => submitDiary(auth("demo", {}).session, purchase), /AUTH/);
  const id = submitDiary(session, purchase);
  assert.equal(submitDiary(session, purchase), id);
  submitDiary(session, add("Consumption", 3));
  submitDiary(session, add("Receipt", 6));
  submitDiary(session, add("Return", 2));
  assert.equal(get().spent, base.spent + 3800);
  assert.equal(get().stock[0].left, base.stock[0].left + 11);
  assert.throws(() => submitDiary(session, add("Consumption", 1e8)), /STOCK/);
  const bad = add("Receipt", 3);
  bad.task.entry.material = { ...material, unit: "kg" };
  assert.throws(() => submitDiary(session, bad), /ROSTER/);
  assert.equal(get().stock[0].left, base.stock[0].left + 11);
});
