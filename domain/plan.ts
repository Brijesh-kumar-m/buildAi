import { validParcel, envelope } from "./parcel";
import { z } from "zod";
import type { ProjectInput } from "./model";

// The origin is the rear left plot corner. +Y points towards the road.
// Geometry is stored in feet, independently of the source units and the viewport.
export const types = [
  "Living",
  "Bedroom",
  "Kitchen",
  "Bath",
  "Dining",
  "Pooja",
  "Stairs",
  "Parking",
  "Passage",
  "Store",
  "Lounge",
  "Terrace",
  "Balcony",
  "Garden",
  "Study",
  "Utility",
] as const;
export type Space = (typeof types)[number];
export const labels: Record<Space, string> = {
  Living: "बैठक",
  Bedroom: "बेडरूम",
  Kitchen: "रसोई",
  Bath: "बाथरूम",
  Dining: "खाने की जगह",
  Pooja: "पूजा घर",
  Stairs: "सीढ़ी",
  Parking: "पार्किंग",
  Passage: "रास्ता",
  Store: "स्टोर",
  Lounge: "हॉल",
  Terrace: "छत",
  Balcony: "बालकनी",
  Garden: "बगीचा",
  Study: "पढ़ाई",
  Utility: "धुलाई की जगह",
};
// Residential counts include the ground level. Stored floor indexes start at zero.
export const hindiLevel = (index: number, short = false) =>
  short ? ["नीचे", "दूसरी", "तीसरी", "चौथी"][index]
    : ["नीचे की मंज़िल", "दूसरी मंज़िल", "तीसरी मंज़िल", "चौथी मंज़िल"][index];

export const directions = [
  "Unspecified",
  "North",
  "North East",
  "East",
  "South East",
  "South",
  "South West",
  "West",
  "North West",
] as const;
const distance = z.number().nonnegative().max(500).multipleOf(0.01);
const count = z.number().int().min(0).max(12);
export const briefSchema = z
  .object({
    site: z.object({
      heights: z.array(distance.min(8.5).max(18)).min(1).max(4),
      steps: z.number().int().min(12).max(32).multipleOf(2),
      plinth: distance.max(6), parapet: distance.min(0.5).max(6),
      surveyed: z.boolean(), roof: z.enum(["plain","tile","cool"]),
      rules: z.object({
        authority:z.string().trim().max(90),source:z.string().trim().max(160),date:z.string().max(10),
        coverage:z.number().positive().max(100).optional(),far:z.number().positive().max(30).optional(),
        height:distance.positive().optional(),front:distance.optional(),rear:distance.optional(),left:distance.optional(),right:distance.optional(),
        road:distance.optional(),minRoad:distance.optional(),maxRise:distance.positive().optional(),minTread:distance.positive().optional()
      })
    }).optional(),
    boundary: z
      .array(z.object({ x: distance, y: distance }))
      .min(3)
      .max(64)
      .optional(),
    taper: z.number().min(0).max(100).optional(),
    width: distance.min(12).max(150),
    depth: distance.min(15).max(200),
    floors: z.number().int().min(1).max(4),
    beds: count,
    baths: count,
    road: z.enum(directions),
    front: distance,
    rear: distance,
    left: distance,
    right: distance,
    parking: z.boolean(),
    kitchen: z.boolean(),
    dining: z.boolean(),
    pooja: z.boolean(),
    store: z.boolean(),
    garden: z.boolean(),
    balcony: z.boolean(),
    stairs: z.boolean(),
  })
  .refine(validParcel);
