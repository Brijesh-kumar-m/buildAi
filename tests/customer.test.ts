import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, today, type Change } from "../domain/model";
import { candidates } from "../domain/layout";
import { fromProject } from "../domain/plan";
import { takeoff } from "../domain/scope";

process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "ba-customer-"));
process.env.BUILDAI_DEMO = "1";
test("Customer access follows one project, selected files and drawing, logout, renewal and archive", async () => {
  const { auth, mutate, snapshot, db } = await import("../server/db");
  const {
    manage,
    signIn,
    endSession,
    customerView,
    customerFile,
    customerReply,
  } = await import("../server/customer");
  const s = auth("demo", {}).session,
    other = auth("demo", {}).session;
  const root = () => snapshot(s),
    p = () => root().projects[0],
    project = p().id;
  const run = (change: Omit<Change, "version">) =>
    mutate(s, { version: root().version, projectId: project, ...change });
  const model = candidates(fromProject(p()))[0],
    prices = takeoff(model);
  const drawing = run({
    action: "save",
    kind: "design",
    data: {
      date: today(),
      name: "Review",
      model,
      prices,
      finish: 1,
      rooms: {},
      notes: "PRIVATE",
    },
  });
  run({
    action: "save",
    kind: "document",
    data: { name: "Bill", date: today(), category: "BOQ" },
    upload: {
      name: "bill.pdf",
      data: Buffer.from("%PDF-test").toString("base64"),
    },
  });
  const file = of(p(), "document").find((r) => r.name === "Bill")!.file!.id;
  const settings = { drawing, money: false, files: [] };
  const read = () => manage(s, { op: "read", project });
  const issue = () =>
    manage(s, { op: "issue", project, settings, revision: read().revision });
  assert.throws(() => manage(other, { op: "read", project }), /MISSING/);
  const a = issue(),
    credentials = { login: a.login, code: a.code, password: "Check-001" };
  assert.ok(!read().code);
  const token = signIn(credentials, true);
  assert.throws(() => signIn(credentials, true), /LOGIN/);
  assert.throws(
    () => signIn({ ...credentials, password: "Wrong-001" }, false),
    /LOGIN/,
  );
  assert.throws(() => snapshot(token), /AUTH/);
  assert.throws(() => customerView(s), /AUTH/);
  const view = customerView(token);
  assert.equal(view.money, undefined);
  assert.equal(view.drawing?.estimate, undefined);
  assert.equal(view.files.length, 0);
  assert.equal(view.drawing?.id, drawing);
  assert.ok(!JSON.stringify(view).includes("PRIVATE"));
  assert.throws(() => customerFile(token, file), /MISSING/);
  assert.throws(
    () => customerReply(token, { login: "other", text: "test" }),
    /AUTH/,
  );
  const decision = {
    login: a.login,
    text: "Looks good",
    decision: "Approved",
    drawing,
  };
  customerReply(token, decision);
  assert.throws(() => customerReply(token, decision), /CONFLICT/);
  assert.equal(read().notes[0].text, decision.text);
  const edit = manage(s, {
    op: "edit",
    project,
    revision: read().revision,
    settings: { drawing, money: true, files: [file] },
  });
  assert.ok(customerView(token).money);
  assert.equal(customerFile(token, file).bytes.toString(), "%PDF-test");
  manage(s, { op: "edit", project, revision: edit.revision, settings });
  assert.throws(() => customerFile(token, file), /MISSING/);
  endSession(token);
  assert.throws(() => customerView(token), /AUTH/);
  const token2 = signIn(credentials, false);
  manage(s, { project, op: "close", revision: read().revision });
  assert.throws(() => customerView(token2), /AUTH/);
  const next = issue(),
    c = { ...credentials, login: next.login, code: next.code };
  db()
    .prepare("UPDATE customer_access SET expires=0 WHERE login=?")
    .run(c.login!);
  assert.throws(() => signIn(c, true), /LOGIN/);
  const active = issue(),
    token3 = signIn({ ...c, login: active.login, code: active.code }, true);
  assert.equal(customerView(token3).notes.length, 0);
  run({ action: "archive" });
  run({ action: "archive" });
  assert.throws(() => customerView(token3), /AUTH/);
});
test("Opt-in recommendation excludes private records, accepts consent and respects owner isolation and revocation", async () => {
  const { auth } = await import("../server/db");
  const { business, visit, cardImage, enquirySummary } = await import("../server/recommend");
  const s = auth("demo", {}).session,
    other = auth("demo", {}).session;
  const info = { name: "Builder", area: "Town", phone: "", work: "Homes" };
  const lead = { ...info, phone: "9876543201", name: "Example", consent: true };
  assert.equal((await business(s, { op: "read" })).card.link, undefined);
  const { card } = await business(s, {
    op: "publish",
    info,
    consent: true,
    remove: false,
    photo: readFileSync("public/gupta.jpg").toString("base64"),
  });
  const link = card.link!;
  assert.deepEqual(visit({ link }), { ...info, link, photo: true });
  assert.ok(cardImage(link).length > 0);
  assert.throws(() => visit({ link, lead: { ...lead, consent: false } }));
  visit({ link, lead });
  visit({ link, lead });
  assert.deepEqual(enquirySummary(s), { published:true, count:1 });
  assert.deepEqual(enquirySummary(other), { published:false, count:0 });
  assert.throws(() => enquirySummary(""), /AUTH/);
  const { leads } = await business(s, { op: "read" });
  assert.equal(leads.length, 1);
  assert.equal((await business(other, { op: "read" })).leads.length, 0);
  const win = { op: "update", id: leads[0].id, status: "won" };
  await assert.rejects(business(other, win), /MISSING/);
  assert.equal((await business(s, win)).leads[0].status, "won");
  await business(s, { op: "hide" });
  assert.throws(() => visit({ link }), /MISSING/);
  assert.throws(() => cardImage(link), /MISSING/);
});
test("Multiple choices stay project-scoped. Exactly one current approval survives reload and later saves", async () => {
  const { auth, snapshot, mutate } = await import("../server/db");
  const { manage, signIn, customerView, customerReply, selectedFor } =
    await import("../server/customer");
  const s = auth("demo", {}).session,
    other = auth("demo", {}).session;
  const root = () => snapshot(s),
    p = () => root().projects[0],
    project = p().id;
  const models = candidates(fromProject(p()));
  const save = () =>
    mutate(s, {
      version: root().version,
      action: "saveSet",
      projectId: project,
      data: { models: models.slice(0, 2) },
    });
  assert.throws(() =>
    mutate(s, {
      version: root().version,
      action: "saveSet",
      projectId: project,
      data: { models },
    }),
  );
  mutate(s, {
    version: root().version,
    action: "saveSet",
    projectId: project,
    data: { models: [models[2]] },
  });
  save();
  save();
  const plans = of(p(), "plan");
  assert.equal(plans.length, 3);
  const [a, b, hidden] = plans;
  const settings = { drawing: a.id, others: [b.id], money: false, files: [] };
  const issue = { op: "issue", settings, project, revision: "" };
  assert.throws(
    () => manage(s, { ...issue, settings: { ...settings, others: [a.id] } }),
    /INVALID/,
  );
  const wrong = root().projects[1];
  const foreign = mutate(s, {
    action: "saveSet",
    version: root().version,
    projectId: wrong.id,
    data: { models: models.slice(0, 2) },
  });
  assert.throws(
    () => manage(s, { ...issue, settings: { ...settings, others: [foreign] } }),
    /MISSING/,
  );
  const account = manage(s, issue);
  const token = signIn(
    { login: account.login, code: account.code, password: "Test-0123" },
    true,
  );
  const home = () => customerView(token);
  assert.deepEqual(
    home().options?.map((d) => d.id),
    [a.id, b.id],
  );
  assert.equal(home().money, undefined);
  const v = {
    decision: "Approved",
    login: account.login,
    revision: home().revision,
    text: "Approved",
    drawing: b.id,
  };
  assert.throws(
    () => customerReply(token, { ...v, drawing: hidden.id }),
    /CONFLICT/,
  );
  const edit = manage(s, {
    project,
    op: "edit",
    settings: { ...settings, money: true },
    revision: home().revision,
  });
  assert.throws(() => customerReply(token, v), /CONFLICT/);
  customerReply(token, { ...v, revision: edit.revision });
  assert.equal(home().drawing?.id, b.id);
  assert.deepEqual(home().drawing?.model, b.model);
  assert.throws(
    () =>
      customerReply(token, { ...v, revision: home().revision, drawing: a.id }),
    /CONFLICT/,
  );
  assert.equal(p().approvedId, b.id);
  assert.equal(selectedFor(s, project).approvedId, b.id);
  assert.throws(() => selectedFor(other, project), /MISSING/);
  assert.equal(root().learning?.count, 1);
  assert.ok(root().learning?.weights.some((w) => w !== 0));
  assert.equal(snapshot(other).learning?.count, 0);
  mutate(s, {
    version: root().version,
    projectId: project,
    action: "save",
    kind: "plan",
    data: { model: hidden.model, date: today(), name: "Further draft" },
  });
  assert.equal(p().approvedId, b.id);
});
