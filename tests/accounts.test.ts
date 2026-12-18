import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, today, type Change } from "../domain/model";
import {
  accounts,
  remaining,
  indiaNumber,
  updateText,
} from "../domain/accounts";
import { answer } from "../domain/assistant";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "ba-accounts-"));
process.env.BUILDAI_DEMO = "1";
test("Split receipts, credit, cash, stock, overpayment protection and privacy", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    p = () => root().projects[0],
    a = () => accounts(p());
  const run = (c: Omit<Change, "version">) =>
    mutate(s, { projectId: p().id, version: root().version, ...c });
  const initial = a(),
    mat = p().totals.stock[0],
    purchase = { materialId: mat.id, date: today(), quantity: 10, rate: 365 };
  const id = run({
    action: "save",
    kind: "order",
    data: { ...purchase, name: "SecretVendor", due: today(2) },
  });
  const receive = (quantity: number, paidNow: number) =>
    run({
      action: "receiveOrder",
      id,
      data: { quantity, paidNow, reference: "PRIVATE" },
    });
  assert.equal(initial.profit, undefined);
  assert.equal(a().commitments, 3650);
  assert.throws(() => receive(11, 0), /DELIVERY/);
  assert.throws(() => receive(4, 1461), /PAYABLE/);
  assert.equal(a().cash, initial.cash);
  const version = root().version;
  receive(4, 500);
  assert.throws(
    () =>
      mutate(s, {
        version,
        projectId: p().id,
        action: "receiveOrder",
        id,
        data: { quantity: 4 },
      }),
    /CONFLICT/,
  );
  assert.equal(remaining(of(p(), "order")[0]), 6);
  assert.equal(a().commitments, 2190);
  assert.equal(a().cash, initial.cash - 500);
  assert.equal(a().incurred, initial.incurred + 1460);
  assert.equal(a().supplierDue, 960);
  assert.match(answer(p(), "सप्लायर का उधार", true), /960/);
  assert.equal(
    p().totals.stock.find((x) => x.id === mat.id)!.left,
    mat.left + 4,
  );
  const m = a().bills.find((x) => x.purchase.orderRef === id)!.purchase;
  assert.throws(
    () =>
      run({
        action: "save",
        kind: "movement",
        id: m.id,
        data: { ...m, orderRef: undefined, rate: 1 },
      }),
    /INVALID/,
  );
  const payment = (amount: number, date = today(), purchaseId = m.id) => ({
    action: "save" as const,
    kind: "supplierPay" as const,
    data: { amount, purchaseId, date },
  });
  assert.throws(() => run(payment(10, today(-1))), /PAYABLE/);
  assert.throws(() => run(payment(961)), /PAYABLE/);
  assert.throws(() => run(payment(1, today(), mat.id)), /MISSING/);
  const other = auth("demo", {}).session,
    otherRoot = snapshot(other);
  assert.throws(
    () =>
      mutate(other, {
        version: otherRoot.version,
        projectId: otherRoot.projects[0].id,
        ...payment(100),
      }),
    /MISSING/,
  );
  run(payment(360));
  assert.equal(a().supplierDue, 600);
  run(payment(600));
  assert.equal(a().supplierDue, 0);
  assert.throws(() => run(payment(1)), /PAYABLE/);
  assert.equal(a().cash, initial.cash - 1460);
  receive(6, 0);
  assert.equal(a().supplierDue, 2190);
  assert.equal(a().cash, initial.cash - 1460);
  assert.equal(a().incurred, initial.incurred + 3650);
  assert.equal(a().commitments, 0);
  assert.throws(() => receive(1, 0), /DUPLICATE/);
  run({
    action: "save",
    kind: "forecast",
    data: { date: today(), remaining: 18000 },
  });
  assert.equal(a().profit, p().contractValue - initial.incurred - 3650 - 18000);
  assert.equal(accounts({ ...p(), contractValue: 0 }).profit, undefined);
  assert.equal(
    accounts({ ...p(), status: "Completed" }).profit,
    p().contractValue - initial.incurred - 3650,
  );
  for (const lang of [true, false])
    for (const mode of ["progress", "payment"] as const) {
      const body = updateText(p(), mode, lang);
      assert.ok(body.includes(p().name));
      assert.doesNotMatch(body, /SecretVendor|PRIVATE/);
    }
});
test("WhatsApp recipients support only complete Indian mobile numbers", () => {
  assert.equal(indiaNumber("+91 98765-43201"), "919876543201");
  for (const n of ["", "123", "1234567890", "9876543201?foo", "00919876543201"])
    assert.equal(indiaNumber(n), "");
});

