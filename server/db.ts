import { workspace } from "./supabase";
import { finalChecks, activeRelease } from "../domain/release";
import { releaseSchema } from "../domain/model";
import { warehouse, stored } from "../domain/inventory";
import { projectSchedule, ordered, shiftDate, span } from "../domain/schedule";
import {
  managed,
  storageRoot,
  sourceEnabled,
  setupEnabled,
  validSetup,
  checkStorage,
} from "./platform";
import { DatabaseSync } from "node:sqlite";
import {
  randomUUID as uid,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  authSchema,
  clientSchema,
  projectSchema,
  schemas,
  requestSchema,
  of,
  totals,
  payroll,
  today,
  type State,
  type Row,
  type Client,
  type Project,
  type FileRef,
} from "../domain/model";
import { proposals } from "../domain/office";
import { fingerprint, learn } from "../domain/choices";
import { candidates } from "../domain/layout";
import { fromProject, prayerConflict } from "../domain/plan";
import { buildingSchema, geometry, review } from "../domain/plan";
import { takeoff, designValue, type ReviewData } from "../domain/scope";
import { examples } from "./demo";
import { remaining, supplierBills } from "../domain/accounts";
import { line } from "../domain/model";
import { fieldSite, moneyEntry } from "../domain/diary";

const dir = storageRoot;
const storage = join(dir, "uploads");
let connection: DatabaseSync;
export function db() {
  const work = workspace();
  if (work?.db) return work.db;
  if (!work) {
    if (connection) return connection;
    checkStorage();
    mkdirSync(storage, { recursive: true, mode: 0o700 });
  }
  const d = new DatabaseSync(work?.path ?? join(dir, "buildai.db"));
  if (work) work.db = d;
  d.exec(
    "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;",
  );
  if (d.prepare("PRAGMA user_version").get()!.user_version === 0) {
    d.exec(`BEGIN IMMEDIATE;
 CREATE TABLE IF NOT EXISTS orgs (id TEXT PRIMARY KEY,name TEXT NOT NULL,demo INTEGER NOT NULL,version INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),name TEXT,email TEXT UNIQUE,password TEXT,recovery TEXT,role TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,userId TEXT REFERENCES users(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS clients(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),clientId TEXT REFERENCES clients(id),data TEXT NOT NULL,archived INTEGER,cover TEXT);
 CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),projectId TEXT REFERENCES projects(id),kind TEXT,data TEXT NOT NULL,created TEXT);
 CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),projectId TEXT REFERENCES projects(id),name TEXT,mime TEXT,version INTEGER,bytes INTEGER);
 CREATE TABLE IF NOT EXISTS audit(org TEXT,projectId TEXT,userId TEXT,at TEXT,action TEXT,label TEXT,old TEXT,new TEXT);
 CREATE INDEX IF NOT EXISTS audit_org ON audit(org);
 CREATE INDEX IF NOT EXISTS entry_org ON entries(org,projectId);
 CREATE INDEX IF NOT EXISTS project_org ON projects(org);
 CREATE INDEX IF NOT EXISTS client_org ON clients(org);
 PRAGMA user_version=1;COMMIT;`);
  }
  d.exec(`
  CREATE TABLE IF NOT EXISTS diary_keys(userId TEXT PRIMARY KEY REFERENCES users(id),secret TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS diary_receipts(userId TEXT REFERENCES users(id),nonce TEXT,digest TEXT NOT NULL,entry TEXT NOT NULL, PRIMARY KEY(userId,nonce));
  CREATE TABLE IF NOT EXISTS chosen_plans(
    project TEXT PRIMARY KEY REFERENCES projects(id),org TEXT NOT NULL,client TEXT NOT NULL,
    drawing TEXT NOT NULL,signals TEXT NOT NULL,at TEXT NOT NULL,pair TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS choice_org ON chosen_plans(org);
  CREATE TRIGGER IF NOT EXISTS clear_choice AFTER UPDATE OF clientId ON projects
    WHEN NEW.clientId<>OLD.clientId BEGIN DELETE FROM chosen_plans WHERE project=NEW.id; END;
  CREATE TABLE IF NOT EXISTS business_cards(org TEXT PRIMARY KEY REFERENCES orgs(id),link TEXT UNIQUE,info TEXT NOT NULL,photo BLOB);
  CREATE TABLE IF NOT EXISTS enquiries(id TEXT PRIMARY KEY,org TEXT REFERENCES orgs(id),name TEXT,phone TEXT,area TEXT,work TEXT,at TEXT,status TEXT);
  CREATE INDEX IF NOT EXISTS enquiries_org ON enquiries(org,at);
  CREATE TABLE IF NOT EXISTS customer_access(
    project TEXT PRIMARY KEY REFERENCES projects(id), org TEXT NOT NULL, client TEXT NOT NULL,
    login TEXT UNIQUE NOT NULL, invite TEXT UNIQUE, expires INTEGER NOT NULL,
    pass TEXT, settings TEXT NOT NULL, revision TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_sessions(
    hash TEXT PRIMARY KEY, login TEXT REFERENCES customer_access(login) ON DELETE CASCADE, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_messages(
    id TEXT PRIMARY KEY, org TEXT NOT NULL, project TEXT NOT NULL, client TEXT NOT NULL,
    login TEXT NOT NULL, author TEXT NOT NULL, at TEXT NOT NULL, text TEXT NOT NULL,
    decision TEXT, drawing TEXT, label TEXT
  );
  CREATE TABLE IF NOT EXISTS portfolio_media(
    id TEXT PRIMARY KEY,org TEXT NOT NULL REFERENCES orgs(id),title TEXT NOT NULL,mime TEXT NOT NULL,media BLOB NOT NULL);
  CREATE INDEX IF NOT EXISTS portfolio_org ON portfolio_media(org);
  CREATE TABLE IF NOT EXISTS customer_ratings(
    id TEXT PRIMARY KEY,org TEXT NOT NULL REFERENCES orgs(id),
    login TEXT UNIQUE NOT NULL REFERENCES customer_access(login) ON DELETE CASCADE,
    stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),comment TEXT NOT NULL,visible INTEGER NOT NULL DEFAULT 0);
  CREATE INDEX IF NOT EXISTS rating_org ON customer_ratings(org);
  CREATE INDEX IF NOT EXISTS replies_project ON customer_messages(org,project,client);
  CREATE UNIQUE INDEX IF NOT EXISTS portal_decisions ON customer_messages(login,drawing) WHERE decision IS NOT NULL;
  CREATE TRIGGER IF NOT EXISTS portal_close AFTER UPDATE OF archived,clientId ON projects
    WHEN NEW.archived=1 OR NEW.clientId<>OLD.clientId BEGIN
      DELETE FROM customer_access WHERE project=NEW.id;
    END;
  `);
  d.exec(`
    CREATE TABLE IF NOT EXISTS assignments(member TEXT REFERENCES users(id),site TEXT REFERENCES projects(id),PRIMARY KEY(member,site));
CREATE TABLE IF NOT EXISTS crew(userId TEXT PRIMARY KEY REFERENCES users(id), login TEXT UNIQUE NOT NULL, project TEXT NOT NULL REFERENCES projects(id), active INTEGER NOT NULL, initial INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS wa_consent(project TEXT PRIMARY KEY REFERENCES projects(id),client TEXT NOT NULL,phone TEXT NOT NULL,actor TEXT NOT NULL,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS wa_history(project TEXT NOT NULL,client TEXT NOT NULL,cycle TEXT NOT NULL,day TEXT NOT NULL,amount REAL NOT NULL,status TEXT NOT NULL,ref TEXT,PRIMARY KEY(project,client,cycle));
    CREATE TRIGGER IF NOT EXISTS wa_revoke AFTER UPDATE OF clientId,archived ON projects WHEN NEW.clientId<>OLD.clientId OR NEW.archived=1 BEGIN DELETE FROM wa_consent WHERE project=NEW.id; END;
    CREATE TRIGGER IF NOT EXISTS wa_phone AFTER UPDATE OF data ON clients WHEN json_extract(OLD.data,'$.phone') IS NOT json_extract(NEW.data,'$.phone') BEGIN DELETE FROM wa_consent WHERE client=NEW.id; END;
  `);
  if (!work) connection = d;
  return d;
}
const encode = JSON.stringify;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("hex");
const secret = (password: string, salt = token()) =>
  salt + ":" + scryptSync(password, salt, 64).toString("hex");