export const roomSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),
  type: z.enum(types),
  name: z.string().trim().max(36),
  x: distance,
  y: distance,
  w: distance.min(3),
  h: distance.min(3),
  doorWidth:distance.min(2).max(8).optional(),windowWidth:distance.min(1).max(14).optional(),
  paint:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  landing: z.literal(true).optional(),
  flow: z.boolean().optional(),
  door: z.number().min(0).max(1).optional(),
  window: z.enum(["auto", "off", "left", "right", "top", "bottom"]).optional(),
});
export const lineSchema = z.object({
  floor: z.number().int().min(0).max(3),
  layer: z.enum(["GUIDE", "WATER", "POWER", "MEASURE"]),
  a: z.object({ x: distance, y: distance }),
  b: z.object({ x: distance, y: distance }),
});
export type DraftLine = z.infer<typeof lineSchema>;
export const buildingSchema = z.object({
  lines: z.array(lineSchema).max(128).optional(),
  format: z.literal(1),
  brief: briefSchema,
  variant: z.number().int().min(0).max(2),
  floors: z.array(z.array(roomSchema).min(1).max(48)).min(1).max(4),
});
export type Room = z.infer<typeof roomSchema>;
export type Brief = z.infer<typeof briefSchema>;
export type Building = z.infer<typeof buildingSchema>;
export type Rect = Pick<Room, "x" | "y" | "w" | "h">;
export const fmt = (x: number) => Math.round(x * 100) / 100;
export const endX = (r: Rect) => fmt(r.x + r.w),
  endY = (r: Rect) => fmt(r.y + r.h);
export const box = (b: Brief): Rect =>
  b.boundary
    ? envelope(b)
    : {
        x: fmt(b.left + (b.taper ?? 0) / 2),
        y: b.rear,
        w: fmt(b.width - b.left - b.right - (b.taper ?? 0)),
        h: fmt(b.depth - b.rear - b.front),
      };
export const exterior = (t: Space) =>
  ["Parking", "Garden", "Terrace", "Balcony"].includes(t);
export function roomName(r: Room, hi: boolean) {
  return r.name || (hi ? labels[r.type] : r.type);
}
export function fromProject(p: ProjectInput): Brief {
  const factor = p.unit === "m" ? 1 / 0.3048 : p.unit === "yd" ? 3 : 1;
  return {
    width: Math.floor(p.width * factor * 100 + 0.000001) / 100,
    depth: Math.floor(p.length * factor * 100 + 0.000001) / 100,
    road: p.road,
    floors: p.floors,
    beds: p.bedrooms,
    baths: p.bathrooms,
    front: 0,
    rear: 0,
    left: 0,
    right: 0,
    parking: p.features.includes("Parking"),
    kitchen: p.features.includes("Kitchen"),
    dining: p.features.includes("Dining"),
    pooja: p.features.includes("Pooja room"),
    store: p.features.includes("Store"),
    garden: p.features.includes("Garden"),
    balcony: p.features.includes("Balcony"),
    stairs: p.floors > 1 || p.features.includes("Staircase"),
  };
}
export function area(rooms: Room[]) {
  return fmt(rooms.reduce((s, r) => s + (exterior(r.type) ? 0 : r.w * r.h), 0));
}
export function overlap(a: Rect, b: Rect) {
  return a.x < endX(b) && b.x < endX(a) && a.y < endY(b) && b.y < endY(a);
}
export function geometry(model: Building) {
  const bound = box(model.brief);
  if (
    model.lines?.some(
      (l) =>
        l.floor >= model.floors.length ||
        [l.a, l.b].some(
          (q) => q.x > model.brief.width || q.y > model.brief.depth,
        ) ||
        Math.hypot(l.a.x - l.b.x, l.a.y - l.b.y) < 0.01,
    )
  )
    return "BOUND";
  if (model.floors.length !== model.brief.floors) return "FLOORS";
  for (const floor of model.floors) {
    if (
      floor.length === 0 ||
      new Set(floor.map((r) => r.id)).size !== floor.length
    )
      return "ROOM";
    for (const [i, r] of floor.entries()) {
      if (r.w < 3 || r.h < 3) return "SIZE";
      if (
        r.x < bound.x ||
        r.y < bound.y ||
        endX(r) > endX(bound) ||
        endY(r) > endY(bound)
      )
        return "BOUND";
      if (floor.slice(i + 1).some((o) => overlap(o, r))) return "OVERLAP";
    }
  }
  return "";
}
export const minimum: Record<Space, [number, number]> = {
  Bedroom: [8, 9],
  Living: [8, 9],
  Kitchen: [6, 6],
  Bath: [4, 5],
  Pooja: [3.5, 3.5],
  Dining: [6, 7],
  Store: [3, 4],
  Stairs: [6, 10],
  Passage: [3, 3],
  Lounge: [6, 6],
  Parking: [8, 14],
  Garden: [3, 3],
  Terrace: [3, 3],
  Balcony: [3, 3],
  Study: [6, 6],
  Utility: [3, 3],
};
export type Side = "left" | "right" | "top" | "bottom";
export type Opening = {
  side: Side;
  start: number;
  size: number;
  to?: string;
  gate?: boolean;
  open?: boolean;
};
export type Access = { door?: Opening; window?: Opening };
export const sides: Side[] = ["top", "right", "bottom", "left"];
const publicSpace = (r: Room) =>
  ["Passage", "Living", "Dining", "Lounge", "Stairs"].includes(r.type) ||
  !!(r.flow && r.type === "Study");
