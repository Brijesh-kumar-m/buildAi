import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, round, today, type Change } from "../domain/model";
import { fromProject } from "../domain/plan";
import { candidates } from "../domain/layout";
import { takeoff, designValue } from "../domain/scope";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "ba-site-"));
process.env.BUILDAI_DEMO = "1";
test("Project design, client approval isolation, order receipt and audit", async () => {
  const { auth, snapshot, mutate, clientReview } = await import("../server/db");
  const session = auth("demo", {}).session,
    other = auth("demo", {}).session;
  const root = () => snapshot(session),
    project = () => root().projects[0];
  const run = (change: Omit<Change, "version">) =>
    mutate(session, {
      projectId: project().id,
      version: root().version,
      ...change,
    });
  const p = project(),
    model = candidates(fromProject(p))[0],
    prices = takeoff(model);
  assert.ok(prices.length > 5);
  const data = {
    date: today(),
    name: "Test",
    model,
    prices,
    finish: 1,
    rooms: {},
    notes: "PRIVATE",
  };
  const id = run({ action: "save", kind: "design", data });
  const actual = of(project(), "design")[0];
  assert.equal(designValue(actual), designValue({ prices }));
  const key = run({ action: "invite", id }),
    reply = { status: "Approved", signed: "Guest", notes: "ok" };
  const safe = clientReview({ key });
  assert.equal(safe.estimate, undefined);
  assert.equal(safe.paid, undefined);
  assert.equal(JSON.stringify(safe).includes("PRIVATE"), false);
  assert.throws(
    () =>
      mutate(other, {
        action: "invite",
        projectId: snapshot(other).projects[0].id,
        id,
        version: snapshot(other).version,
      }),
    /MISSING/,
  );
  assert.equal(clientReview({ key, reply }).status, "Approved");
  assert.throws(() => clientReview({ key, reply }), /CONFLICT/);
  const decision = of(project(), "decision")[0];
  assert.equal(decision.signed, "Guest");
  run({ action: "revoke", id: decision.id });
  assert.throws(() => clientReview({ key }), /MISSING/);
  run({ action: "priceDesign", id });
  assert.equal(project().totals.sub, round(p.totals.sub + designValue(actual)));
  assert.throws(() => run({ action: "priceDesign", id }), /DUPLICATE/);
  const m = p.totals.stock[0];
  const order = run({
    action: "save",
    kind: "order",
    data: {
      name: "Supply",
      quantity: 2,
      rate: 320,
      date: today(),
      due: today(3),
      materialId: m.id,
    },
  });
  assert.equal(project().totals.spent, p.totals.spent);
  run({ action: "receiveOrder", id: order });
  assert.equal(project().totals.spent, p.totals.spent + 640);
  assert.equal(
    project().totals.stock.find((e) => e.id === m.id)!.left,
    m.left + 2,
  );
  assert.throws(() => run({ action: "receiveOrder", id: order }), /DUPLICATE/);
  assert.equal(project().totals.spent, p.totals.spent + 640);
  const newId = mutate(session, {
    version: root().version,
    action: "project",
    data: { name: "Test project", width: 30, length: 50, clientId: p.clientId },
  });
  run({
    action: "schedule",
    projectId: newId,
    data: { start: today(), days: 5 },
  });
  const tasks = of(
    root().projects.find((x) => x.id === newId)!,
    "task",
  );
  assert.equal(tasks.length, 10);
  assert.equal(tasks[0].dependency, tasks[1].id);
});