const now = () => new Date().toISOString();
export function txn<T>(fn: () => T) {
  db().exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db().exec("COMMIT");
    return out;
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}
export function requireUser(session: string) {
  return sessionActor(session, false);
}
function sessionActor(session: string, crew: boolean) {
  const row = db()
    .prepare(
      "SELECT users.*,orgs.name AS business,orgs.demo,orgs.version FROM sessions JOIN users ON users.id=sessions.userId JOIN orgs ON users.org=orgs.id WHERE sessions.hash=? AND expires>?",
    )
    .get(hash(session), Date.now());
  if (
    !row ||
    (crew
      ? !["staff", "supervisor", "engineer"].includes(String(row.role))
      : row.role !== "contractor")
  )
    throw Error("AUTH");
  return {
    org: String(row.org),
    version: Number(row.version),
    profile: {
      id: String(row.id),
      name:
        row.demo &&
        row.name === "Rajesh Kumar" &&
        row.business === "RK Constructions"
          ? "Manohar Babu"
          : String(row.name),
      role: String(row.role),
      org:
        row.demo &&
        row.name === "Rajesh Kumar" &&
        row.business === "RK Constructions"
          ? "Manohar Babu"
          : String(row.business),
      email: String(row.email || ""),
      demo: !!row.demo,
    },
  };
}
type Actor = ReturnType<typeof requireUser>;
export function logout(session: string) {
  db().prepare("DELETE FROM sessions WHERE hash=?").run(hash(session));
}
export const registrationOpen = () =>
  (process.env.BUILDAI_REGISTRATION !== "closed" || (process.env.BUILDAI_STORAGE === "supabase" && setupEnabled())) &&
  (!managed ||
    (setupEnabled() && !db().prepare("SELECT 1 FROM users LIMIT 1").get()));