test("Reuse excludes private rows and reschedules only confirmed pending work", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const { projectSchedule } = await import("../domain/schedule");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    source = root().projects[0];
  const target = mutate(s, {
    version: root().version,
    action: "project",
    data: {
      name: "New site",
      width: 30,
      length: 45,
      clientId: source.clientId,
    },
  });
  const p = () => root().projects.find((x) => x.id === target)!;
  const run = (c: Omit<Change, "version">) =>
    mutate(s, { projectId: target, version: root().version, ...c });
  const foreign = auth("demo", {}).session;
  const template = (id: string) =>
    run({ action: "template", id, data: { start: today(-40) } });
  assert.throws(() => template(snapshot(foreign).projects[0].id), /MISSING/);
  template(source.id);
  assert.throws(() => template(source.id), /DUPLICATE/);
  assert.equal(p().totals.spent, 0);
  assert.equal(p().totals.received, 0);
  assert.equal(p().totals.stock[0].left, 0);
  assert.equal(p().totals.sub, source.totals.sub);
  assert.ok(
    p().rows.every(
      (r) =>
        ["boq", "material", "task"].includes(r.kind) && !r.notes && !r.file,
    ),
  );
  assert.ok(
    of(p(), "task").every((t) => !t.assignee && t.status === "Pending"),
  );
  const t = of(p(), "task")[0];
  run({
    action: "save",
    kind: "task",
    data: {
      name: "Dependent",
      stage: "Finish",
      date: today(-2),
      due: today(-1),
      status: "Pending",
      dependency: t.id,
    },
  });
  const a = projectSchedule(p());
  assert.equal(a.changes.length, 3);
  assert.equal(a.blocked.length, 1);
  const retime = (changes: typeof a.changes) =>
    run({ action: "retime", data: { asOf: today(), changes } });
  assert.throws(() => retime(a.changes.slice(1)), /CONFLICT/);
  retime(a.changes);
  const jobs = of(p(), "task"),
    parent = jobs.find((j) => j.id === t.id)!,
    child = jobs.find((j) => j.name === "Dependent")!;
  assert.ok(child.date > (parent.due || parent.date));
  assert.equal(projectSchedule(p()).changes.length, 0);
});
test("OCR avoids unrelated amounts and flags ambiguous totals", async () => {
  const { readLines } = await import("../server/bill");
  assert.deepEqual(
    readLines([
      "Phone 9000000000",
      "Invoice No: B-6",
      "Total: 300",
      "Grand Total INR 1,20,400.05",
      "Date: 29/2/2024",
    ]),
    { reference: "B-6", date: "2024-02-29", amount: 120400.05 },
  );
  assert.deepEqual(
    readLines(["Date: 31-02-2025", "GST 2000", "Total: 200", "Total: 500"]),
    { date: "", reference: "", amount: undefined },
  );
  assert.equal(
    readLines(["Bill No 2024", "Subtotal 190", "Total 3,42"]).amount,
    undefined,
  );
});
test("Closed registration still allows sign-in for existing owners", async () => {
  const { auth, snapshot } = await import("../server/db");
  const account = {
    org: "Demo",
    email: "owner@test.example",
    name: "Owner",
    password: "owner-example-password",
  };
  auth("register", account);
  process.env.BUILDAI_REGISTRATION = "closed";
  try {
    assert.throws(
      () => auth("register", { ...account, email: "second@test.example" }),
      /CLOSED/,
    );
    assert.equal(
      snapshot(auth("login", account).session).user.name,
      account.name,
    );
  } finally {
    delete process.env.BUILDAI_REGISTRATION;
  }
});
