import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fromProject } from "../domain/plan";
import { draftSite } from "../domain/inspection";
import { activeRelease, finalChecks } from "../domain/release";
import { of, today } from "../domain/model";
import { candidates } from "../domain/layout";
process.env.BUILDAI_DATA = mkdtempSync(join(tmpdir(), "engineer-release-"));
process.env.BUILDAI_DEMO = "1";
test("Construction release is engineer-only, version-specific, attached to signed evidence and reversible", async () => {
  const {
    auth,
    snapshot,
    mutate,
    crewLogin,
    crewWrite,
    crewView,
    teamAdmin,
    readFile,
  } = await import("../server/db");
  const owner = auth("demo", {}).session,
    snapshotNow = () => snapshot(owner),
    project = () => snapshotNow().projects[0];
  const create = (role: string, projectId = project().id) => {
    const info = teamAdmin(owner, {
      op: "create",
      role,
      project: projectId,
      name: "Test " + role,
    });
    return crewLogin({
      login: info.login,
      password: info.pass,
      next: "temporary-password-144",
    });
  };
  const engineer = create("engineer"),
    supervisor = create("supervisor"),
    another = create("engineer", snapshotNow().projects[1].id);
  const model = candidates(fromProject(project()))[0];
  const save = () =>
    mutate(owner, {
      action: "save",
      kind: "plan",
      projectId: project().id,
      version: snapshotNow().version,
      data: { name: "Test", date: today(), model },
    });
  const empty = crewView(engineer);
  assert.equal(empty.drawings.length, 0);
  assert.equal(empty.samplePlan?.brief.width, model.brief.width);
  assert.equal(crewView(supervisor).samplePlan, undefined);
  const first = save();
  assert.equal(crewView(engineer).samplePlan, undefined);
  assert.equal(crewView(engineer).drawings[0].id, first);
  const base = {
    op: "release",
    drawing: first,
    revision: 1,
    decision: "Approved",
    notes: "Sample only",
    registration: "TEST-01",
    permit: "Mock reference",
    drawingRef: "Sheet A-1",
    measured: "yes",
    structure: "yes",
    services: "yes",
    local: "yes",
    signed: "yes",
    upload: {
      name: "example.pdf",
      data: Buffer.from("%PDF-1.4\n% demo fixture\n%%EOF").toString("base64"),
    },
  };
  const write = (data: object, actor = engineer) =>
    crewWrite(actor, {
      day: today(),
      version: snapshotNow().version,
      siteId: project().id,
      ...data,
    });
  assert.throws(() => write(base), /PLAN/);
  model.brief.site = draftSite(model);
  Object.assign(model.brief.site, {
    surveyed: true,
    rules: {
      authority: "Test office",
      source: "Test rule",
      date: today(),
      height: 3,
    },
  });
  assert.ok(finalChecks(model).blocked.length);
  model.brief.site.rules.height = 40;
  const drawing = save();
  const final = { ...base, drawing, revision: 2 };
  assert.throws(() => write(final, another), /AUTH/);
  assert.throws(() => write(final, supervisor));
  assert.throws(() => write({ ...final, day: "2021-03-01" }), /CONFLICT/);
  assert.throws(() => write({ ...final, revision: 1 }), /CONFLICT/);
  assert.throws(() => write({ ...final, upload: undefined }), /FILE/);
  assert.throws(
    () => write({ ...final, upload: { name: "bad.pdf", data: "SGVsbG8=" } }),
    /FILE/,
  );
  assert.throws(() => write({ ...final, signed: "no" }));
  assert.throws(
    () =>
      mutate(owner, {
        action: "save",
        kind: "technical",
        data: final,
        version: snapshotNow().version,
        projectId: project().id,
      }),
    /AUTH/,
  );
  write({ ...final, op: "review" });
  assert.equal(activeRelease(project()), undefined);
  write(final);
  assert.throws(() => write(final), /CONFLICT/);
  const release = activeRelease(project())!;
  assert.equal(release.drawing, drawing);
  assert.equal(release.release?.demo, true);
  assert.equal(readFile(owner, release.file!.id).mime, "application/pdf");
  assert.equal(crewView(engineer).currentRelease, drawing);
  assert.equal(crewView(supervisor).currentRelease, undefined);
  const identical = save();
  assert.notEqual(activeRelease(project())?.drawing, identical);
  write({ ...final, drawing: identical, revision: 3 });
  assert.equal(activeRelease(project())?.drawing, identical);
  write({
    op: "review",
    drawing: identical,
    decision: "Changes",
    notes: "Recheck site",
  });
  assert.equal(activeRelease(project()), undefined);
  assert.equal(of(project(), "technical").filter((x) => x.release).length, 2);
});
