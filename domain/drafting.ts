import {
  type Building,
  type Room,
  type Side,
  box,
  fmt,
  endX,
  endY,
  outside,
  horizontal,
  openings,
  roomName,
} from "./plan";
import { stairFrame } from "./stair";
import { outline } from "./parcel";
import { wallParts } from "./walls";

export function measure(feet: number) {
  const inches = Math.round(feet * 12);
  return Math.abs(feet - inches / 12) < 0.005
    ? Math.floor(inches / 12) + "′" + (inches % 12 ? (inches % 12) + "″" : "")
    : feet + "′";
}
export function chains(m: Building, f: number, side: Side) {
  const horizontalAxis = horizontal(side),
    b = box(m.brief);
  const ticks = new Set<number>([
    0,
    horizontalAxis ? m.brief.width : m.brief.depth,
  ]);
  for (const r of m.floors[f])
    if (outside(r, b, side)) {
      ticks.add(horizontalAxis ? r.x : r.y);
      ticks.add(horizontalAxis ? endX(r) : endY(r));
    }
  return [...ticks].sort((a, b) => a - b);
}
export function openingPoint(r: Room, side: Side, start: number) {
  return [
    side === "left" ? r.x : side === "right" ? endX(r) : fmt(r.x + start),
    side === "top" ? r.y : side === "bottom" ? endY(r) : fmt(r.y + start),
  ];
}
// DXF R12 in model space. One drawing unit = one foot. Model +Y points
// to the road, so coordinates are reflected into CAD's +Y-up frame.
export function cadFloor(m: Building, f: number) {
  const H = m.brief.depth,
    W = m.brief.width,
    rooms = m.floors[f],
    u = Math.max(0.74, Math.max(H, W) / 50);
  const list: string[] = [];
  function push(...fields: (string | number)[]) {
    list.push(
      ...fields.map((v) =>
        typeof v === "number" ? String(Number(v.toFixed(5))) : v,
      ),
    );
  }
  const layers: Record<string, number> = {
    SITE: 8,
    WALL: 7,
    DOOR: 30,
    WINDOW: 4,
    DIMS: 3,
    ROOM: 7,
    STAIR: 8,
    NOTES: 2,
    GUIDE: 8,
    WATER: 5,
    POWER: 1,
    MEASURE: 3,
  };
  push(
    0,
    "SECTION",
    2,
    "HEADER",
    9,
    "$ACADVER",
    1,
    "AC1009",
    9,
    "$MEASUREMENT",
    70,
    0,
    0,
    "ENDSEC",
    0,
    "SECTION",
    2,
    "TABLES",
    0,
    "TABLE",
    2,
    "LTYPE",
    70,
    1,
    0,
    "LTYPE",
    2,
    "CONTINUOUS",
    70,
    0,
    3,
    "Solid",
    72,
    65,
    73,
    0,
    40,
    0,
    0,
    "ENDTAB",
    0,
    "TABLE",
    2,
    "LAYER",
    70,
    Object.keys(layers).length,
  );
  for (const [name, color] of Object.entries(layers))
    push(0, "LAYER", 2, name, 70, 0, 62, color, 6, "CONTINUOUS");
  push(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  function line(layer: string, x: number, y: number, x2: number, y2: number) {
    push(
      0,
      "LINE",
      8,
      layer,
      10,
      x,
      20,
      H - y,
      30,
      0,
      11,
      x2,
      21,
      H - y2,
      31,
      0,
    );
  }
  function label(
    layer: string,
    x: number,
    y: number,
    t: string,
    size: number,
    rotation = 0,
  ) {
    const text = t
      .replace(/[^ -~]/g, " ")
      .replace(/%/g, " ")
      .trim();
    if (text)
      push(
        0,
        "TEXT",
        8,
        layer,
        10,
        x,
        20,
        H - y,
        30,
        0,
        40,
        size,
        1,
        text,
        50,
        rotation,
        72,
        1,
        73,
        2,
        11,
        x,
        21,
        H - y,
        31,
        0,
      );
  }
  function rect(layer: string, x: number, y: number, w: number, h: number) {
    line(layer, x, y, x + w, y);
    line(layer, x + w, y, x + w, y + h);
    line(layer, x + w, y + h, x, y + h);
    line(layer, x, y + h, x, y);
  }
  for (const { floor, layer, a, b } of m.lines ?? [])
    if (floor === f) {
      line(layer, a.x, a.y, b.x, b.y);
      if (layer === "MEASURE")
        label(
          layer,
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          fmt(Math.hypot(b.x - a.x, b.y - a.y)) + " ft",
          0.55 * u,
        );
    }
  const loop = outline(m.brief);
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length];
    line("SITE", p.x, p.y, q.x, q.y);
  });
  for (const part of wallParts(m, f)) {
    const { x, z, alongX, length, kind } = part;
    if (kind === "door" || kind === "window") continue;
    const w = kind === "rail" ? 0.1 : part.outside ? 0.48 : 0.32;
    rect(
      "WALL",
      x - (alongX ? length : w) / 2,
      z - (alongX ? w : length) / 2,
      alongX ? length : w,
      alongX ? w : length,
    );
  }
  const { result } = openings(m.brief, rooms, f);
  for (const r of rooms) {
    const a = result.get(r.id)!;
    const x = r.x + r.w / 2,
      y = r.y + r.h / 2;
    const name = /^[ -~]+$/.test(roomName(r, false))
      ? roomName(r, false)
      : r.type;
    const size = Math.min(0.76 * u, r.w / (0.75 * Math.max(name.length, 10)));
    label("ROOM", x, y - size * 0.8, name.toUpperCase(), size);
    label("ROOM", x, y + size * 0.8, r.w + "' x " + r.h + "'", size * 0.8);
    if (r.type === "Stairs" && r.landing) {
      const count=m.brief.site?.steps??18; const { x, z, w, d, run } = stairFrame(r,10,count);
      for (let i = 0; i <= count/2; i++)
        line("STAIR", x, z + 2.45 + i * run, x + w, z + 2.45 + i * run);
      line("STAIR", x + w / 2, z + 2.45, x + w / 2, z + d);
    } else if (r.type === "Stairs")
      for (let i = 1; i < 11; i++)
        line(
          "STAIR",
          r.x + 0.25,
          r.y + (r.h * i) / 11,
          endX(r) - 0.25,
          r.y + (r.h * i) / 11,
        );
    for (const o of [a.window, a.door]) {
      if (!o || o.open || o.gate) continue;
      const [ax, ay] = openingPoint(r, o.side, o.start);
      const h = horizontal(o.side),
        dir = o.side === "left" || o.side === "top" ? 1 : -1;
      if (o === a.window) {
        for (const offset of [-0.17, 0, 0.17])
          line(
            "WINDOW",
            ax + (h ? 0 : offset),
            ay + (h ? offset : 0),
            ax + (h ? o.size : offset),
            ay + (h ? offset : o.size),
          );
      } else if (r.type !== "Passage") {
        const radius = Math.min(o.size, (h ? r.h : r.w) - 0.25);
        line(
          "DOOR",
          ax,
          ay,
          ax + (h ? 0 : radius * dir),
          ay + (h ? radius * dir : 0),
        );
        const start = { top: 270, bottom: 0, left: 270, right: 180 }[o.side];
        push(
          0,
          "ARC",
          8,
          "DOOR",
          10,
          ax,
          20,
          H - ay,
          30,
          0,
          40,
          radius,
          50,
          start,
          51,
          start + 90,
        );
        if (!o.to) label("NOTES", ax + o.size / 2, ay + u, "ENTRY", 0.65 * u);
      }
    }
  }
  function dimension(ticks: number[], vert: boolean, d: number) {
    const a = vert ? d : 0,
      b = vert ? 0 : d;
    line("DIMS", a, b, vert ? d : W, vert ? H : d);
    ticks.forEach((v, i) => {
      const x = a + (vert ? 0 : v),
        y = b + (vert ? v : 0);
      line("DIMS", x - 0.28 * u, y + 0.28 * u, x + 0.28 * u, y - 0.28 * u);
      if (i) {
        const delta = fmt(v - ticks[i - 1]);
        label(
          "DIMS",
          vert ? d - 0.8 * u : x - delta / 2,
          vert ? y - delta / 2 : d - 0.8 * u,
          delta + "'",
          Math.min(0.76 * u, delta / 4),
          vert ? 90 : 0,
        );
      }
    });
  }
  dimension(chains(m, f, "top"), false, -1.5 * u);
  dimension(chains(m, f, "left"), true, -1.5 * u);
  dimension([0, W], false, -4 * u);
  dimension([0, H], true, -4 * u);
  label("NOTES", W / 2, H + 3 * u, "ROAD / FRONT", 0.9 * u);
  label(
    "NOTES",
    W / 2,
    H + 5 * u,
    "FLOOR " + f + " | 1 UNIT = 1 FT | CONCEPT ONLY",
    0.65 * u,
  );
  label(
    "NOTES",
    W / 2,
    H + 6.4 * u,
    "SCHEMATIC WALLS - ENGINEER REVIEW REQUIRED",
    0.55 * u,
  );
  push(0, "ENDSEC", 0, "EOF");
  return list.join("\r\n") + "\r\n";
}
