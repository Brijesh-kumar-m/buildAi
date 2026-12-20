import { db, projects, requireUser, txn } from "./db";
import {
  randomBytes,
  randomUUID,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import type {
  CustomerView,
  OwnerView,
  Note,
  Sharing,
} from "../domain/customer";
import type { Project } from "../domain/model";
import { of } from "../domain/model";
import { prayerConflict } from "../domain/plan";
import { preference } from "../domain/choices";
import { designValue } from "../domain/scope";

const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const key = () => randomBytes(32).toString("hex");
const now = () => new Date().toISOString();
const password = z.string().min(8).max(128);
const text = z.string().trim().max(1000);
const selection = z
  .object({
    drawing: z.union([z.uuid(), z.literal("")]),
    others: z.array(z.uuid()).max(1).optional(),
    money: z.boolean(),
    files: z.array(z.uuid()).max(100),
  })
  .strict();
const account = z.object({
  login: z.string().regex(/^[A-F0-9]{10}$/),
  password,
});
type Access = {
  org: string;
  project: string;
  client: string;
  login: string;
  pass: string | null;
  settings: string;
  expires: number;
  revision: string;
};
function choices(p: Project, s: Sharing) {
  const ids = [s.drawing, ...(s.others ?? [])].filter(Boolean);
  const list = ids.map((id) => {
    const row = p.rows.find((r) => r.id === id);
    if (!row || (row.kind !== "plan" && row.kind !== "design"))
      throw Error("MISSING");
    return row;
  });
  if ((!s.drawing && ids.length) || new Set(ids).size !== ids.length)
    throw Error("INVALID");
  return list;
}
export function selectedFor(token: string, project: string) {
  const { org } = requireUser(token);
  const row = db()
    .prepare(
      "SELECT c.drawing FROM projects p LEFT JOIN chosen_plans c ON c.project=p.id AND c.client=p.clientId AND c.org=p.org WHERE p.org=? AND p.id=?",
    )
    .get(org, project);
  if (!row) throw Error("MISSING");
  return { approvedId: row.drawing || undefined };
}
function current(p: Project, org: string) {
  return db()
    .prepare(
      "SELECT * FROM customer_access WHERE project=? AND org=? AND client=?",
    )
    .get(p.id, org, p.clientId) as Access | undefined;
}
function getProject(org: string, id: string) {
  const p = projects(org).find((p) => p.id === id && !p.archived);
  if (!p) throw Error("MISSING");
  return p;
}
function shareable(p: Project) {
  return p.rows.flatMap((r) =>
    (r.kind === "progress" || r.kind === "document") && r.file
      ? [
          {
            id: r.file.id,
            name: r.kind === "document" ? r.name : r.stage,
            date: r.date,
            photo: r.file.mime.startsWith("image/"),
          },
        ]
      : [],
  );
}
function messages(p: Project, org: string, user?: string) {
  return db()
    .prepare(
      "SELECT id,author,at,text,decision,label FROM customer_messages WHERE org=? AND project=? AND client=?" +
        (user ? " AND login=?" : "") +
        " ORDER BY rowid DESC LIMIT 100",
    )
    .all(org, p.id, p.clientId, ...(user ? [user] : [])) as unknown as Note[];
}
function append(
  a: Access,
  author: "owner" | "customer",
  message: string,
  decision?: string,
  drawing?: string,
  label?: string,
) {
  db()
    .prepare("INSERT INTO customer_messages VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .run(
      randomUUID(),
      a.org,
      a.project,
      a.client,
      a.login,
      author,
      now(),
      message,
      decision ?? null,
      drawing ?? null,
      label ?? null,
    );
}
export function manage(token: string, input: unknown): OwnerView {
  const v = z
    .object({
      project: z.uuid(),
      op: z.enum(["read", "issue", "edit", "close", "message"]),
      revision: z.string().optional(),
      settings: selection.optional(),
      text: text.optional(),
    })
    .parse(input);
  return txn(() => {
    const { org, profile } = requireUser(token);
    const p = getProject(org, v.project),
      d = db();
    let a = current(p, org);
    if (v.op !== "read" && (a?.revision ?? "") !== v.revision)
      throw Error("CONFLICT");
    let code: string | undefined;
    if (v.op === "issue" || v.op === "edit") {
      const s = selection.parse(v.settings);
      if (choices(p, s).some((r) => prayerConflict(r.model)))
        throw Error("PLAN");
      const files = shareable(p);
      if (s.files.some((id) => !files.some((f) => f.id === id)))
        throw Error("MISSING");
      if (v.op === "issue") {
        if (a)
          d.prepare(
            "DELETE FROM customer_access WHERE project=? AND org=?",
          ).run(p.id, org);
        code = key();
        d.prepare(
          "INSERT INTO customer_access VALUES(?,?,?,?,?,?,NULL,?,?)",
        ).run(
          p.id,
          org,
          p.clientId,
          randomBytes(5).toString("hex").toUpperCase(),
          digest(code),
          Date.now() + 86400000,
          JSON.stringify(s),
          randomUUID(),
        );
      } else {
        if (!a) throw Error("MISSING");
        d.prepare(
          "UPDATE customer_access SET settings=?,revision=? WHERE login=?",
        ).run(JSON.stringify(s), randomUUID(), a.login);
      }
    } else if (v.op === "close" || v.op === "message") {
      if (!a) throw Error("MISSING");
      if (v.op === "close")
        d.prepare("DELETE FROM customer_access WHERE login=?").run(a.login);
      else append(a, "owner", text.min(1).parse(v.text));
    }
    if (v.op !== "read")
      d.prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)").run(
        org,
        p.id,
        profile.id,
        now(),
        "Customer access",
        v.op,
        a?.settings ?? "null",
        JSON.stringify(v.settings ?? null),
      );
    a = current(p, org);
    const s: Sharing = a
      ? JSON.parse(a.settings)
      : { drawing: "", files: [], money: false };
    s.files = s.files.filter((id) => shareable(p).some((f) => f.id === id));
    return {
      login: a?.login,
      activated: !!a?.pass,
      expires: a?.expires ?? 0,
      revision: a?.revision ?? "",
      settings: s,
      notes: messages(p, org),
      code,
    };
  });
}
export function signIn(input: unknown, activation: boolean) {
  const data = account
    .extend({
      code: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
    })
    .parse(input);
  return txn(() => {
    const d = db();
    const a = d
      .prepare("SELECT * FROM customer_access WHERE login=?")
      .get(data.login) as (Access & { invite?: string }) | undefined;
    if (activation) {
      if (
        !a ||
        !data.code ||
        a.pass ||
        a.expires < Date.now() ||
        a.invite !== digest(data.code)
      )
        throw Error("LOGIN");
      const salt = randomBytes(16).toString("hex");
      d.prepare(
        "UPDATE customer_access SET pass=?,invite=NULL,expires=0,revision=? WHERE login=?",
      ).run(
        salt + ":" + scryptSync(data.password, salt, 32).toString("hex"),
        randomUUID(),
        a.login,
      );
    } else {
      const [salt, expected] = a?.pass?.split(":") ?? ["invalid", ""];
      const got = scryptSync(data.password, salt, 32);
      if (!a?.pass || !timingSafeEqual(got, Buffer.from(expected, "hex")))
        throw Error("LOGIN");
    }
    const session = key();
    d.prepare("DELETE FROM customer_sessions WHERE expires<=?").run(Date.now());
    d.prepare("INSERT INTO customer_sessions VALUES(?,?,?)").run(
      digest(session),
      data.login,
      Date.now() + 86400000 * 7,
    );
    return session;
  });
}
export function endSession(token: string) {
  db().prepare("DELETE FROM customer_sessions WHERE hash=?").run(digest(token));
}
function access(token: string) {
  const a = db()
    .prepare(
      "SELECT a.* FROM customer_access a JOIN customer_sessions s ON a.login=s.login JOIN projects p ON p.id=a.project AND p.org=a.org AND p.clientId=a.client WHERE s.hash=? AND s.expires>? AND p.archived=0",
    )
    .get(digest(token), Date.now()) as Access | undefined;
  if (!a) throw Error("AUTH");
  const p = getProject(a.org, a.project),
    s: Sharing = JSON.parse(a.settings);
  return { a, p, s, list: choices(p, s) };
}
// Construct an explicit allowlist. Never send a Project object, notes, private
// transaction details, raw files, or credentials to the customer browser.
export function customerView(token: string): CustomerView {
  const { a, p, s, list } = access(token),
    d = db();
  const names = d
    .prepare(
      "SELECT o.name AS business,o.demo,json_extract(c.data,'$.name') AS customer FROM clients c JOIN orgs o ON c.org=o.id WHERE c.id=? AND o.id=?",
    )
    .get(a.client, a.org)!;
  const decisions = d
    .prepare(
      "SELECT drawing,decision FROM customer_messages WHERE login=? AND decision IS NOT NULL",
    )
    .all(a.login);
  const approvedId = list.find((r) => r.id === p.approvedId)?.id;
  const view: CustomerView = {
    login: a.login,
    project: p.name,
    client: String(names.customer),
    builder:
      names.demo && names.business === "RK Constructions"
        ? "Manohar Babu"
        : String(names.business),
    progress: p.totals.progress,
    files: shareable(p).filter((f) => s.files.includes(f.id)),
    notes: messages(p, a.org, a.login),
  };
  const h = of(p, "handover")[0];
  if (h?.active && h.recipient === p.clientId)
    view.handover = { name: h.name, date: h.date, notes: h.notes };
  const card = d
    .prepare(
      "SELECT link,json_extract(info,'$.name') AS name FROM business_cards WHERE org=? AND link IS NOT NULL",
    )
    .get(a.org);
  if (card)
    view.referral = { link: String(card.link), name: String(card.name) };
  const rating = d
    .prepare("SELECT stars,comment FROM customer_ratings WHERE login=?")
    .get(a.login);
  if (rating)
    view.rating = {
      stars: Number(rating.stars),
      comment: String(rating.comment),
    };
  if (s.money)
    view.money = {
      contract: p.contractValue,
      paid: p.totals.received,
      pending: p.totals.pending,
      receipts: of(p, "payment").map((r) => ({
        date: r.date,
        amount: r.amount,
      })),
    };
  view.revision = a.revision;
  view.approvedId = approvedId;
  view.options = list.map((r) => ({
    name: r.name,
    id: r.id,
    revision: r.revision,
    model: r.model,
    progress: view.progress,
    status:
      approvedId === r.id
        ? "Approved"
        : String(
            decisions.find((x) => x.drawing === r.id)?.decision ?? "Waiting",
          ),
    finish: r.kind === "design" ? r.finish : 0,
    rooms: r.kind === "design" ? r.rooms : {},
    ...(r.kind === "design" && s.money ? { estimate: designValue(r) } : {}),
  }));
  view.drawing =
    view.options.find((r) => r.id === approvedId) ?? view.options[0];
  return view;
}
export function rateWork(token: string, input: unknown) {
  const data = z
    .discriminatedUnion("op", [
      z.object({ op: z.literal("withdraw"), login: z.string() }),
      z.object({
        op: z.literal("review"),
        login: z.string(),
        stars: z.number().int().min(1).max(5),
        comment: z.string().trim().min(3).max(360),
        consent: z.literal(true),
      }),
    ])
    .parse(input);
  return txn(() => {
    const { a } = access(token);
    if (data.login !== a.login) throw Error("AUTH");
    const d = db();
    if (
      data.op === "review" &&
      !d
        .prepare(
          "SELECT 1 FROM business_cards WHERE org=? AND link IS NOT NULL",
        )
        .get(a.org)
    )
      throw Error("MISSING");
    d.prepare("DELETE FROM customer_ratings WHERE login=?").run(a.login);
    if (data.op === "review")
      d.prepare("INSERT INTO customer_ratings VALUES(?,?,?,?,?,0)").run(
        randomUUID(),
        a.org,
        a.login,
        data.stars,
        data.comment,
      );
    return customerView(token);
  });
}
export function customerReply(token: string, input: unknown) {
  const v = z
    .object({
      text,
      login: z.string(),
      decision: z.enum(["Approved", "Changes"]).optional(),
      drawing: z.uuid().optional(),
      revision: z.string().optional(),
    })
    .parse(input);
  if (!v.text && v.decision !== "Approved") throw Error("INVALID");
  return txn(() => {
    const { a, p, list } = access(token);
    const r = list.find((x) => x.id === v.drawing);
    if (v.login !== a.login) throw Error("AUTH");
    if (v.decision) {
      if (
        !r ||
        (v.revision !== undefined && v.revision !== a.revision) ||
        (list.length > 1 && !v.revision) ||
        list.some((x) => x.id === p.approvedId) ||
        r.id !== v.drawing ||
        !(r.kind === "plan" || r.kind === "design") ||
        db()
          .prepare(
            "SELECT id FROM customer_messages WHERE login=? AND drawing=? AND decision IS NOT NULL",
          )
          .get(a.login, r.id)
      )
        throw Error("CONFLICT");
      if (v.decision === "Approved") {
        if (prayerConflict(r.model)) throw Error("PLAN");
        const signals = preference(
          r.model,
          list.filter((x) => x.id !== r.id).map((x) => x.model),
        );
        db()
          .prepare(
            "INSERT INTO chosen_plans VALUES(?,?,?,?,?,?,?) ON CONFLICT(project) DO UPDATE SET drawing=excluded.drawing, client=excluded.client, signals=excluded.signals,at=excluded.at,pair=excluded.pair",
          )
          .run(
            p.id,
            a.org,
            a.client,
            r.id,
            JSON.stringify(signals),
            now(),
            JSON.stringify(list.map((x) => x.id)),
          );
        db()
          .prepare("UPDATE customer_access SET revision=? WHERE login=?")
          .run(randomUUID(), a.login);
      }
      append(
        a,
        "customer",
        v.text,
        v.decision,
        r.id,
        r.name + " · " + r.revision,
      );
      db()
        .prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)")
        .run(
          a.org,
          a.project,
          "client",
          now(),
          v.decision,
          "Customer review " + r.revision,
          "null",
          JSON.stringify({ drawing: r.id }),
        );
    } else append(a, "customer", v.text);
    return customerView(token);
  });
}
export function customerFile(token: string, id: string) {
  const { p, a, s } = access(token);
  if (!s.files.includes(id) || !shareable(p).some((f) => f.id === id))
    throw Error("MISSING");
  const row = db()
    .prepare("SELECT mime FROM files WHERE id=? AND org=? AND projectId=?")
    .get(id, a.org, p.id);
  if (!row) throw Error("MISSING");
  return {
    mime: String(row.mime),
    get bytes() {
      return readFileSync(resolve(process.env.BUILDAI_DATA || "data", "uploads", id));
    },
  };
}
