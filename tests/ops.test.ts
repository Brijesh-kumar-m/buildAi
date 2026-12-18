import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, today, payroll, type Change } from "../domain/model";
import { warehouse, usage } from "../domain/inventory";
import { accounts } from "../domain/accounts";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "ba-ops-"));
process.env.BUILDAI_DEMO = "1";
test("Warehouse balances are atomic and scoped, waste does not double-count expenses", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    p = () => root().projects[0];
  const run = (c: Omit<Change, "version">) =>
    mutate(s, { projectId: p().id, version: root().version, ...c });
  const mat = of(p(), "material")[0],
    base = usage(p(), mat.id),
    cost = p().totals.spent;
  const move = (type: string, quantity: number, own = true) =>
    run({
      action: "storeMove",
      kind: "movement",
      data: { type, quantity, materialId: mat.id, own },
    });
  const row = {
    materialId: mat.id,
    date: today(),
    quantity: 1,
    notes: "Broken",
  };
  assert.throws(() => move("To warehouse", 1, false));
  assert.throws(() => move("To warehouse", base.left + 1), /STOCK/);
  assert.throws(
    () =>
      run({
        action: "save",
        kind: "movement",
        data: { ...row, type: "To warehouse" },
      }),
    /INVALID/,
  );
  run({
    action: "save",
    kind: "movement",
    data: { ...row, type: "Receipt", quantity: 5 },
  });
  const id = move("To warehouse", 3);
  assert.throws(
    () =>
      run({
        action: "save",
        kind: "movement",
        id,
        data: { ...row, type: "Receipt" },
      }),
    /INVALID/,
  );
  assert.equal(warehouse(root().projects, mat), 3);
  assert.equal(warehouse(snapshot(auth("demo", {}).session).projects, mat), 0);
  assert.throws(() => move("From warehouse", 4), /STOCK/);
  move("From warehouse", 1);
  run({ action: "save", kind: "movement", data: { ...row, type: "Wastage" } });
  run({
    action: "save",
    kind: "movement",
    data: { ...row, type: "Consumption" },
  });
  const now = usage(p(), mat.id);
  assert.equal(now.waste, base.waste + 1);
  assert.equal(now.week, base.week + 1);
  assert.equal(now.left, base.left + 1);
  assert.equal(warehouse(root().projects, mat), 2);
  assert.equal(p().totals.spent, cost);
});
test("Subcontracts distinguish earned amounts, advance, deduction and cash", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    p = () => root().projects[0],
    a = () => accounts(p());
  const run = (c: Omit<Change, "version">) =>
    mutate(s, { projectId: p().id, version: root().version, ...c });
  const start = a(),
    workerId = run({
      action: "save",
      kind: "worker",
      data: {
        name: "Prem",
        role: "Subcontractor",
        work: "Paint",
        model: "Contract",
        date: today(),
        rate: 5000,
      },
    });
  const add = (type: string, amount: number, notes = "") =>
    run({
      action: "save",
      kind: "wage",
      data: { workerId, date: today(), type, amount, notes },
    });
  assert.equal(a().commitments, start.commitments + 5000);
  add("Advance", 1000);
  assert.equal(a().incurred, start.incurred);
  assert.throws(() => add("Deduction", 1, "reason"), /SETTLEMENT/);
  add("Work approved", 3000);
  assert.throws(() => add("Work approved", 2001), /SETTLEMENT/);
  assert.throws(() => add("Deduction", 200), /SETTLEMENT/);
  add("Deduction", 200, "repair");
  add("Wage", 1500);
  assert.throws(() => add("Wage", 2301), /SETTLEMENT/);
  assert.equal(a().incurred, start.incurred + 2800);
  assert.equal(a().cash, start.cash - 2500);
  assert.equal(a().commitments, start.commitments + 2000);
  assert.equal(
    payroll(
      p(),
      of(p(), "worker").find((w) => w.id === workerId)!,
    ).balance,
    300,
  );
});
