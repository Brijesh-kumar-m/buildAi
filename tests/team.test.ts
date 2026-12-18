import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, today } from "../domain/model";
import { fromProject, geometry, review, area } from "../domain/plan";
import { candidates } from "../domain/layout";
import { optimise } from "../domain/optimise";
import { examples } from "../server/demo";
import { makeBuilding, stackGap, type Hit } from "../components/ModelParts";
import { InstancedMesh, Matrix4 } from "three";
process.env.BUILDAI_DEMO = "1";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "crew-"));
test("Crew activation, role/site isolation, no financial records, audit, revoke and reset", async () => {
  const { auth, snapshot, teamAdmin, crewLogin, crewView, crewWrite, mutate } =
    await import("../server/db");
  const owner = auth("demo", {}).session,
    other = auth("demo", {}).session;
  const project = () => snapshot(owner).projects[0],
    p = project();
  const create = (role: string) =>
    teamAdmin(owner, {
      op: "create",
      role,
      name: "A " + role,
      project: p.id,
    }) as { pass: string; login: string; members: { id: string }[] };
  assert.throws(
    () =>
      teamAdmin(other, {
        op: "create",
        role: "staff",
        name: "Thakur",
        project: p.id,
      }),
    /MISSING/,
  );
  const a = create("staff"),
    b = create("supervisor");
  const login = (c: typeof a) =>
    crewLogin({ login: c.login, password: c.pass, next: "new-test-password" });
  assert.throws(
    () => crewLogin({ login: a.login, password: a.pass }),
    /NEW_PASSWORD/,
  );
  const staff = login(a),
    supervisor = login(b);
  assert.throws(() => login(a), /LOGIN/);
  assert.throws(() => snapshot(staff), /AUTH/);
  assert.throws(() => teamAdmin(supervisor, { op: "list" }), /AUTH/);
  assert.throws(() => crewView(owner), /AUTH/);
  assert.equal(crewView(staff).stock.length, 0);
  const initial = crewView(supervisor);
  assert.equal(initial.site, p.name);
  assert.ok(
    !/"(phone|rate|amount|client|totals|org|email)"/.test(
      JSON.stringify(initial),
    ),
  );
  const write = (k: string, data: object) =>
    crewWrite(k, { day: today(), version: crewView(k).version, ...data });
  const stock = {
    op: "stock",
    id: initial.stock[0].id,
    type: "Consumption",
    quantity: 2,
  };
  assert.throws(() => write(staff, stock), /AUTH/);
  assert.throws(
    () =>
      write(supervisor, {
        ...stock,
        id: snapshot(owner).projects[1].totals.stock[0].id,
      }),
    /MISSING/,
  );
  assert.throws(() =>
    write(supervisor, { op: "save", kind: "payment", amount: 200 }),
  );
  write(staff, {
    op: "note",
    name: "नल टपक रहा है",
    topic: "issue",
    projectId: snapshot(owner).projects[1].id,
  });
  assert.equal(of(project(), "log")[0].owner, "A staff");
  assert.throws(
    () => write(supervisor, { ...stock, version: initial.version }),
    /CONFLICT/,
  );
  write(supervisor, stock);
  assert.equal(crewView(supervisor).stock[0].left, initial.stock[0].left - 2);
  const mark = { op: "mark", id: initial.workers[0].id, status: "Present" };
  write(supervisor, mark);
  assert.throws(() => write(supervisor, mark), /MARKED/);
  const task = initial.tasks[0];
  write(staff, { op: "task", id: task.id, status: "Completed" });
  assert.equal(
    crewView(staff).tasks.find((x) => x.id === task.id)?.status,
    "Completed",
  );
  assert.ok(snapshot(owner).history.some((r) => r.actor === "A supervisor"));
  assert.throws(
    () => teamAdmin(other, { op: "revoke", id: a.members[0].id }),
    /MISSING/,
  );
  teamAdmin(owner, { op: "revoke", id: a.members[0].id });
  assert.throws(() => crewView(staff), /AUTH/);
  teamAdmin(owner, { op: "reset", id: b.members[0].id });
  assert.throws(() => crewView(supervisor), /AUTH/);
  assert.throws(
    () => crewLogin({ login: b.login, password: "new-test-password" }),
    /LOGIN/,
  );
  mutate(owner, {
    action: "archive",
    projectId: p.id,
    version: snapshot(owner).version,
  });
});
test("WhatsApp due net of receipts, consent, time window, no repeat or sending to changed phone", async () => {
  const { auth, mutate, snapshot } = await import("../server/db");
  const { reminders, runReminders } = await import("../server/reminders");
  const real = Date.now,
    network = global.fetch;
  let time = Date.UTC(2026, 1, 2, 3);
  Date.now = () => time;
  try {
    Object.assign(process.env, {
      WA_ENABLED: "1",
      WA_ACCESS_TOKEN: "fake",
      WA_PHONE_ID: "12345",
      WA_TEMPLATE: "test_reminder",
      WA_GRAPH_VERSION: "v23.0",
    });
    const owner = auth("register", {
      name: "Test",
      org: "Test owner",
      email: "office@example.test",
      password: "example-only",
    }).session;
    const run = (q: object) =>
      mutate(owner, { version: snapshot(owner).version, ...q });
    const project = run({
      action: "project",
      client: { name: "Client", phone: "9876543210" },
      data: { name: "Test site", width: 20, length: 50, contractValue: 15000 },
    });
    const client = snapshot(owner).projects[0].clientId;
    const enable = {
      project,
      client,
      phone: "919876543210",
      enabled: true,
      consent: true,
    };
    const save = (kind: string, data: object) =>
      run({
        action: "save",
        projectId: project,
        kind,
        data: { date: today(), ...data },
      });
    save("invoice", { name: "first", amount: 5800, due: today() });
    save("invoice", { name: "second", amount: 5000, due: today(9) });
    save("payment", { method: "Cash", amount: 300 });
    const calls: string[] = [];
    global.fetch = async (url, init) => {
      calls.push(String(init?.body));
      return Response.json({ messages: [{ id: "mock-id" }] });
    };
    assert.throws(
      () => reminders(owner, { ...enable, consent: false }),
      /INVALID/,
    );
    const demo = auth("demo", {}).session;
    assert.equal(
      reminders(demo, { project: snapshot(demo).projects[0].id }).ready,
      false,
    );
    assert.equal(reminders(owner, enable).amount, 5500);
    await runReminders();
    assert.equal(calls.length, 0);
    time += 3 * 3600000;
    reminders(owner, { project, enabled: false });
    await runReminders();
    assert.equal(calls.length, 0);
    reminders(owner, enable);
    await Promise.all([runReminders(), runReminders()]);
    await runReminders();
    assert.equal(calls.length, 1);
    const body = JSON.parse(calls[0]);
    assert.equal(body.to, enable.phone);
    assert.equal(body.template.components[0].parameters[0].text, "5500.00");
    assert.equal(reminders(owner, { project }).history[0].status, "accepted");
    save("payment", { method: "Cash", amount: 10500 });
    time += 10 * 86400000;
    await runReminders();
    assert.equal(calls.length, 1);
    run({
      action: "client",
      id: client,
      data: { name: "Client", phone: "9876543211" },
    });
    assert.equal(reminders(owner, { project }).enabled, false);
  } finally {
    global.fetch = network;
    Date.now = real;
    delete process.env.WA_ENABLED;
  }
});
test("Layout search preserves footprint, brief, doors, access and exploded 3D storeys", () => {
  const seeds = candidates(fromProject(examples().projects[0])).slice(0, 2);
  assert.equal(seeds.length, 2);
  const results = seeds.map((seed) => optimise(seed, "bed"));
  assert.ok(results.some((x) => x.changes.length));
  for (const [i, x] of results.entries()) {
    assert.equal(geometry(x.model), "");
    assert.equal(review(x.model).length, 0);
    assert.deepEqual(x.model.brief, seeds[i].brief);
    assert.deepEqual(x.model.floors.map(area), seeds[i].floors.map(area));
    const m = x.model;
    const view = makeBuilding(m, {
      floor: 0,
      outside: false,
      furniture: true,
      finish: 1,
      tall: false,
      stack: true,
    });
    const levels = new Set<number>();
    for (const item of view.children) {
      const mesh = item as InstancedMesh;
      (mesh.userData.hits as (Hit | undefined)[]).forEach((h, k) => {
        if (h?.part !== "floor") return;
        levels.add(h.floor);
        const matrix = new Matrix4();
        mesh.getMatrixAt(k, matrix);
        assert.ok(Math.abs(matrix.elements[13] - h.floor * stackGap(m)) < 3);
      });
    }
    assert.equal(levels.size, m.floors.length);
  }
});
test("Practice and live checks share eligibility and amount format", async () => {
  const { eligibility, paymentPreview } = await import("../domain/reminder");
  const eligible = {
    consent: true,
    amount: 5500,
    day: today(),
    cycle: today(),
    recent: false,
    duplicate: false,
    held: false,
    hour: 10,
  };
  assert.equal(eligibility(eligible), "ready");
  assert.equal(eligibility({ ...eligible, amount: 0 }), "paid");
  assert.equal(eligibility({ ...eligible, held: true }), "hold");
  assert.equal(eligibility({ ...eligible, cycle: today(1) }), "future");
  assert.equal(eligibility({ ...eligible, consent: false }), "consent");
  assert.equal(eligibility({ ...eligible, hour: 18 }), "later");
  assert.equal(eligibility({ ...eligible, recent: true }), "recent");
  assert.equal(eligibility({ ...eligible, duplicate: true }), "duplicate");
  assert.ok(paymentPreview(5500).includes("₹5500.00"));
});