export const demoEnabled = () => !managed && process.env.BUILDAI_DEMO === "1";
export function auth(action: string, data: unknown, old = "") {
  const d = db();
  const id = uid(),
    org = uid(),
    session = token();
  let userId: string = id,
    code = "";
  const demo = action === "demo";
  if (demo && !demoEnabled()) throw Error("AUTH");
  if (action === "register" && !registrationOpen()) throw Error("CLOSED");
  const parsed = demo
    ? null
    : action === "register"
      ? authSchema.parse(data)
      : authSchema
          .pick({ email: true, password: true })
          .extend({ recovery: z.string().max(100).optional() })
          .parse(data);
  return txn(() => {
    if (action === "register" && managed) {
      if (!registrationOpen()) throw Error("CLOSED");
      if (!validSetup((data as { setup?: unknown }).setup))
        throw Error("SETUP_CODE");
    }
    if (action === "register" || demo) {
      const details = parsed as z.infer<typeof authSchema> | null;
      if (
        details &&
        d.prepare("SELECT id FROM users WHERE email=?").get(details.email)
      )
        throw Error("EXISTS");
      if (details) code = randomBytes(16).toString("hex");
      d.prepare("INSERT INTO orgs(id,name,demo) VALUES (?,?,?)").run(
        org,
        details?.org || "Manohar Babu",
        Number(demo),
      );
      d.prepare("INSERT INTO users VALUES(?,?,?,?,?,?,?)").run(
        id,
        org,
        details?.name || "Manohar Babu",
        details?.email || null,
        details ? secret(details.password) : null,
        code ? hash(code) : null,
        "contractor",
      );
      if (demo) {
        const ex = examples();
        for (const c of ex.clients)
          d.prepare("INSERT INTO clients VALUES(?,?,?)").run(
            c.id,
            org,
            encode(c),
          );
        for (const p of ex.projects.reverse()) {
          d.prepare("INSERT INTO projects VALUES(?,?,?,?,?,?)").run(
            p.id,
            org,
            p.clientId,
            encode(projectSchema.parse(p)),
            0,
            p.cover!,
          );
          for (const r of p.rows.reverse())
            d.prepare("INSERT INTO entries VALUES(?,?,?,?,?,?)").run(
              r.id,
              org,
              p.id,
              r.kind,
              encode(r),
              r.created,
            );
        }
      }
    } else if (parsed && (action === "login" || action === "recover")) {
      const user = d
        .prepare("SELECT * FROM users WHERE email=?")
        .get(parsed.email);
      if (action === "login") {
        const expected = String(user?.password || "");
        const actual = secret(
          parsed.password,
          expected.split(":")[0] || token(),
        );
        if (
          !user ||
          expected.length !== actual.length ||
          !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))
        )
          throw Error("LOGIN");
      } else {
        if (
          !user ||
          !("recovery" in parsed) ||
          !parsed.recovery ||
          user.recovery !== hash(parsed.recovery)
        )
          throw Error("LOGIN");
        code = randomBytes(16).toString("hex");
        d.prepare("UPDATE users SET password=?, recovery=? WHERE id=?").run(
          secret(parsed.password),
          hash(code),
          user.id,
        );
        d.prepare("DELETE FROM sessions WHERE userId=?").run(user.id);
      }
      userId = String(user!.id);
    } else throw Error("AUTH");
    logout(old);
    d.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    d.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(session),
      userId,
      Date.now() + 30 * 86400000,
    );
    return { session, code };
  });
}
export function projects(org: string) {
  const groups = new Map<string, Row[]>();
  for (const row of db()
    .prepare(
      "SELECT projectId,data FROM entries WHERE org=? ORDER BY rowid DESC",
    )
    .all(org)) {
    const key = String(row.projectId);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(JSON.parse(String(row.data)));
  }
  return db()
    .prepare(
      "SELECT p.*,c.drawing AS approved,c.pair AS pair FROM projects p LEFT JOIN chosen_plans c ON c.project=p.id AND c.org=p.org AND c.client=p.clientId WHERE p.org=? ORDER BY p.rowid DESC",
    )
    .all(org)
    .map((r) => {
      const p: Project = {
        ...JSON.parse(String(r.data)),
        id: r.id,
        approvedPair: r.pair ? JSON.parse(String(r.pair)) : undefined,
        approvedId: r.approved ? String(r.approved) : undefined,
        archived: !!r.archived,
        cover: r.cover || undefined,
        rows: groups.get(String(r.id)) || [],
      };
      p.totals = totals(p);
      return p;
    });
}
export function snapshot(session: string): State {
  const { org, profile, version } = requireUser(session);
  const clients = db()
    .prepare("SELECT data FROM clients WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((c) => JSON.parse(String(c.data)) as Client);
  const history = db()
    .prepare(
      "SELECT at,action,label,projectId,COALESCE(users.name,'Client') AS actor FROM audit LEFT JOIN users ON users.id=userId WHERE audit.org=? ORDER BY audit.rowid DESC LIMIT 100",
    )
    .all(org) as State["history"];
  return {
    user: profile,
    version,
    clients,
    projects: projects(org),
    learning: learn(
      db()
        .prepare(
          "SELECT signals FROM chosen_plans WHERE org=? ORDER BY at DESC LIMIT 100",
        )
        .all(org)
        .map((r) => JSON.parse(String(r.signals))),
    ),
    history,
    source: sourceEnabled,
  };
}
function record(
  a: Actor,
  action: string,
  label: string,
  pid: string,
  before: unknown,
  after: unknown,
) {
  db()
    .prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)")
    .run(
      a.org,
      pid,
      a.profile.id,
      now(),
      action,
      label,
      encode(before ?? null),
      encode(after ?? null),
    );
}
function saveClient(a: Actor, client: unknown, id?: string) {
  const d = db(),
    c = { ...clientSchema.parse(client), id: id || uid() };
  const old = id
    ? d.prepare("SELECT data FROM clients WHERE org=? AND id=?").get(a.org, id)
    : null;
  if (id && !old) throw Error("MISSING");
  if (id)
    d.prepare("UPDATE clients SET data=? WHERE org=? AND id=?").run(
      encode(c),
      a.org,
      id,
    );
  else
    d.prepare("INSERT INTO clients VALUES(?,?,?)").run(c.id, a.org, encode(c));
  record(
    a,
    id ? "Edited" : "Added",
    c.name,
    "",
    old ? JSON.parse(String(old.data)) : null,
    c,
  );
  return c.id;
}
function check(p: Project) {
  const byId = new Map(p.rows.map((x) => [x.id, x]));
  const attendance = new Set<string>();
  for (const r of p.rows) {
    if ("workerId" in r && byId.get(r.workerId)?.kind !== "worker")
      throw Error("MISSING");
    if (r.kind === "attendance") {
      const key = r.date + r.workerId;
      if (attendance.has(key)) throw Error("DUPLICATE");
      attendance.add(key);
    }
    if (r.kind === "movement" && byId.get(r.materialId)?.kind !== "material")
      throw Error("MISSING");
    if (r.kind === "task") {
      let next = r.dependency;
      const seen = new Set([r.id]);
      while (next) {
        const linked = byId.get(next);
        if (linked?.kind !== "task" || seen.has(next))
          throw Error("DEPENDENCY");
        seen.add(next);
        next = linked.dependency;
      }
    }
  }
  for (const w of of(p, "worker")) {
    const t = payroll(p, w);
    if (w.work) {
      if (
        w.model !== "Contract" ||
        !w.rate ||
        t.remainingContract < 0 ||
        t.earned < 0 ||
        Math.round((t.paid + t.deductions) * 100) > Math.round(w.rate * 100) ||
        of(p, "attendance").some((r) => r.workerId === w.id)
      )
        throw Error("SETTLEMENT");
    } else if (t.approved || t.deductions) throw Error("SETTLEMENT");
  }
  if (of(p, "terms").length > 1) throw Error("DUPLICATE");
  for (const k of ["material", "worker"] as const) {
    const names = of(p, k).map((x) => x.name.toLowerCase());
    if (new Set(names).size !== names.length) throw Error("DUPLICATE");
  }
  totals(p);
}
type Incoming = { name: string; data: string };
function file(a: Actor, pid: string, input: Incoming, image = false): FileRef {
  const bytes = Buffer.from(input.data, "base64");
  const mime =
    bytes.subarray(0, 5).toString() === "%PDF-"
      ? "application/pdf"
      : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          ? "image/png"
          : bytes.toString("ascii", 0, 4) === "RIFF" &&
              bytes.toString("ascii", 8, 12) === "WEBP"
            ? "image/webp"
            : "";
  if (
    !mime ||
    bytes.length > 6 * 1024 * 1024 ||
    (image && mime === "application/pdf")
  )
    throw Error("FILE");
  const id = uid(),
    name = input.name;
  const version =
    Number(
      db()
        .prepare(
          "SELECT count(*) AS n FROM files WHERE org=? AND projectId=? AND name=?",
        )
        .get(a.org, pid, name)!.n,
    ) + 1;
  db()
    .prepare("INSERT INTO files VALUES(?,?,?,?,?,?,?)")
    .run(id, a.org, pid, name, mime, version, bytes.length);
  const work = workspace();
  if (work) work.additions[id] = bytes.toString("base64");
  else writeFileSync(join(storage, id), bytes, { mode: 0o600, flag: "wx" });
  return { id, mime, name, version };
}
export function readFile(session: string, id: string) {
  const { org } = requireUser(session);
  const meta = db()
    .prepare("SELECT * FROM files WHERE org=? AND id=?")
    .get(org, id);
  if (!meta) throw Error("MISSING");
  return {
    get bytes() { return readFileSync(join(storage, id)); },
    mime: String(meta.mime),
    name: String(meta.name),
  };
}
// Only authenticated contractors receive their device encryption key. No key is
// included in snapshots, record exports or service worker responses.
export function diaryAccess(session: string) {
  const { profile, org } = requireUser(session);
  const user = profile.id;
  const d = db();
  d.prepare("INSERT OR IGNORE INTO diary_keys VALUES (?,?)").run(
    user,
    randomBytes(32).toString("base64"),
  );
  const key = String(
    d.prepare("SELECT secret FROM diary_keys WHERE userId=?").get(user)!.secret,
  );
  const sites = projects(org)
    .filter((p) => !p.archived)
    .map(fieldSite);
  return { user, key, sites };
}
const fieldDate = z.iso.date().refine((date) => date <= today());
const fieldTask = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("money"), date: fieldDate, money: moneyEntry }),
  z.object({
    kind: z.literal("roll"),
    date: fieldDate,
    records: z
      .array(
        z.object({
          worker: schemas.worker
            .pick({ name: true, rate: true, model: true })
            .extend({ id: z.uuid() }),
          status: schemas.attendance.shape.status,
          units: schemas.attendance.shape.units,
        }),
      )
      .min(1)
      .max(400),
  }),
  z.object({
    kind: z.literal("stock"),
    date: fieldDate,
    entry: schemas.movement.omit({ materialId: true, date: true }).extend({
      material: schemas.material
        .pick({ name: true, unit: true })
        .extend({ id: z.uuid() }),
    }),
  }),
]);
const submission = z
  .object({
    user: z.uuid(),
    nonce: z.uuid(),
    projectId: z.uuid(),
    clientId: z.uuid(),
    task: fieldTask.optional(),
    data: schemas.log.pick({
      date: true,
      name: true,
      owner: true,
      notes: true,
      weather: true,
      topic: true,
    }),
    upload: requestSchema.shape.upload,
  })
  .strict();
