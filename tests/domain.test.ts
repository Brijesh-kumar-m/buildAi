import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { answer } from "../domain/assistant";
import { line, of, payroll, today, type Kind } from "../domain/model";
import { examples } from "../server/demo";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "buildai-"));
test("rounds line costs at the paise boundary", () => {
  assert.equal(line({ quantity: 3.1, rate: 10.05 }), 31.16);
  assert.equal(line({ quantity: 0.125, rate: 10 }), 1.25);
});
test("local assistant uses recorded values and refuses missing stock", () => {
  const p = examples().projects[0];
  for (const q of [
    "kitna cement remaining hai",
    "सीमेंट कितना बचा है?",
    "How much cement is left?",
  ])
    assert.match(answer(p, q, false), /16 bags/);
  assert.match(answer(p, "payment pending", false), /8,00,000/);
  assert.match(answer(p, "इस महीने का खर्च", true), /1,45,000|1,45,500/);
  assert.match(answer(p, "Sand stock", false), /No matching/);
  assert.match(answer(p, "What will the weather be?", false), /Try asking/);
});
test("site vocabulary works in Hindi and Hinglish", () => {
  const p = examples().projects[0];
  for (const word of ["लेबर", "लेबर की हाज़िरी", "Lebar", "labour attendance"])
    assert.match(answer(p, word, true), /Ramesh Kumar/);
  for (const word of [
    "लेबर का हिसाब",
    "लेबर की पेमेंट",
    "lebar payment",
    "Labour dues",
  ])
    assert.match(answer(p, word, true), /बाकी ₹350/);
  assert.match(answer(p, "बाकी पेमेंट", true), /8,00,000/);
  assert.match(answer(p, "मटेरियल", true), /16 bags/);
  assert.match(answer(p, "साइट का हाल", true), /72%/);
});
test("project lifecycle, authorization, transactional ledgers, files, account recovery", async () => {
  const { auth, mutate, snapshot, readFile, logout } =
    await import("../server/db");
  const credentials = {
    name: "Test",
    org: "Firm",
    email: "test@example.org",
    password: "example-long-unique",
  };
  const { session: s, code } = auth("register", credentials);
  const b = auth("register", {
    ...credentials,
    email: "other@example.org",
  }).session;
  const state = () => snapshot(s);
  const pid = mutate(s, {
    version: 0,
    action: "project",
    data: {
      name: "Home",
      width: 20,
      length: 50,
      contractValue: 2000000,
      features: ["Parking"],
      floors: 2,
    },
    client: { name: "Anita" },
  });
  const p = () => state().projects[0];
  const save = (kind: Kind, data: object, id?: string) =>
    mutate(s, {
      action: "save",
      kind,
      projectId: pid,
      id,
      data: { date: today(), ...data },
      version: state().version,
    });
  assert.equal(state().clients.length, 1);
  assert.equal(p().floors, 2);
  assert.throws(
    () => mutate(b, { action: "archive", projectId: pid, version: 0 }),
    /MISSING/,
  );
  assert.throws(
    () => mutate(s, { action: "archive", projectId: pid, version: 0 }),
    /CONFLICT/,
  );
  assert.equal(snapshot(b).version, 0);
  assert.throws(() =>
    mutate(s, {
      version: 1,
      action: "project",
      data: { width: -2 },
      client: { name: "No record" },
    }),
  );
  assert.equal(state().clients.length, 1);
  const item = save("boq", {
    category: "Material",
    name: "Cement",
    quantity: 50,
    rate: 365,
    unit: "bag",
  });
  save("terms", { tax: 18, discount: 250 });
  assert.equal(p().totals.estimate, 21240);
  assert.throws(
    () =>
      mutate(s, {
        action: "delete",
        id: item,
        projectId: pid,
        kind: "boq",
        version: state().version,
      }),
    /DISCOUNT/,
  );
  assert.equal(of(p(), "boq").length, 1);
  const materialId = save("material", {
    name: "Cement",
    unit: "bag",
    threshold: 5,
  });
  const purchase = save("movement", {
    materialId,
    type: "Purchase",
    quantity: 50,
    rate: 365,
  });
  save("movement", {
    materialId,
    type: "Purchase",
    quantity: 10,
    rate: 400,
    clientOwned: true,
  });
  save("movement", { materialId, type: "Consumption", quantity: 55 });
  assert.equal(p().totals.spent, 18250);
  assert.equal(p().totals.stock[0].left, 5);
  assert.equal(p().totals.stock[0].low, true);
  assert.throws(
    () => save("movement", { materialId, type: "Consumption", quantity: 6 }),
    /STOCK/,
  );
  assert.throws(
    () =>
      save(
        "movement",
        { materialId, type: "Purchase", quantity: 40, rate: 300 },
        purchase,
      ),
    /STOCK/,
  );
  assert.equal(p().totals.spent, 18250);
  const workerId = save("worker", {
    name: "Ramesh",
    role: "Mason",
    rate: 850,
    model: "Daily",
  });
  save("attendance", { workerId, status: "Half day" });
  save("wage", { workerId, type: "Advance", amount: 300 });
  assert.equal(payroll(p(), of(p(), "worker")[0]).balance, 125);
  save("expense", { category: "Transport", amount: 500 });
  save("payment", { method: "UPI", amount: 250000 });
  assert.equal(p().totals.pending, 1750000);
  assert.equal(p().totals.spent, 19050);
  save("task", {
    name: "Prepare",
    stage: "Site preparation",
    status: "Completed",
  });
  save("task", { name: "Plaster", stage: "Plaster", status: "Pending" });
  assert.equal(p().totals.progress, 50);
  save("progress", { stage: "Plaster", percent: 45 });
  assert.equal(p().totals.progress, 45);
  mutate(s, {
    action: "save",
    kind: "document",
    projectId: pid,
    version: state().version,
    data: { category: "BOQ", name: "Bill", date: today() },
    upload: {
      name: "bill.pdf",
      data: Buffer.from("%PDF-1.4").toString("base64"),
    },
  });
  const file = of(p(), "document")[0].file!;
  assert.equal(readFile(s, file.id).bytes.toString(), "%PDF-1.4");
  assert.throws(() => readFile(b, file.id), /MISSING/);
  assert.throws(() => snapshot(""), /AUTH/);
  assert.equal(snapshot(b).projects.length, 0);
  assert.ok(state().history.length > 10);
  const recovered = auth("recover", {
    ...credentials,
    recovery: code,
    password: "new-password-fortest",
  });
  assert.throws(() => snapshot(s), /AUTH/);
  assert.equal(snapshot(recovered.session).projects.length, 1);
  assert.throws(
    () => auth("recover", { ...credentials, recovery: code }),
    /LOGIN/,
  );
  logout(b);
  assert.throws(() => snapshot(b), /AUTH/);
});
