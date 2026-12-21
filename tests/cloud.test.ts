import { test } from "node:test";
import assert from "node:assert/strict";
import { today, of } from "../domain/model";

test("Supabase mode persists across cold requests, rejects stale writes, offline saves and access without login", async () => {
  const setup = "test-initial-owner-code-only-123";
  Object.assign(process.env, {
    BUILDAI_SUPABASE_URL: "https://unit.supabase.co",
    BUILDAI_SUPABASE_KEY: "sb_secret_test",
    BUILDAI_STORAGE: "supabase",
    BUILDAI_DEMO: "1",
    BUILDAI_SETUP_CODE: setup,
    BUILDAI_REGISTRATION: "closed",
  });
  const { withBook, cloudFile } = await import("../server/supabase");
  const {
    auth,
    db,
    mutate,
    snapshot,
    readFile,
    registrationOpen,
    demoEnabled,
    crewView,
    teamAdmin,
    crewLogin,
  } = await import("../server/db");
  const { business,visit } = await import("../server/recommend");
  const { exportRecords } = await import("../server/export");
  let book = { revision: 0, body: null as string | null };
  const files: Record<string, string> = {};
  let offline = false;
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(new Headers(init?.headers).get("apikey"), "sb_secret_test");
    assert.equal(init?.cache, "no-store");
    if (String(url).endsWith("_read")) {
      const tag = "book" + book.revision;
      return Response.json({ ...book, tag, body: body.cached === tag ? null : book.body });
    }
    if (String(url).endsWith("_file"))
      return Response.json(files[body.document_id]);
    assert.ok(String(url).endsWith("_save"));
    if (offline) return new Response(null, { status: 503 });
    if (body.expected !== book.revision) return Response.json(false);
    book = { revision: book.revision + 1, body: body.payload };
    Object.assign(files, body.additions);
    return Response.json(true);
  };
  const run = (fn: () => unknown) =>
    withBook(async () => {
      fn();
      return new Response();
    });
  try {
    let session = "",
      pid = "",
      file = "",
      member = "";
    assert.throws(() => db(), /CLOUD/);
    await run(() => {
      assert.equal(demoEnabled(), false);
      assert.ok(registrationOpen());
      const data = {
        name: "Test",
        org: "Demo",
        email: "unit@example.test",
        password: "password-for-test",
      };
      assert.throws(() => auth("register", data), /SETUP_CODE/);
      session = auth("register", { ...data, setup: 'BUILDAI_SETUP_CODE="' + setup + '"' }).session;
    });
    await run(() => {
      assert.ok(!registrationOpen());
      pid = String(
        mutate(session, {
          action: "project",
          client: { name: "Example" },
          data: { name: "Site", width: 30, length: 50 },
          version: snapshot(session).version,
        }),
      );
    });
    const add = () =>
      mutate(session, {
        action: "save",
        kind: "document",
        projectId: pid,
        version: snapshot(session).version,
        data: { category: "BOQ", name: "Bill", date: today() },
        upload: {
          name: "bill.pdf",
          data: Buffer.from("%PDF-1.4").toString("base64"),
        },
      });
    offline = true;
    await assert.rejects(run(add), /CLOUD/);
    offline = false;
    assert.equal(Object.keys(files).length, 0);
    const results = await Promise.allSettled([run(add), run(add)]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.ok(
      results.some(
        (r) => r.status === "rejected" && r.reason.message === "CONFLICT",
      ),
    );
    assert.equal(Object.keys(files).length, 1);
    await run(() => {
      const p = snapshot(session).projects[0];
      assert.equal(of(p, "document").length, 1);
      file = of(p, "document")[0].file!.id;
      assert.equal(readFile(session, file).mime, "application/pdf");
      assert.throws(() => readFile("", file), /AUTH/);
      const info = teamAdmin(session, {
        op: "create",
        role: "engineer",
        name: "Test engineer",
        project: pid,
      });
      member = crewLogin({
        login: info.login,
        password: info.pass,
        next: "temporary-test-only",
      });
    });
    const lead={name:"Test enquiry",phone:"9876543211",area:"Test town",work:"One storey",consent:true};
    await run(()=>visit({link:"portfolio",lead}));
    await run(()=>visit({link:"portfolio",lead}));
    const zip = await withBook(async () => {
      const inbox=await business(session,{op:"read"});
      assert.equal(inbox.leads.length,1);
      assert.equal(inbox.leads[0].name,lead.name);
      await assert.rejects(business(member,{op:"read"}),/AUTH/);
      assert.equal(crewView(member).siteId, pid);
      assert.equal((await cloudFile(file)).toString(), "%PDF-1.4");
      return new Response(exportRecords(session));
    });
    const bytes=Buffer.from(await zip.arrayBuffer());
    assert.ok(bytes.includes(Buffer.from(file+".pdf")));
    assert.ok(bytes.includes(Buffer.from("enquiries.csv")));
  } finally {
    globalThis.fetch = real;
  }
});