type Submission = z.output<typeof submission>;
export function submitDiary(session: string, body: unknown) {
  const entry = submission.parse(body);
  if (entry.task) {
    const t = entry.task;
    if (t.date !== entry.data.date || (entry.upload && t.kind === "roll"))
      throw Error("INVALID");
    const base = { projectId: entry.projectId, version: 0 };
    if (t.kind === "money") {
      if (t.money.entry.date !== t.date) throw Error("INVALID");
      return change(
        session,
        {
          ...base,
          action: "save",
          kind: t.money.kind,
          data: t.money.entry,
          upload: entry.upload,
        },
        entry,
      );
    }
    if (t.kind === "roll")
      return change(
        session,
        {
          ...base,
          action: "attendance",
          data: {
            records: t.records.map((m) => ({
              workerId: m.worker.id,
              status: m.status,
              date: t.date,
              units: m.worker.model === "Piece rate" ? m.units : 0,
            })),
          },
        },
        entry,
      );
    const { material, ...value } = t.entry;
    return change(
      session,
      {
        ...base,
        action: "save",
        kind: "movement",
        data: { ...value, materialId: material.id, date: t.date },
        upload: entry.upload,
      },
      entry,
    );
  }
  return change(
    session,
    {
      action: "save",
      kind: "log",
      projectId: entry.projectId,
      version: 0,
      data: { ...entry.data, section: "Diary", status: "Recorded" },
      upload: entry.upload,
    },
    entry,
  );
}
export function mutate(session: string, body: unknown) {
  return change(session, body);
}
function change(
  session: string,
  body: unknown,
  diary?: Submission,
  crew = false,
) {
  const input = requestSchema.parse(body);
  const { action, id, projectId, kind, data, upload } = input;
  const d = db();
  return txn(() => {
    const a = sessionActor(session, crew),
      org = a.org;
    if (
      crew &&
      !d
        .prepare(
          "SELECT userId FROM crew WHERE userId=? AND (project=? OR EXISTS(SELECT 1 FROM assignments WHERE member=crew.userId AND site=?)) AND active=1 AND initial=0",
        )
        .get(a.profile.id, projectId || "", projectId || "")
    )
      throw Error("AUTH");
    // Only validated field submissions can bypass optimistic version checks.
    // Store the receipt in the same transaction as the row, file metadata and audit.
    const digest = diary ? hash(encode(diary)) : "";
    if (diary) {
      if (a.profile.id !== diary.user) throw Error("AUTH");
      const sent = d
        .prepare(
          "SELECT digest,entry FROM diary_receipts WHERE userId=? AND nonce=?",
        )
        .get(diary.user, diary.nonce);
      if (sent) {
        if (sent.digest !== digest) throw Error("DUPLICATE");
        return String(sent.entry);
      }
    } else if (a.version !== input.version) throw Error("CONFLICT");
    d.prepare("UPDATE orgs SET version=version+1 WHERE id=?").run(org);
    if (action === "client") return saveClient(a, data, id);
    if (action === "profile") {
      const info = authSchema.pick({ org: true, name: true }).parse(data);
      d.prepare("UPDATE orgs SET name=? WHERE id=?").run(info.org, org);
      d.prepare("UPDATE users SET name=? WHERE id=?").run(
        info.name,
        a.profile.id,
      );
      record(a, "Edited", info.name, "", a.profile, info);
      return a.profile.id;
    }
    let p = projectId
      ? projects(org).find((p) => p.id === projectId)
      : undefined;
    if (projectId && !p) throw Error("MISSING");
    if (diary && p?.clientId !== diary.clientId) throw Error("CONFLICT");
    // One transaction for the customer, site, draft and optional schedule.
    const kit = action === "agentProject" ? z.object({
      name: z.string().trim().min(1).max(120),
      customer: z.string().trim().min(1).max(120),
      model: buildingSchema,
      budget: z.number().min(0).max(1e11),
      confirmed: z.literal(true),
      schedule: z.object({start:z.iso.date(),days:z.number().int().min(1).max(365)}).optional(),
    }).strict().parse(data) : undefined;
    if (kit && (crew || a.profile.role !== "contractor" || projectId || id || upload || input.client)) throw Error("AUTH");
    if (action === "project" || kit) {
      const brief = kit?.model.brief;
      if (kit && (geometry(kit.model) || review(kit.model).length || prayerConflict(kit.model) || brief?.boundary))
        throw Error("PLAN");
      const value = projectSchema.parse(kit && brief ? {
        name: kit.name, clientId: saveClient(a, { name:kit.customer }),
        width:brief.width, length:brief.depth, floors:brief.floors, bedrooms:brief.beds,
        bathrooms:brief.baths, road:brief.road, budget:kit.budget,
        start:kit.schedule?.start,
        features:["Living room",brief.kitchen&&"Kitchen",brief.dining&&"Dining",brief.parking&&"Parking",
          brief.stairs&&"Staircase",brief.pooja&&"Pooja room",brief.store&&"Store",
          brief.balcony&&"Balcony",brief.garden&&"Garden"].filter(Boolean),
      } : {
        ...data,
        clientId: input.client ? saveClient(a, input.client) : data.clientId,
      });
      if (
        !d
          .prepare("SELECT 1 FROM clients WHERE id=? AND org=?")
          .get(value.clientId, org)
      )
        throw Error("MISSING");
      const key = p?.id || uid();
      if (p)
        d.prepare(
          "UPDATE projects SET data=?,clientId=? WHERE id=? AND org=?",
        ).run(encode(value), value.clientId, key, org);
      else
        d.prepare("INSERT INTO projects VALUES(?,?,?,?,0,NULL)").run(
          key,
          org,
          value.clientId,
          encode(value),
        );
      record(
        a,
        p ? "Edited" : "Created",
        value.name,
        key,
        p ? projectSchema.parse(p) : null,
        value,
      );
      if (!kit) return key;
      p = projects(org).find((item) => item.id === key);
    }
    if (!p) throw Error("MISSING");
    if (action === "archive") {
      d.prepare("UPDATE projects SET archived=? WHERE id=? AND org=?").run(
        Number(!p.archived),
        p.id,
        org,
      );
      record(
        a,
        p.archived ? "Restored" : "Archived",
        p.name,
        p.id,
        p.archived,
        !p.archived,
      );
      return p.id;
    }
    if (p.archived) throw Error("ARCHIVED");
    const t = diary?.task;
    if (t?.kind === "stock") {
      const ref = t.entry.material;
      const actual = of(p, "material").find((m) => m.id === ref.id);
      if (!actual || actual.name !== ref.name || actual.unit !== ref.unit)
        throw Error("ROSTER");
    }
    if (t?.kind === "roll") {
      const seen = new Set<string>();
      for (const { worker: w, status, units } of t.records) {
        if (seen.has(w.id)) throw Error("DUPLICATE");
        seen.add(w.id);
        const actual = of(p, "worker").find((x) => x.id === w.id);
        if (
          !actual ||
          w.name !== actual.name ||
          w.model !== actual.model ||
          w.rate !== actual.rate
        )
          throw Error("ROSTER");
        const before = of(p, "attendance").find(
          (x) => x.workerId === w.id && x.date === t.date,
        );
        if (
          before &&
          (before.status !== status ||
            before.units !==
              (w.model === "Piece rate" && status !== "Absent" ? units : 0))
        )
          throw Error("MARKED");
      }
    }
    if (action === "photo" && upload) {
      const f = file(a, p.id, upload, true);
      d.prepare("UPDATE projects SET cover=? WHERE id=? AND org=?").run(
        f.id,
        p.id,
        org,
      );
      record(a, "Edited", "Cover photo", p.id, p.cover, f.id);
      return p.id;
    }
    const origin = p;
    function save(
      k: keyof typeof schemas,
      fields: unknown,
      key?: string,
      p: Project = origin,
    ) {
      const old = key
        ? p!.rows.find((r) => r.id === key && r.kind === k)
        : undefined;
      if (key && !old) throw Error("MISSING");
      if (k === "technical" && (!crew || a.profile.role !== "engineer" || key))
        throw Error("AUTH");
      const value = schemas[k].parse(fields);
      const row = {
        ...value,
        kind: k,
        id: key || uid(),
        created: old?.created || now(),
        file: old?.file,
      } as Row;
      if (
        row.kind === "payment" &&
        row.reference &&
        ["Bank", "UPI", "Cheque"].includes(row.method) &&
        of(p!, "payment").some(
          (r) =>
            r.id !== key &&
            r.method === row.method &&
            r.reference.toLowerCase() === row.reference.toLowerCase(),
        )
      )
        throw Error("DUPLICATE");
      if (row.kind === "order") {
        if (!of(p!, "material").some((m) => m.id === row.materialId))
          throw Error("MISSING");
        if (
          action !== "receiveOrder" &&
          (key || row.received || row.movementId || row.receivedQty)
        )
          throw Error("INVALID");
      }
      if (row.kind === "decision" && action !== "invite" && action !== "revoke")
        throw Error("INVALID");
      if (row.kind === "design") {
        if (key || upload || geometry(row.model) || prayerConflict(row.model))
          throw Error("PLAN");
        const items = takeoff(row.model);
        if (
          items.length !== row.prices.length ||
          items.some((it, i) => row.prices[i].code !== it.code)
        )
          throw Error("INVALID");
        if (designValue(row) > 1e11) throw Error("LIMIT");
        row.revision = of(p!, "design").length + 1;
        row.date = today();
      }
      if (row.kind === "boq" && action !== "priceDesign") {
        row.designId = old?.kind === "boq" ? old.designId : undefined;
      }
      if (row.kind === "handover") {
        if (key) throw Error("INVALID");
        row.recipient = p.clientId;
        row.date = today();
      }
      if (row.kind === "plan") {
        if (key || upload || geometry(row.model) || prayerConflict(row.model))
          throw Error("PLAN");
        const history = of(p!, "plan");
        if (row.parentId && !history.some((r) => r.id === row.parentId))
          throw Error("MISSING");
        if (row.locked && review(row.model).length) throw Error("PLAN");
        row.revision = history.length + 1;
        row.date = today();
        row.name = "2D · v" + row.revision + (row.locked ? " ✓" : "");
      }
      if (row.kind === "task") {
        if (row.status === "Completed") row.percent = 100;
        else if (
          row.status === "Pending" ||
          row.status === "Skipped" ||
          row.percent === 100
        )
          row.percent = 0;
      }
      if (row.kind === "forecast" && (key || upload)) throw Error("INVALID");
      if (row.kind === "supplierPay") {
        if (key || upload) throw Error("INVALID");
        const bill = supplierBills(p!).find(
          (b) => b.purchase.id === row.purchaseId,
        );
        if (!bill) throw Error("MISSING");
        if (
          row.amount > bill.due ||
          row.date < bill.purchase.date ||
          row.date > today()
        )
          throw Error("PAYABLE");
      }
      if (
        row.kind === "material" &&
        old?.kind === "material" &&
        (old.unit !== row.unit || old.name !== row.name) &&
        of(p, "movement").some(
          (m) => m.materialId === old.id && (m.transfer || stored(m.type)),
        )
      )
        throw Error("TRANSFER");
      if (
        row.kind === "worker" &&
        old?.kind === "worker" &&
        old.work !== row.work &&
        of(p!, "wage").some((x) => x.workerId === row.id)
      )
        throw Error("SETTLEMENT");
      if (row.kind === "wage") {
        if (old?.kind === "wage" && old.workerId !== row.workerId)
          throw Error("SETTLEMENT");
        if (
          (row.type === "Deduction" && !row.notes.trim()) ||
          (row.date > today() &&
            of(p!, "worker").some((w) => w.id === row.workerId && w.work))
        )
          throw Error("SETTLEMENT");
      }
      if (row.kind === "movement") {
        if (stored(row.type) && action !== "storeMove") throw Error("INVALID");
        if (row.type === "Wastage" && (!row.notes.trim() || row.date > today()))
          throw Error("INVALID");
        if (row.transfer && action !== "transfer") throw Error("INVALID");
        if (row.orderRef && action !== "receiveOrder") throw Error("INVALID");
        if (
          old?.kind === "movement" &&
          (stored(old.type) ||
            old.transfer ||
            old.orderRef ||
            of(p!, "order").some((o) => o.movementId === old.id) ||
            of(p!, "supplierPay").some((s) => s.purchaseId === old.id))
        )
          throw Error("INVALID");
        if (row.paidNow !== undefined) {
          if (
            row.type !== "Purchase" ||
            row.clientOwned ||
            row.paidNow > line(row) ||
            (!row.supplier && row.paidNow < line(row))
          )
            throw Error("PAYABLE");
        }
        if (row.type === "Purchase" && !row.clientOwned && row.rate <= 0)
          throw Error("RATE");
        if (row.type !== "Purchase") row.rate = 0;
      }
      if (row.kind === "attendance" && row.status === "Absent") row.units = 0;
      if (row.kind === "technical" && row.release) {
        const target = p!.rows.find((r) => r.id === row.drawing);
        if (!target || (target.kind !== "plan" && target.kind !== "design"))
          throw Error("MISSING");
        if (
          activeRelease(p!)?.drawing === target.id ||
          target.revision !== row.release.revision ||
          row.decision !== "Approved" ||
          row.engineer !== a.profile.id
        )
          throw Error("CONFLICT");
        if (finalChecks(target.model).blocked.length) throw Error("PLAN");
        if (!upload || !/\.pdf$/i.test(upload.name)) throw Error("FILE");
        const bytes = Buffer.from(upload.data, "base64");
        if (
          bytes.length > 3 * 1024 * 1024 ||
          !bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) ||
          !bytes.subarray(-1024).includes("%%EOF")
        )
          throw Error("FILE");
      }
      if (k === "document" && !upload && !old?.file) throw Error("FILE");
      if (upload && action === "save")
        row.file = file(a, p!.id, upload, k === "progress" || k === "log");
      if (old) {
        p!.rows = p!.rows.map((r) => (r.id === key ? row : r));
        d.prepare(
          "UPDATE entries SET data=? WHERE org=? AND projectId=? AND id=?",
        ).run(encode(row), org, p!.id, row.id);
      } else {
        p!.rows.unshift(row);
        d.prepare("INSERT INTO entries VALUES(?,?,?,?,?,?)").run(
          row.id,
          org,
          p!.id,
          k,
          encode(row),
          row.created,
        );
      }
      const label =
        "name" in row
          ? row.name
          : "amount" in row
            ? k + " ₹" + row.amount
            : "stage" in row
              ? row.stage
              : k;
      record(a, old ? "Edited" : "Added", label, p!.id, old, row);
      return row.id;
    }
    let key = p.id;
    if (kit) {
      save("plan", { name: "2D", date: today(), model: kit.model, locked: false });
      if (!kit.schedule) {
        check(p);
        return key;
      }
    }
    if (action === "assistantBatch") {
      if (crew || a.profile.role !== "contractor") throw Error("AUTH");
      const q = z
        .object({
          text: z.string().min(1).max(500),
          day: z.string(),
          consent: z.array(z.string()).min(1).max(8),
        })
        .parse(data);
      const proposed = proposals(p, q.text);
      if (
        q.day !== today() ||
        !proposed.length ||
        encode(q.consent) !== encode(proposed.map((x) => x.label))
      )
        throw Error("CONFLICT");
      for (const row of proposed)
        key = save(row.kind, {
          ...row.value,
          date: q.day,
          notes: "Contractor confirmed · BuildAI",
        });
    } else if (action === "voiceBatch") {
      const entries = z
        .array(
          z.discriminatedUnion("kind", [
            z.object({
              kind: z.literal("payment"),
              amount: schemas.payment.shape.amount,
            }),
            z.object({
              kind: z.literal("expense"),
              amount: schemas.expense.shape.amount,
            }),
            z.object({
              kind: z.literal("attendance"),
              workerId: z.uuid(),
              status: schemas.attendance.shape.status,
            }),
          ]),
        )
        .min(1)
        .max(8)
        .parse(data.entries);
      for (const r of entries) {
        if (
          r.kind === "attendance" &&
          !of(p, "worker").some(
            (x) => x.id === r.workerId && !x.work && x.model === "Daily",
          )
        )
          throw Error("INVALID");
        key = save(r.kind, {
          ...r,
          date: today(),
          notes: "Voice",
          method: "Cash",
          category: "Other",
        });
      }
    } else if (action === "storeMove") {
      const r = z
        .object({
          materialId: z.uuid(),
          type: z.enum(["To warehouse", "From warehouse"]),
          quantity: schemas.movement.shape.quantity,
          own: z.literal(true),
          notes: schemas.movement.shape.notes,
        })
        .parse(data);
      const m = of(p, "material").find((m) => m.id === r.materialId);
      if (!m) throw Error("MISSING");
      if (
        r.type === "From warehouse" &&
        r.quantity > warehouse(projects(org), m)
      )
        throw Error("STOCK");
      key = save("movement", { ...r, date: today() });
    } else if (action === "transfer") {
      const details = z
        .object({
          materialId: z.uuid(),
          quantity: schemas.movement.shape.quantity,
          date: fieldDate,
          notes: z.string().trim().max(500).default(""),
          own: z.literal(true),
        })
        .parse(data);
      const to = projects(org).find(
        (x) =>
          x.id === id &&
          x.id !== p.id &&
          !x.archived &&
          x.status !== "Cancelled",
      );
      if (!to || p.status === "Cancelled" || upload) throw Error("MISSING");
      const material = of(p, "material").find(
        (m) => m.id === details.materialId,
      );
      if (!material) throw Error("MISSING");
      const stock = of(to, "material").find(
        (m) => m.name.toLowerCase() === material.name.toLowerCase(),
      );
      if (stock && stock.unit.toLowerCase() !== material.unit.toLowerCase())
        throw Error("TRANSFER");
      const transferId = uid();
      const common = {
        date: details.date,
        quantity: details.quantity,
        notes: details.notes,
      };
      const incomingId =
        stock?.id ||
        save(
          "material",
          { name: material.name, unit: material.unit, date: details.date },
          undefined,
          to,
        );
      key = save("movement", {
        ...common,
        type: "Reduce stock",
        materialId: material.id,
        transfer: { id: transferId, site: to.id, siteName: to.name },
      });
      save(
        "movement",
        {
          ...common,
          type: "Add stock",
          materialId: incomingId,
          transfer: { id: transferId, site: p.id, siteName: p.name },
        },
        undefined,
        to,
      );
      check(to);
    } else if (action === "saveSet") {
      const models = z.array(buildingSchema).min(1).max(2).parse(data.models);
      const seen = new Set<string>();
      for (const model of models) {
        const k = fingerprint(model);
        if (seen.has(k) || geometry(model) || review(model).length)
          throw Error("PLAN");
        seen.add(k);
        const old = of(p, "plan").find((r) => fingerprint(r.model) === k);
        key =
          old?.id ??
          save("plan", { name: "2D", date: today(), model, locked: false });
      }
    } else if (action === "priceDesign") {
      const design = of(p, "design").find((e) => e.id === id);
      if (
        !design ||
        !design.prices.length ||
        design.prices.some((e) => !e.rate)
      )
        throw Error("RATE");
      if (of(p, "boq").some((e) => e.designId)) throw Error("DUPLICATE");
      const items = takeoff(design.model);
      for (const [i, price] of design.prices.entries()) {
        const it = items[i];
        if (price.code !== it.code) throw Error("INVALID");
        save("boq", {
          date: today(),
          designId: id,
          quantity: price.quantity,
          rate: price.rate,
          unit: it.unit,
          name: it.en,
          category: it.category,
          source: "Design v" + design.revision,
          notes:
            it.formula +
            " · " +
            it.quantity +
            " " +
            it.unit +
            " · " +
            design.name,
        });
      }
    } else if (action === "retime") {
      if (data.asOf !== today()) throw Error("CONFLICT");
      const { changes } = projectSchedule(p);
      const submitted = z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            was: z.iso.date(),
            date: z.iso.date(),
            due: z.string(),
          }),
        )
        .parse(data.changes);
      if (
        !changes.length ||
        JSON.stringify(changes) !== JSON.stringify(submitted)
      )
        throw Error("CONFLICT");
      const existing = new Map(of(p, "task").map((t) => [t.id, t]));
      for (const item of changes)
        save(
          "task",
          { ...existing.get(item.id), date: item.date, due: item.due },
          item.id,
        );
    } else if (action === "template") {
      if (
        of(p, "task").length ||
        of(p, "boq").length ||
        of(p, "material").length ||
        of(p, "terms").length
      )
        throw Error("DUPLICATE");
      const src = projects(org).find(
        (x) => x.id === id && !x.archived && x.id !== p.id,
      );
      if (!src || !of(src, "task").length) throw Error("MISSING");
      const start = z.iso.date().parse(data.start),
        jobs = ordered(of(src, "task")),
        delta = span(jobs.map((t) => t.date).sort()[0], start);
      const newIds = new Map<string, string>();
      for (const r of jobs)
        newIds.set(
          r.id,
          save("task", {
            name: r.name,
            stage: r.stage,
            status: "Pending",
            date: shiftDate(r.date, delta),
            due: r.due ? shiftDate(r.due, delta) : "",
            dependency: r.dependency ? newIds.get(r.dependency) : "",
          }),
        );
      for (const r of of(src, "material"))
        save("material", {
          name: r.name,
          date: today(),
          unit: r.unit,
          threshold: r.threshold,
        });
      for (const r of of(src, "boq"))
        save("boq", {
          name: r.name,
          date: today(),
          unit: r.unit,
          rate: r.rate,
          quantity: r.quantity,
          category: r.category,
          source: "Template",
        });
    } else if (action === "schedule" || kit?.schedule) {
      if (of(p, "task").length) throw Error("DUPLICATE");
      const { start, days } = z
        .object({ start: z.iso.date(), days: z.number().int().min(1).max(365) })
        .parse(kit?.schedule ?? data);
      const at = (n: number) =>
        new Date(Date.parse(start) + n * 86400000).toISOString().slice(0, 10);
      let dependency = "";
      for (const [i, stage] of [
        "Site preparation",
        "Foundation",
        "Structure",
        "Brickwork",
        "Plumbing",
        "Electrical",
        "Plaster",
        "Flooring",
        "Painting",
        "Handover",
      ].entries()) {
        dependency = save("task", {
          name: stage,
          stage,
          date: at(i * days),
          due: at((i + 1) * days - 1),
          status: "Pending",
          dependency,
        });
      }
    } else if (action === "receiveOrder") {
      const order = of(p, "order").find((o) => o.id === id);
      if (!order || order.received) throw Error("DUPLICATE");
      const left = remaining(order);
      const part = z
        .object({
          quantity: schemas.order.shape.quantity.default(left),
          date: fieldDate.default(today()),
          paidNow: schemas.movement.shape.paidNow,
          reference: z.string().trim().max(180).default(""),
        })
        .parse(data);
      if (part.quantity > left || part.date < order.date || upload)
        throw Error("DELIVERY");
      const movementId = save("movement", {
        date: part.date,
        orderRef: order.id,
        paidNow: part.paidNow,
        materialId: order.materialId,
        quantity: part.quantity,
        rate: order.rate,
        type: "Purchase",
        supplier: order.name,
        notes: part.reference || order.notes,
      });
      const receivedQty =
        (Math.round((order.receivedQty ?? 0) * 1000) +
          Math.round(part.quantity * 1000)) /
        1000;
      save(
        "order",
        { ...order, receivedQty, received: part.quantity === left, movementId },
        order.id,
      );
    } else if (action === "invite") {
      const design = of(p, "design").find((r) => r.id === id);
      if (!design) throw Error("MISSING");
      key = token();
      save("decision", {
        date: today(),
        digest: hash(key),
        designId: design.id,
        name: p.name,
        estimate: designValue(design),
        progress: p.totals.progress,
        paid: p.totals.received,
        includeMoney: data.includeMoney === true,
        status: "Waiting",
        active: true,
        expires: Date.now() + 604800000,
      });
    } else if (action === "revoke") {
      const entry = of(p, "decision").find((r) => r.id === id);
      if (!entry) throw Error("MISSING");
      save("decision", { ...entry, active: false }, entry.id);
    } else if (action === "attendance") {
      const batch = z
        .array(schemas.attendance)
        .min(1)
        .max(400)
        .parse(data.records);
      for (const r of batch) {
        if (
          t?.kind === "roll" &&
          of(p, "attendance").some(
            (x) => x.workerId === r.workerId && x.date === r.date,
          )
        )
          continue;
        save(
          "attendance",
          r,
          of(p, "attendance").find(
            (x) => x.workerId === r.workerId && x.date === r.date,
          )?.id,
        );
      }
    } else if (action === "delete" && id && kind === "boq") {
      const old = p.rows.find((x) => x.kind === "boq" && x.id === id);
      if (!old) throw Error("MISSING");
      d.prepare("DELETE FROM entries WHERE org=? AND projectId=? AND id=?").run(
        org,
        p.id,
        id,
      );
      p.rows = p.rows.filter((x) => x.id !== id);
      record(a, "Removed", "BOQ", p.id, old, null);
    } else if (action === "save" && kind) key = save(kind, data, id);
    else throw Error("MISSING");
    check(p);
    if (diary)
      d.prepare("INSERT INTO diary_receipts VALUES(?,?,?,?)").run(
        diary.user,
        diary.nonce,
        digest,
        key,
      );
    return key;
  });
}