export const horizontal = (s: Side) => s === "top" || s === "bottom";
export function outside(r: Room, b: Rect, side: Side) {
  return side === "top"
    ? r.y === b.y
    : side === "bottom"
      ? endY(r) === endY(b)
      : side === "left"
        ? r.x === b.x
        : endX(r) === endX(b);
}
export function openPair(a: Room, b: Room) {
  const shared = (r: Room) =>
    r.flow &&
    ["Living", "Dining", "Lounge", "Passage", "Kitchen", "Study"].includes(
      r.type,
    );
  return !!(
    shared(a) &&
    shared(b) &&
    !(a.type === "Kitchen" && b.type === "Passage")
  );
}
export const stairLanding = 3.1;
function join(r: Room, other: Room): Opening | undefined {
  const side: Side | undefined =
    r.x === endX(other)
      ? "left"
      : endX(r) === other.x
        ? "right"
        : r.y === endY(other)
          ? "top"
          : endY(r) === other.y
            ? "bottom"
            : undefined;
  if (!side) return;
  const across = horizontal(side),
    s = Math.max(0, across ? other.x - r.x : other.y - r.y);
  const e = Math.min(
    across ? r.w : r.h,
    across ? endX(other) - r.x : endY(other) - r.y,
  );
  // New stairs have a level landing at the road-facing end. Never
  // connect a neighbouring room to the half landing or the treads.
  const stairs =
    r.type === "Stairs" ? r : other.type === "Stairs" ? other : undefined;
  if (stairs?.landing) {
    if (across) {
      if (side !== (stairs === r ? "bottom" : "top")) return;
    } else {
      const lo = Math.max(s, endY(stairs) - r.y - stairLanding - 0.34);
      const hi = Math.min(e, endY(stairs) - r.y);
      if (fmt(hi - lo) < 3) return;
      return {
        side,
        start: fmt(lo + 0.2),
        size: fmt(Math.min(r.doorWidth??3, hi - lo - 0.4)),
        to: other.id,
      };
    }
  }
  const span = fmt(e - s);
  if (span < 3) return;
  if (openPair(r, other))
    return { side, start: fmt(s), size: span, to: other.id, open: true };
  const size = Math.min(
    span - 0.4,
    r.doorWidth ?? (["Bath", "Store", "Pooja"].includes(r.type)
      ? 2.5
      : r.type === "Passage"
        ? 3.7
        : 3),
  );
  return {
    side,
    start: fmt(s + 0.2 + (span - size - 0.4) * (r.door ?? 0.55)),
    size: fmt(size),
    to: other.id,
  };
}
// A connected door graph is derived from the walls, and recomputed on each edit.
export function openings(b: Brief, rooms: Room[], floor: number) {
  const bound = box(b);
  const result = new Map<string, Access>(rooms.map((r) => [r.id, {}]));
  const entry = rooms.find((r) =>
    !floor
      ? r.type === "Living" && outside(r, bound, "bottom")
      : r.type === "Stairs",
  );
  const seen = new Set<string>();
  if (entry) {
    seen.add(entry.id);
    if (!floor) {
      const size = Math.min(entry.doorWidth??3.5, entry.w - 0.5);
      result.get(entry.id)!.door = {
        side: "bottom",
        start: fmt(0.25 + (entry.w - size - 0.5) * (entry.door ?? 0.48)),
        size,
      };
    }
  }
  // Expand from circulation spaces first. Private rooms do not act as corridors.
  const ordered = [...rooms].sort(
    (a, b) => Number(b.type === "Passage") - Number(a.type === "Passage"),
  );
  for (const isPublic of [true, false]) {
    for (let pass = 0; pass < rooms.length; pass++) {
      let added = false;
      for (const r of ordered) {
        if (seen.has(r.id) || isPublic !== publicSpace(r)) continue;
        const parent = rooms
          .filter((o) => seen.has(o.id) && publicSpace(o) && join(r, o))
          .sort((a, b) =>
            r.type === "Terrace" && rooms.some((q) => q.flow)
              ? Number(b.type === "Lounge") - Number(a.type === "Lounge")
              : Number(b.type === "Passage") - Number(a.type === "Passage"),
          )[0];
        if (!parent) continue;
        result.get(r.id)!.door = join(r, parent);
        seen.add(r.id);
        added = true;
      }
      if (!added) break;
    }
  }
  for (const r of rooms) {
    const record = result.get(r.id)!;
    if (r.type === "Parking" && outside(r, bound, "bottom")) {
      record.door = {
        side: "bottom",
        start: 0.25,
        size: fmt(r.w - 0.5),
        gate: true,
      };
      seen.add(r.id);
    }
    if (exterior(r.type) || r.type === "Passage" || r.window === "off")
      continue;
    const edges = sides.filter(
      (s) =>
        record.door?.side !== s &&
        (outside(r, bound, s) ||
          (!!r.flow &&
            rooms.some(
              (t) =>
                t.type === "Terrace" &&
                ((s === "right" && endX(r) === t.x) ||
                  (s === "left" && endX(t) === r.x)) &&
                t.y <= r.y &&
                endY(t) >= endY(r) &&
                result.get(t.id)?.door?.to !== r.id,
            ))),
    );
    const side =
      r.window && r.window !== "auto"
        ? edges.find((s) => s === r.window)
        : edges[0];
    if (!side) continue;
    const span = horizontal(side) ? r.w : r.h;
    const size = Math.min(span - 0.8, r.windowWidth??(r.type === "Bath" ? 2.5 : 5));
    record.window = { side, size: fmt(size), start: fmt((span - size) / 2) };
  }
  return { entry, seen, result };
}
// Product preference in feet, measured between the nearest room edges.
// It is independent of the compass and is not a building code.
export const prayerGap = 5;
export function distanceBetween(a: Rect, b: Rect) {
  return Math.hypot(
    Math.max(0, a.x - endX(b), b.x - endX(a)),
    Math.max(0, a.y - endY(b), b.y - endY(a)),
  );
}
export function prayerChecks(m: Building) {
  const baths = m.floors.flatMap((rs, i) =>
    rs.filter((r) => r.type === "Bath").map((r) => ({ r, i })),
  );
  return m.floors.flatMap((rs, floor) =>
    rs
      .filter((r) => r.type === "Pooja")
      .map((room) => {
        const gaps = baths
          .filter((x) => x.i === floor)
          .map((x) => distanceBetween(room, x.r));
        const gap = gaps.length ? Math.min(...gaps) : undefined;
        const stacked = baths.some((x) => x.i !== floor && overlap(room, x.r));
        return {
          floor,
          room,
          gap,
          stacked,
          near: gap !== undefined && gap + 1e-8 < prayerGap,
        };
      }),
  );
}
export const prayerConflict = (m: Building) =>
  prayerChecks(m).some((x) => x.near || x.stacked);

