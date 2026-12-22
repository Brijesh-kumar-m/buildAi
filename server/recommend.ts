import { randomUUID, randomBytes } from "node:crypto";
import sharp from "sharp";
import { managed } from "./platform";
import { introduction } from "../domain/portfolio";
import { z } from "zod";
import { db, requireUser, txn } from "./db";
import type { Card, Inbox, Lead, Sample, Rating } from "../domain/customer";
const phone = z.string().regex(/^[6-9][0-9]{9}$/);
const fields = z.object({
  listed: z.boolean().optional(),
  name: z.string().trim().min(2).max(90),
  work: z.string().trim().min(2).max(450),
  area: z.string().trim().min(2).max(100),
  phone: z.union([phone, z.literal("")]),
});
function gallery(org: string) {
  return db()
    .prepare(
      "SELECT id,title,mime FROM portfolio_media WHERE org=? ORDER BY rowid DESC",
    )
    .all(org) as unknown as Sample[];
}
export function portfolioFile(link: string, id: string) {
  const r = db()
    .prepare(
      "SELECT p.mime,p.media FROM portfolio_media p JOIN business_cards b ON b.org=p.org WHERE b.link=? AND p.id=?",
    )
    .get(link, id);
  if (!r) throw Error("MISSING");
  return { bytes: new Uint8Array(r.media as Uint8Array), mime: String(r.mime) };
}
function card(link: string): Card {
  const row = db()
    .prepare(
      "SELECT org,info,photo IS NOT NULL as photo FROM business_cards WHERE link=?",
    )
    .get(link);
  if (!row) throw Error("MISSING");
  const samples = gallery(String(row.org)),
    reviews = db()
      .prepare(
        "SELECT stars,comment FROM customer_ratings WHERE org=? AND visible=1 ORDER BY rowid DESC LIMIT 24",
      )
      .all(row.org) as unknown as Rating[];
  return {
    ...(samples.length ? { gallery: samples } : {}),
    ...(reviews.length ? { reviews } : {}),
    ...fields.parse(JSON.parse(String(row.info))),
    photo: !!row.photo,
    link,
  };
}
export function cardImage(link: string) {
  const row = db()
    .prepare(
      "SELECT photo FROM business_cards WHERE link=? AND photo IS NOT NULL",
    )
    .get(link);
  if (!row) throw Error("MISSING");
  return new Uint8Array(row.photo as Uint8Array);
}
// The stable website belongs to the sole managed office. Never guess a
// destination on a multi-office or demo installation. Existing referral cards
// stay link-only until the owner opts into listing them on the website.
function office() {
  if (!managed) return;
  const rows = db().prepare("SELECT id FROM orgs WHERE demo=0 LIMIT 2").all();
  return rows.length === 1 ? String(rows[0].id) : undefined;
}
function destination(link: string) {
  if (link !== "portfolio") {
    const row = db()
      .prepare("SELECT org FROM business_cards WHERE link=?")
      .get(link);
    if (!row) throw Error("MISSING");
    return { org: String(row.org), published: link };
  }
  const org = office();
  if (!org) throw Error("MISSING");
  const row = db()
    .prepare("SELECT info,link FROM business_cards WHERE org=?")
    .get(org);
  if (row && !row.link) throw Error("MISSING");
  return {
    org,
    published:
      row && JSON.parse(String(row.info)).listed === true
        ? String(row.link)
        : undefined,
  };
}
export function visit(input: unknown) {
  const data = z
    .object({
      link: z.union([
        z.string().regex(/^[a-f0-9]{40}$/),
        z.literal("portfolio"),
      ]),
      lead: fields
        .omit({ listed: true })
        .extend({ phone, consent: z.literal(true) })
        .strict()
        .optional(),
    })
    .parse(input);
  const row = destination(data.link);
  if (!data.lead)
    return row.published
      ? card(row.published)
      : { ...introduction(true), link: "portfolio" };
  const { name, phone: mobile, area, work } = data.lead;
  const d = db();
  if (
    !d
      .prepare(
        "SELECT 1 FROM enquiries WHERE org=? AND phone=? AND name=? AND area=? AND work=? AND at>?",
      )
      .get(
        row.org,
        mobile,
        name,
        area,
        work,
        new Date(Date.now() - 300000).toISOString(),
      )
  ) {
    // Also limit persisted requests across serverless instances.
    const recent = d
      .prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN phone=? THEN 1 ELSE 0 END) AS same FROM enquiries WHERE org=? AND at>?",
      )
      .get(mobile, row.org, new Date(Date.now() - 60000).toISOString());
    if (Number(recent?.total) >= 25 || Number(recent?.same) >= 3)
      throw Error("WAIT");
    d.prepare("INSERT INTO enquiries VALUES(?,?,?,?,?,?,?,?)").run(
      randomUUID(),
      row.org,
      name,
      mobile,
      area,
      work,
      new Date().toISOString(),
      "new",
    );
  }
  return { ok: true };
}
// The dashboard needs a badge, not the full contact list or gallery.
export function enquirySummary(session: string) {
  const { org } = requireUser(session);
  const d = db();
  const count = d.prepare(
    "SELECT COUNT(*) AS n FROM (SELECT status FROM enquiries WHERE org=? ORDER BY at DESC LIMIT 500) WHERE status='new'",
  ).get(org);
  const published = !!d.prepare("SELECT link FROM business_cards WHERE org=?").get(org)?.link;
  return { published, count: Number(count?.n ?? 0) };
}