export function clientReview(input: unknown): ReviewData {
  const { key, reply } = z
    .object({
      key: z.string().regex(/^[a-f0-9]{64}$/),
      reply: z
        .object({
          status: z.enum(["Approved", "Changes"]),
          signed: z.string().trim().min(1).max(120),
          notes: z.string().trim().max(1000),
        })
        .optional(),
    })
    .parse(input);
  return txn(() => {
    const d = db();
    const found = d
      .prepare(
        "SELECT e.* FROM entries e JOIN projects p ON e.projectId=p.id AND e.org=p.org WHERE e.kind='decision' AND json_extract(e.data,'$.digest')=? AND p.archived=0",
      )
      .get(hash(key));
    if (!found) throw Error("MISSING");
    const review = JSON.parse(String(found.data)) as Row<"decision">;
    if (!review.active || review.expires <= Date.now()) throw Error("MISSING");
    const linked = d
      .prepare(
        "SELECT data FROM entries WHERE id=? AND projectId=? AND org=? AND kind='design'",
      )
      .get(review.designId, found.projectId, found.org);
    if (!linked) throw Error("MISSING");
    const version = JSON.parse(String(linked.data)) as Row<"design">;
    if (reply) {
      if (review.status !== "Waiting") throw Error("CONFLICT");
      const old = encode(review);
      Object.assign(review, reply, { replyAt: now() });
      d.prepare("UPDATE entries SET data=? WHERE id=? AND org=?").run(
        encode(review),
        review.id,
        found.org,
      );
      d.prepare("UPDATE orgs SET version=version+1 WHERE id=?").run(found.org);
      d.prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)").run(
        found.org,
        found.projectId,
        "client",
        now(),
        reply.status,
        "Design v" + version.revision,
        old,
        encode(review),
      );
    }
    return {
      name: review.name,
      revision: version.revision,
      model: version.model,
      finish: version.finish,
      rooms: version.rooms,
      status: review.status,
      progress: review.progress,
      ...(review.includeMoney
        ? { estimate: review.estimate, paid: review.paid }
        : {}),
    };
  });
}

