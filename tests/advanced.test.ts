import { journal } from "../domain/office";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { of, today, type Change } from "../domain/model";
import { fromProject, geometry, box } from "../domain/plan";
import { study, canWalk } from "../domain/study";
import { candidates } from "../domain/layout";
import { commands, gst, reconcile, ledger } from "../domain/office";
import { accounts } from "../domain/accounts";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "advanced-"));
process.env.BUILDAI_DEMO = "1";
test("Assignment boundaries and engineering review are enforced at write time", async () => {
  const { auth, snapshot, mutate, teamAdmin, crewLogin, crewWrite, crewView } =
    await import("../server/db");
  const owner = auth("demo", {}).session,
    root = () => snapshot(owner),
    [p, q, third] = root().projects;
  const create = (role: string) => {
    const m = teamAdmin(owner, {
      op: "create",
      name: "Member " + role,
      role,
      project: p.id,
    });
    return {
      id: m.members[0].id,
      key: crewLogin({
        login: m.login,
        password: m.pass,
        next: "new-test-password",
      }),
    };
  };
  const sup = create("supervisor"),
    eng = create("engineer");
  const assign = (sites: string[]) =>
    teamAdmin(owner, { op: "assign", id: sup.id, sites });
  assert.throws(() => crewView(sup.key, q.id), /AUTH/);
  assign([p.id, q.id]);
  assert.equal(crewView(sup.key, q.id).sites.length, 2);
  assert.throws(() => crewView(sup.key, third.id), /AUTH/);
  const write = (key: string, siteId: string, data: object) =>
    crewWrite(key, { version: root().version, day: today(), siteId, ...data });
  const note = { op: "note", topic: "work", name: "Roof" };
  write(sup.key, q.id, note);
  assign([p.id]);
  assert.throws(() => write(sup.key, q.id, note), /AUTH/);
  assert.throws(() => write(eng.key, p.id, note));
  const drawing = mutate(owner, {
    action: "save",
    kind: "plan",
    version: root().version,
    projectId: p.id,
    data: { model: candidates(fromProject(p))[0], name: "V1", date: today() },
  });
  const view = crewView(eng.key);
  assert.equal(view.drawings[0].id, drawing);
  assert.equal(view.stock.length + view.tasks.length + view.workers.length, 0);
  const review = {
    op: "review",
    drawing,
    decision: "Approved",
    notes: "Reviewed concept",
  };
  write(eng.key, p.id, review);
  assert.equal(of(root().projects[0], "technical")[0].engineer, eng.id);
  assert.throws(
    () =>
      mutate(owner, {
        action: "save",
        kind: "technical",
        version: root().version,
        projectId: p.id,
        data: review,
      }),
    /AUTH/,
  );
});
test("Speech batches roll back, tax totals reconcile and repeated statement lines stay ambiguous", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    p = () => root().projects[0];
  const run = (c: Omit<Change, "version">) =>
    mutate(s, { version: root().version, projectId: p().id, ...c });
  const entries = commands(p(), "500 खर्च और 2357 मिले");
  assert.equal(entries.length, 2);
  const spoken = commands(p(),"पाँच सौ खर्च और दो हजार पाँच सौ मिले\nरमेश हाज़िर");
  assert.deepEqual(spoken.map(x=>x.kind==="attendance"?x.status:x.amount),[500,2500,"Present"]);
  for(const invalid of ["रमेश हाज़िर और रमेश आधी दिहाड़ी", "500 खर्च और 1500 UPI मिले","500 खर्च\n२३०० बैंक से मिले","500 खर्च और 300 नहीं मिले", "500 खर्च और -100 मिले", "500 खर्च और ".repeat(8)+"200 मिले"])
    assert.deepEqual(commands(p(),invalid),[]);
  assert.deepEqual(commands(p(), "500 खर्च और कल 500 मिले"), []);
  const start = accounts(p()).cash;
  const cashFlow = () =>
    journal(p()).reduce(
      (n, x) =>
        n +
        (x.debit === "नकद और बैंक"
          ? x.amount
          : x.credit === "नकद और बैंक"
            ? -x.amount
            : 0),
      0,
    );
  assert.equal(cashFlow(), start);
  run({ action: "voiceBatch", data: { entries } });
  assert.equal(ledger(p()).at(-1)?.balance, start + 1857);
  const invalid = {
    kind: "attendance",
    workerId: crypto.randomUUID(),
    status: "Present",
  };
  assert.throws(() =>
    run({ action: "voiceBatch", data: { entries: [...entries, invalid] } }),
  );
  assert.equal(accounts(p()).cash, start + 1857);
  assert.equal(cashFlow(), start + 1857);
  const r = today() + ",2357";
  assert.match(reconcile(p(), r)[0], /संभावित/);
  assert.match(reconcile(p(), r + "\n" + r)[0], /जाँचें/);
  assert.deepEqual(gst(118, 18), { base: 100, cgst: 9, sgst: 9, igst: 0 });
  assert.equal(gst(118, 18, true).igst, 18);
});
test("Tapered plots use the narrow edge, budgets and windows derive from actual geometry", async () => {
  const { auth, snapshot } = await import("../server/db");
  const p = snapshot(auth("demo", {}).session).projects[0],
    brief = { ...fromProject(p), width: 34, depth: 55, taper: 4 };
  const m = candidates(brief)[0];
  assert.ok(m);
  assert.equal(box(brief).x, brief.left + 2);
  assert.ok(!geometry(m));
  assert.ok(!canWalk(m, 0, -1, 2));
  const a = study({ ...p, budget: 100 }, m);
  assert.ok(a.gap > 0 && a.lit <= a.total);
  assert.ok(a.score < study({ ...p, budget: a.cost }, m).score);
});
test("Handovers can be withdrawn, demo images never leave the server", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const { manage, signIn, customerView } = await import("../server/customer");
  const { inspectImage } = await import("../server/vision");
  const s = auth("demo", {}).session,
    root = () => snapshot(s),
    project = root().projects[0].id;
  const revision = manage(s, { op: "read", project }).revision;
  const a = manage(s, {
    op: "issue",
    project,
    settings: { drawing: "", money: false, files: [] },
    revision,
  });
  const key = signIn(
    { login: a.login, code: a.code, password: "Check-001" },
    true,
  );
  const hand = (active: boolean) =>
    mutate(s, {
      version: root().version,
      action: "save",
      kind: "handover",
      projectId: project,
      data: {
        date: today(),
        active,
        name: "Keys",
        notes: "3 keys",
        recipient: crypto.randomUUID(),
      },
    });
  hand(true);
  assert.equal(customerView(key).handover?.notes, "3 keys");
  hand(false);
  assert.equal(customerView(key).handover, undefined);
  const input = {
    kind: "bill",
    projectId: project,
    image: "YQ==",
    consent: true,
  };
  assert.deepEqual(await inspectImage(s, input), { unavailable: true });
  await assert.rejects(inspectImage(s, { ...input, consent: false }));
});
test("Vision integration sends only the selected JPEG and separates site and bill fields", async () => {
  const { db, auth, requireUser, snapshot } = await import("../server/db");
  const { inspectImage } = await import("../server/vision");
  const sharp = (await import("sharp")).default;
  const s = auth("demo", {}).session,
    p = snapshot(s).projects[0];
  db().prepare("UPDATE orgs SET demo=0 WHERE id=?").run(requireUser(s).org);
  const prev = global.fetch,
    key = process.env.BUILDAI_GEMINI_KEY;
  try {
    process.env.BUILDAI_GEMINI_KEY = "mock";
    const image = (
      await sharp({
        create: { width: 16, height: 16, channels: 3, background: "white" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
    const base = { image, projectId: p.id, consent: true };
    global.fetch = async (_, init) => {
      const body = String(init?.body);
      assert.ok(!body.includes(p.id) && !body.includes(p.name));
      assert.equal(
        JSON.parse(body).contents[0].parts[1].inlineData.mimeType,
        "image/jpeg",
      );
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summary: "जाँच",
                    amount: 875,
                    stage: "Plaster",
                  }),
                },
              ],
            },
          },
        ],
      });
    };
    assert.deepEqual(await inspectImage(s, { ...base, kind: "bill" }), {
      summary: "जाँच",
      amount: 875,
      stage: null,
    });
    assert.deepEqual(await inspectImage(s, { ...base, kind: "site" }), {
      summary: "जाँच",
      amount: null,
      stage: "Plaster",
    });
  } finally {
    global.fetch = prev;
    if (key === undefined) delete process.env.BUILDAI_GEMINI_KEY;
    else process.env.BUILDAI_GEMINI_KEY = key;
  }
});