export type Issue = {
  floor: number;
  room?: Room;
  key:
    | "width"
    | "prayerGap"
    | "prayerStack"
    | "path"
    | "stair"
    | "small"
    | "program"
    | "light"
    | "front"
    | "parking";
};
export function review(m: Building) {
  const issues: Issue[] = [],
    b = m.brief,
    flat = m.floors.flat();
  const count = (t: Space) => flat.filter((r) => r.type === t).length;
  if (
    count("Bedroom") !== b.beds ||
    count("Bath") !== b.baths ||
    (b.parking && !count("Parking")) ||
    (b.kitchen && !count("Kitchen")) ||
    (b.garden && !count("Garden")) ||
    (b.dining && !count("Dining")) ||
    (b.store && !count("Store")) ||
    (b.balcony && !count("Balcony")) ||
    (b.pooja && !count("Pooja"))
  )
    issues.push({ floor: 0, key: "program" });
  for (const { floor, room, near, stacked } of prayerChecks(m)) {
    if (near) issues.push({ floor, room, key: "prayerGap" });
    if (stacked) issues.push({ floor, room, key: "prayerStack" });
  }
  const anchor = m.floors[0].find((x) => x.type === "Stairs");
  for (const [f, rooms] of m.floors.entries()) {
    const access = openings(b, rooms, f);
    const stairs = rooms.filter((r) => r.type === "Stairs");
    if (
      (b.floors > 1 || b.stairs) &&
      (!anchor ||
        stairs.length !== 1 ||
        (["x", "y", "w", "h"] as const).some((k) => stairs[0][k] !== anchor[k]))
    )
      issues.push({ floor: f, key: "stair" });
    if (!access.entry) issues.push({ floor: f, key: "front" });
    for (const r of rooms) {
      const op=access.result.get(r.id);
      if((r.doorWidth && (op?.door?.size!==r.doorWidth||op.door.open||op.door.gate))||(r.windowWidth && op?.window?.size!==r.windowWidth)) issues.push({floor:f,room:r,key:"width"});
      const [w, h] = minimum[r.type];
      if (r.w < w || r.h < h) issues.push({ floor: f, room: r, key: "small" });
      if (!access.seen.has(r.id))
        issues.push({ floor: f, room: r, key: "path" });
      if (r.type === "Parking" && (f !== 0 || !outside(r, box(b), "bottom")))
        issues.push({ floor: f, room: r, key: "parking" });
      if (
        ["Bedroom", "Kitchen", "Living", "Lounge", "Study"].includes(r.type) &&
        !access.result.get(r.id)?.window
      )
        issues.push({ floor: f, room: r, key: "light" });
    }
  }
  return issues;
}