// Crew cookies never authorize contractor operations. Only crewWrite constructs a
// crew change. Recheck the session, assignment and version inside the transaction.
export function teamAdmin(owner: string, input: unknown) {
  const q = z
    .discriminatedUnion("op", [
      z.object({ op: z.literal("list") }),
      z.object({
        op: z.literal("create"),
        project: z.uuid(),
        name: z.string().trim().min(2).max(70),
        role: z.enum(["staff", "supervisor", "engineer"]),
      }),
      z.object({
        op: z.literal("assign"),
        id: z.uuid(),
        sites: z.array(z.uuid()).min(1).max(100),
      }),
      z.object({ op: z.enum(["revoke", "reset"]), id: z.uuid() }),
    ])
    .parse(input);
  return txn(() => {
    const a = requireUser(owner),
      d = db();
    const list = () =>
      d
        .prepare(
          "SELECT u.id,u.name,u.role,c.project,c.login,c.initial FROM crew c JOIN users u ON c.userId=u.id WHERE u.org=? AND c.active=1 ORDER BY c.rowid DESC",
        )
        .all(a.org)
        .map((m) => ({
          ...m,
          id: String(m.id),
          name: String(m.name),
          role: String(m.role),
          project: String(m.project),
          login: String(m.login),
          sites: [
            m.project,
            ...d
              .prepare("SELECT site FROM assignments WHERE member=?")
              .all(m.userId ?? m.id)
              .map((x) => x.site),
          ],
        }));
    if (q.op === "assign") {
      const m = list().find((x) => x.id === q.id);
      const sites = new Set(
        projects(a.org)
          .filter((p) => !p.archived && p.status !== "Cancelled")
          .map((p) => p.id),
      );
      if (m?.role !== "supervisor" || q.sites.some((id) => !sites.has(id)))
        throw Error("AUTH");
      d.prepare("UPDATE crew SET project=? WHERE userId=?").run(
        q.sites[0],
        q.id,
      );
      d.prepare("DELETE FROM assignments WHERE member=?").run(q.id);
      for (const id of new Set(q.sites.slice(1)))
        if (id !== q.sites[0])
          d.prepare("INSERT INTO assignments VALUES(?,?)").run(q.id, id);
      record(a, "Team sites", String(m.name), q.sites[0], m.sites, q.sites);
      return { members: list() };
    }
    if (q.op === "list") return { members: list() };
    let pass = "",
      login = "",
      site = "",
      label = "";
    if (q.op === "create") {
      if (
        !projects(a.org).some(
          (p) => p.id === q.project && !p.archived && p.status !== "Cancelled",
        )
      )
        throw Error("MISSING");
      const members = list();
      if (members.length >= 100) throw Error("LIMIT");
      if (
        members.some(
          (x) =>
            x.project === q.project &&
            String(x.name).toLowerCase() === q.name.toLowerCase(),
        )
      )
        throw Error("DUPLICATE");
      const id = uid();
      login = randomBytes(5).toString("hex");
      pass = randomBytes(10).toString("base64url");
      d.prepare("INSERT INTO users VALUES(?,?,?,NULL,?,NULL,?)").run(
        id,
        a.org,
        q.name,
        secret(pass),
        q.role,
      );
      d.prepare("INSERT INTO crew VALUES(?,?,?,1,?)").run(
        id,
        login,
        q.project,
        Date.now() + 86400000,
      );
      site = q.project;
      label = q.name + " · " + q.role;
    } else {
      const member = list().find((m) => m.id === q.id);
      if (!member) throw Error("MISSING");
      site = String(member.project);
      label = String(member.name);
      d.prepare("DELETE FROM sessions WHERE userId=?").run(q.id);
      if (q.op === "reset") {
        pass = randomBytes(10).toString("base64url");
        login = String(member.login);
      }
      d.prepare("UPDATE crew SET active=?,initial=? WHERE userId=?").run(
        pass ? 1 : 0,
        pass ? Date.now() + 86400000 : 0,
        q.id,
      );
      d.prepare("UPDATE users SET password=? WHERE id=?").run(
        pass ? secret(pass) : null,
        q.id,
      );
    }
    record(a, "Team " + q.op, label, site, null, null);
    return { members: list(), pass, login };
  });
}
export function crewLogin(input: unknown) {
  const q = z
    .object({
      login: z.string().trim().toLowerCase().max(32),
      password: z.string().min(1).max(128),
      next: z.string().min(8).max(128).optional(),
    })
    .parse(input);
  return txn(() => {
    const d = db(),
      u = d
        .prepare(
          "SELECT u.id,u.password,c.initial FROM users u JOIN crew c ON u.id=c.userId WHERE c.login=? AND c.active=1",
        )
        .get(q.login);
    const expected = String(u?.password || ""),
      actual = secret(q.password, expected.split(":")[0] || token());
    if (
      !u ||
      expected.length !== actual.length ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
    )
      throw Error("LOGIN");
    if (u.initial) {
      if (+String(u.initial) < Date.now()) throw Error("LOGIN");
      if (!q.next || q.password === q.next) throw Error("NEW_PASSWORD");
      d.prepare("UPDATE users SET password=? WHERE id=?").run(
        secret(q.next),
        u.id,
      );
      d.prepare("UPDATE crew SET initial=0 WHERE userId=?").run(u.id);
    }
    const key = token();
    d.prepare("DELETE FROM sessions WHERE userId=? OR expires<=?").run(
      u.id,
      Date.now(),
    );
    d.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(key),
      u.id,
      Date.now() + 43200000,
    );
    return key;
  });
}
function crewSite(key: string, site?: string) {
  const a = sessionActor(key, true);
  const c = db()
    .prepare(
      "SELECT project FROM crew WHERE userId=? AND active=1 AND initial=0",
    )
    .get(a.profile.id);
  const allowed = new Set([c?.project]);
  if (c && a.profile.role === "supervisor")
    for (const r of db()
      .prepare("SELECT site FROM assignments WHERE member=?")
      .all(a.profile.id))
      allowed.add(r.site);
  const sites = projects(a.org).filter(
    (x) => allowed.has(x.id) && !x.archived && x.status !== "Cancelled",
  );
  const p =
    sites.find((x) => x.id === (site ?? c?.project)) ??
    (!site ? sites[0] : undefined);
  if (!p) throw Error("AUTH");
  const supervisor = a.profile.role === "supervisor";
  const tasks = of(p, "task").filter(
    (t) =>
      t.status !== "Skipped" &&
      (supervisor ||
        !t.assignee ||
        t.assignee.trim().toLowerCase() === a.profile.name.toLowerCase()),
  );
  return {
    a,
    p,
    supervisor,
    tasks,
    sites: sites.map(({ id, name }) => ({ id, name })),
  };
}
export function crewView(key: string, site?: string) {
  const { a, p, supervisor, tasks, sites } = crewSite(key, site);
  const engineer = a.profile.role === "engineer";
  const marks = of(p, "attendance").filter((m) => m.date === today());
  return {
    version: a.version,
    name: a.profile.name,
    site: p.name,
    siteId: p.id,
    sites,
    engineer,
    demo: a.profile.demo,
    currentRelease: engineer ? activeRelease(p)?.drawing : undefined,
    // A preview never gets a row ID, so it cannot enter the review workflow.
    samplePlan:
      engineer && a.profile.demo && !p.rows.some(r => r.kind === "plan" || r.kind === "design")
        ? candidates(fromProject(p)).find(m => !prayerConflict(m))
        : undefined,
    drawings: engineer
      ? [...of(p, "design"), ...of(p, "plan")].map(
          ({ id, name, revision, model, kind }) => ({
            kind,
            chosen: p.approvedId === id,
            id,
            name,
            revision,
            model,
            last: of(p, "technical").find(
              (t) => t.drawing === id && t.engineer === a.profile.id,
            )?.decision,
          }),
        )
      : [],
    day: today(),
    supervisor,
    tasks: (engineer ? [] : tasks).map(({ id, name, status, due }) => ({
      id,
      name,
      status,
      due,
    })),
    workers: supervisor
      ? of(p, "worker")
          .filter((w) => !w.work)
          .map((w) => ({
            id: w.id,
            name: w.name,
            piece: w.model === "Piece rate",
            mark: marks.find((m) => m.workerId === w.id)?.status,
          }))
      : [],
    stock: supervisor
      ? of(p, "material").map((m) => ({
          id: m.id,
          name: m.name,
          unit: m.unit,
          left: p.totals.stock.find((s) => s.id === m.id)!.left,
        }))
      : [],
  };
}
export function crewWrite(key: string, input: unknown) {
  const { a, p, supervisor, tasks } = crewSite(
    key,
    z.object({ siteId: z.uuid().optional() }).parse(input).siteId,
  );
  const { version, day } = z
    .object({ version: z.number().int(), day: z.iso.date() })
    .parse(input);
  if (day !== today() || a.version !== version) throw Error("CONFLICT");
  if (a.profile.role === "engineer") {
    const final = z.object({ op: z.string() }).parse(input).op === "release";
    const r = z
      .object({
        op: z.enum(["review", "release"]),
        drawing: z.uuid(),
        decision: z.enum(["Approved", "Changes"]),
        notes: z.string().trim().min(3).max(450),
      })
      .parse(input);
    const release = final ? releaseSchema.parse(input) : undefined;
    const upload = final
      ? requestSchema.shape.upload.parse((input as { upload?: unknown }).upload)
      : undefined;
    if (![...of(p, "design"), ...of(p, "plan")].some((x) => x.id === r.drawing))
      throw Error("MISSING");
    return change(
      key,
      {
        action: "save",
        projectId: p.id,
        version,
        kind: "technical",
        upload,
        data: {
          ...r,
          release: release ? { ...release, demo: a.profile.demo } : undefined,
          engineer: a.profile.id,
          name: a.profile.name,
          date: day,
        },
      },
      undefined,
      true,
    );
  }
  const q = z
    .discriminatedUnion("op", [
      z.object({
        op: z.literal("note"),
        name: z.string().trim().min(1).max(160),
        topic: z.enum(["work", "issue", "safety"]),
        upload: requestSchema.shape.upload,
      }),
      z.object({
        op: z.literal("task"),
        id: z.uuid(),
        status: z.enum(["In progress", "Blocked", "Completed"]),
      }),
      z.object({
        op: z.literal("stock"),
        id: z.uuid(),
        quantity: schemas.movement.shape.quantity,
        type: z.enum(["Add stock", "Consumption"]),
      }),
      z.object({
        op: z.literal("mark"),
        id: z.uuid(),
        status: schemas.attendance.shape.status,
        units: schemas.attendance.shape.units,
      }),
    ])
    .parse(input);
  const base = { version, projectId: p.id, action: "save" };
  const send = (fields: object) =>
    change(key, { ...base, ...fields }, undefined, true);
  if (q.op === "note")
    return send({
      kind: "log",
      upload: q.upload,
      data: {
        date: day,
        name: q.name,
        owner: a.profile.name,
        section: "Diary",
        topic: q.topic,
        status: "Recorded",
      },
    });
  if (q.op === "task") {
    const t = tasks.find((x) => x.id === q.id && x.status !== "Completed");
    if (!t) throw Error("MISSING");
    if (
      t.dependency &&
      q.status !== "Blocked" &&
      !of(p, "task").some(
        (x) =>
          x.id === t.dependency && ["Completed", "Skipped"].includes(x.status),
      )
    )
      throw Error("DEPENDENCY");
    return send({
      kind: "task",
      id: t.id,
      data: {
        ...t,
        status: q.status,
        percent: q.status === "Completed" ? 100 : Math.min(t.percent, 99),
      },
    });
  }
  if (!supervisor) throw Error("AUTH");
  if (q.op === "stock")
    return send({
      kind: "movement",
      data: {
        date: day,
        materialId: q.id,
        type: q.type,
        quantity: q.quantity,
        notes: a.profile.name,
      },
    });
  const worker = of(p, "worker").find((w) => w.id === q.id);
  if (!worker || worker.work) throw Error("MISSING");
  if (of(p, "attendance").some((m) => m.date === day && m.workerId === q.id))
    throw Error("MARKED");
  if (worker.model === "Piece rate" && q.status !== "Absent" && !q.units)
    throw Error("INVALID");
  return send({
    kind: "attendance",
    data: {
      date: day,
      workerId: q.id,
      status: q.status,
      units: worker.model === "Piece rate" ? q.units : 0,
    },
  });
}