export async function business(
  session: string,
  input: unknown,
): Promise<Inbox> {
  const { org, profile } = requireUser(session);
  const request = z
    .discriminatedUnion("op", [
      z.object({ op: z.literal("read") }),
      z.object({ op: z.literal("hide") }),
      z.object({
        op: z.literal("sample"),
        title: z.string().trim().min(2).max(90),
        photo: z.string().base64().max(7000000),
        consent: z.literal(true),
      }),
      z.object({ op: z.literal("removeSample"), id: z.uuid() }),
      z.object({
        op: z.literal("moderate"),
        id: z.uuid(),
        visible: z.boolean(),
      }),
      z.object({
        op: z.literal("update"),
        id: z.uuid(),
        status: z.enum(["new", "called", "won", "closed"]),
      }),
      z.object({
        op: z.literal("publish"),
        info: fields,
        consent: z.literal(true),
        photo: z.string().base64().max(4000000).optional(),
        remove: z.boolean(),
      }),
    ])
    .parse(input);
  let photo: Buffer | undefined;
  let mime = "image/jpeg";
  if ((request.op === "publish" || request.op === "sample") && request.photo) {
    const bytes = Buffer.from(request.photo, "base64");
    if (
      request.op === "sample" &&
      bytes.length >= 32 &&
      bytes.toString("ascii", 4, 8) === "ftyp" &&
      ["mp41", "mp42", "isom", "iso2", "avc1"].includes(
        bytes.toString("ascii", 8, 12),
      )
    ) {
      mime = "video/mp4";
      photo = bytes;
    } else
      try {
        const image = sharp(Buffer.from(request.photo, "base64"), {
          limitInputPixels: 16000000,
        });
        if (
          !["jpeg", "png", "webp"].includes(
            (await image.metadata()).format || "",
          )
        )
          throw Error();
        photo = await image
          .rotate()
          .resize(1200, 850, { fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
      } catch {
        throw Error("FILE");
      }
  }
  return txn(() => {
    const d = db();
    if (
      ["sample", "removeSample", "moderate"].includes(request.op) &&
      !d
        .prepare(
          "SELECT 1 FROM business_cards WHERE org=? AND link IS NOT NULL",
        )
        .get(org)
    )
      throw Error("MISSING");
    if (request.op === "sample") {
      if (!photo) throw Error("FILE");
      if (gallery(org).length >= 6) throw Error("LIMIT");
      d.prepare("INSERT INTO portfolio_media VALUES(?,?,?,?,?)").run(
        randomUUID(),
        org,
        request.title,
        mime,
        photo,
      );
    } else if (request.op === "removeSample") {
      if (
        !d
          .prepare("DELETE FROM portfolio_media WHERE org=? AND id=?")
          .run(org, request.id).changes
      )
        throw Error("MISSING");
    } else if (request.op === "moderate") {
      if (
        !d
          .prepare("UPDATE customer_ratings SET visible=? WHERE org=? AND id=?")
          .run(Number(request.visible), org, request.id).changes
      )
        throw Error("MISSING");
    } else if (request.op === "publish") {
      d.prepare(
        "INSERT INTO business_cards VALUES(?,?,?,?) ON CONFLICT(org) DO UPDATE SET link=COALESCE(business_cards.link,excluded.link),info=excluded.info,photo=CASE WHEN ? THEN excluded.photo ELSE business_cards.photo END",
      ).run(
        org,
        randomBytes(20).toString("hex"),
        JSON.stringify(request.info),
        photo ?? null,
        Number(!!photo || request.remove),
      );
    } else if (request.op === "hide") {
      if (office() === org)
        d.prepare(
          "INSERT OR IGNORE INTO business_cards(org,link,info,photo) VALUES(?,NULL,?,NULL)",
        ).run(org, JSON.stringify(introduction(true)));
      d.prepare("UPDATE customer_ratings SET visible=0 WHERE org=?").run(org);
      d.prepare("DELETE FROM portfolio_media WHERE org=?").run(org);
      d.prepare(
        "UPDATE business_cards SET link=NULL, photo=NULL WHERE org=?",
      ).run(org);
    } else if (
      request.op === "update" &&
      !d
        .prepare("UPDATE enquiries SET status=? WHERE org=? AND id=?")
        .run(request.status, org, request.id).changes
    )
      throw Error("MISSING");
    if (request.op !== "read")
      d.prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)").run(
        org,
        null,
        profile.id,
        new Date().toISOString(),
        "Business card",
        request.op,
        "null",
        "null",
      );
    const c = d
      .prepare(
        "SELECT link,info,photo IS NOT NULL AS photo FROM business_cards WHERE org=?",
      )
      .get(org);
    return {
      portfolio: office() === org,
      paused: Boolean(c && !c.link),
      ratings: d
        .prepare(
          "SELECT id,stars,comment,visible FROM customer_ratings WHERE org=? ORDER BY rowid DESC",
        )
        .all(org) as unknown as Inbox["ratings"],
      card: c
        ? {
            ...fields.parse(JSON.parse(String(c.info))),
            link: c.link ? String(c.link) : undefined,
            photo: !!c.photo,
            gallery: gallery(org),
          }
        : { name: profile.name, phone: "", area: "", work: "", photo: false },
      leads: d
        .prepare(
          "SELECT id,name,phone,area,work,at,status FROM enquiries WHERE org=? ORDER BY at DESC LIMIT 500",
        )
        .all(org) as unknown as Lead[],
    };
  });
}