// Natural-language hints are proposals. Nothing changes until the user applies them.
export function numbers(s: string) {
  return s
    .toLowerCase()
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
}
export function dimensions(text: string) {
  const s = numbers(text);
  const match = s.match(
    /(\d+(?:\.\d+)?)\s*(?:ft|फीट|फुट|')?\s*(?:x|×|\*|by|बाय)\s*(\d+(?:\.\d+)?)/,
  );
  return match ? ([+match[1], +match[2]] as const) : undefined;
}
export function readBrief(text: string): Partial<Brief> {
  const s = numbers(text),
    out: Partial<Brief> = {};
  const size = dimensions(s);
  if (size) {
    out.width = size[0];
    out.depth = size[1];
  }
  const floors = s.match(/g\s*\+\s*(\d+)/),
    level = s.match(/(\d+)\s*(?:floor|storey|मंजि|मंज़ि|मंजील|मंज़ील|तल)/);
  if (floors) out.floors = 1 + Number(floors[1]);
  else if (level) out.floors = Number(level[1]);
  const bed = s.match(/(\d+)\s*(?:bed|bhk|बेड|कमरे|बीएचके)/),
    bath = s.match(/(\d+)\s*(?:bath|washroom|toilet|बाथ|शौचालय|टॉयलेट)/);
  if (bed) out.beds = +bed[1];
  if (bath) out.baths = +bath[1];
  const compass: [RegExp, Brief["road"]][] = [
    [/north[ -]?east|उत्तर[ -]?पूर्व/, "North East"],
    [/north[ -]?west|उत्तर[ -]?पश्चिम/, "North West"],
    [/south[ -]?west|दक्षिण[ -]?पश्चिम/, "South West"],
    [/south[ -]?east|दक्षिण[ -]?पूर्व/, "South East"],
    [/north|उत्तर/, "North"],
    [/south|दक्षिण/, "South"],
    [/east|पूर्व/, "East"],
    [/west|पश्चिम/, "West"],
  ];
  const road = compass.find(([re]) => re.test(s));
  if (road) out.road = road[1];
  for (const [field, pattern] of Object.entries({
    parking: "parking|पार्किंग",
    kitchen: "kitchen|रसोई|किचन",
    dining: "dining|खाने की जगह",
    stairs: "stairs?|सीढ़ी",
    pooja: "pooja|puja|पूजा|mandir|मंदिर",
    store: "store|स्टोर",
    garden: "garden|बगीचा",
    balcony: "balcony|बालकनी",
  })) {
    const re = "(?:" + pattern + ")";
    if (new RegExp(re).test(s))
      Object.assign(out, {
        [field]: !new RegExp(
          "(?:no|without|बिना)\\s+" + re + "|" + re + "\\s*(?:nahi|नहीं)",
        ).test(s),
      });
  }
  if (out.floors && out.floors > 1) out.stairs = true;
  return out;
}
