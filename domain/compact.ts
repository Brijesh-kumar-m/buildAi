import { placePrayerRoom } from "./vastu";
import {
  openings,
  type Room,
  type Space,
  type Brief,
  type Building,
  fmt,
  box,
  minimum,
  geometry,
  buildingSchema,
} from "./plan";

// Fit a rear row of habitable rooms and a short service spine around one
// shared space. Keep a separate candidate for people who prefer closed rooms.
type Zone = { type: Space; x: number; y: number; w: number; h: number };
const target: Partial<Record<Space, number>> = {
  Bedroom: 145,
  Study: 84,
  Bath: 43,
  Kitchen: 98,
  Utility: 43,
  Pooja: 26,
  Store: 30,
  Stairs: 76,
  Dining: 143,
  Living: 192,
  Lounge: 182,
};
const weight: Partial<Record<Space, number>> = {
  Bedroom: 12,
  Kitchen: 10,
  Study: 10,
  Bath: 6.5,
  Pooja: 4,
  Store: 4,
  Utility: 5,
  Stairs: 11,
  Terrace: 8,
};
const total = (spaces: Space[], want: boolean) =>
  spaces.reduce((n, t) => n + (want ? (weight[t] ?? 8) : minimum[t][1]), 0);
function stack(
  types: Space[],
  x: number,
  y: number,
  w: number,
  h: number,
): Zone[] | undefined {
  if (!h) return types.length ? undefined : [];
  if (
    !types.length ||
    types.some((t) => minimum[t][0] > w) ||
    total(types, false) > h
  )
    return;
  const result: Zone[] = [];
  for (let i = 0; i < types.length; i++) {
    const type = types[i],
      left = types.slice(i);
    const min = total(left, false),
      pref = total(left, true);
    const amount =
      h < pref
        ? minimum[type][1] +
          ((h - min) * ((weight[type] ?? 8) - minimum[type][1])) /
            Math.max(0.1, pref - min)
        : ((weight[type] ?? 8) * h) / pref;
    const size =
      i === types.length - 1
        ? h
        : Math.max(
            minimum[type][1],
            Math.min(
              Math.round(amount * 4) / 4,
              fmt(h - total(left.slice(1), false)),
            ),
          );
    result.push({ type, x, y, w, h: size });
    y = fmt(y + size);
    h = fmt(h - size);
  }
  return result;
}
function score(zones: Zone[], work: boolean) {
  let sum = 0;
  for (const r of zones) {
    const a = r.w * r.h,
      goal = target[r.type];
    if (goal) sum += (Math.abs(a - goal) / goal) * (r.type === "Bath" ? 7 : 3);
    if (r.type === "Passage") sum += a * 0.16;
    if (r.type === "Study" && work) sum -= 3;
    if (r.type === "Utility" || r.type === "Store") sum += 0.7;
    if (r.type === "Dining" && r.w < 9) sum += 8;
    sum += Math.max(0, Math.max(r.w / r.h, r.h / r.w) - 2) * 2;
  }
  return sum;
}
export function compactPlan(b: Brief, variant: number): Building | undefined {
  const bound = box(b),
    { w: W, h: H } = bound;
  if (
    W < 14 ||
    W > 44 ||
    H < 27 ||
    H > 65 ||
    !b.beds ||
    b.beds > b.floors * 2 ||
    b.baths > 2 * b.floors ||
    (b.garden && b.parking) ||
    (b.floors === 1 && b.balcony && (b.garden || b.parking))
  )
    return;
  const work = variant === 1;
  const mirrored = work;
  const stairs = b.stairs || b.floors > 1;
  const firstDepth = b.parking
    ? H < 38
      ? 14
      : 15
    : Math.max(9, Math.min(13, Math.round(H * 0.26)));
  const stairDepth = stairs
    ? H - firstDepth >= 34
      ? 13.5
      : H - firstDepth >= 23
        ? 11
        : 10
    : 0;
  const spine = stairs
    ? W >= 26
      ? 7
      : W <= 15.5
        ? 6
        : 6.5
    : Math.min(7, Math.max(4.5, Math.floor(W * 0.28)));
  const park = b.parking
    ? Math.min(10, Math.max(8.5, W - 11))
    : b.garden || (b.balcony && b.floors === 1)
      ? 5
      : 0;
  if (W - park < 8) return;
  const share = (n: number, f: number, offset: number) =>
    Math.floor(n / b.floors) + Number((f + offset) % b.floors < n % b.floors);
  let best: { score: number; model: Building } | undefined;
  for (const offset of [
    ...new Set([work ? 0 : b.floors - 1, 0, b.floors - 1]),
  ]) {
    const floors: Room[][] = [];
    let cost = offset === (work ? 0 : b.floors - 1) ? 0 : 8;
    for (let f = 0; f < b.floors; f++) {
      const beds = share(b.beds, f, offset),
        baths = share(b.baths, f, offset);
      if (!beds) break;
      const front = f ? Math.min(8, spine) : park;
      let winner: { score: number; rows: Room[] } | undefined;
      for (const rearDepth of [12.5, 11, 10, 9, 14, 15]) {
        const mid = fmt(H - firstDepth - rearDepth),
          free = fmt(mid - stairDepth);
        if (free < 0 || (free > 0 && free < 3.5)) continue;
        const kitchen = !f && b.kitchen;
        const rearChoices: Space[][] =
          beds === 2
            ? [["Bedroom", "Bedroom"]]
            : [
                ...(kitchen ? [["Bedroom", "Kitchen"] as Space[]] : []),
                ["Bedroom", "Study"],
                ...(f ? [["Bedroom", "Terrace"] as Space[]] : []),
                ...(baths ? [["Bedroom", "Bath"] as Space[]] : []),
                ["Bedroom"],
              ];
        for (const rear of rearChoices) {
          const split =
            rear.length === 1
              ? W
              : Math.min(
                  W - minimum[rear[1]][0],
                  Math.max(
                    W <= 16 ? spine + 3 : 8,
                    Math.round(W * (rear[1] === "Bedroom" ? 0.48 : 0.55) * 2) /
                      2,
                  ),
                );
          if (split < 8 || (rear.length === 1 && W > 18)) continue;
          const row: Zone[] = [
            { type: "Bedroom", x: 0, y: 0, w: split, h: rearDepth },
          ];
          if (rear[1])
            row.push({
              type: rear[1],
              x: split,
              y: 0,
              w: fmt(W - split),
              h: rearDepth,
            });
          const services: Space[] = Array.from(
            { length: baths - Number(rear[1] === "Bath") },
            () => "Bath",
          );
          if (!f && b.pooja) services.push("Pooja");
          if (!f && b.store) services.push("Store");
          for (let i = 0; i <= services.length; i++) {
            const left = services.slice(0, i),
              right = services.slice(i);
            if (kitchen && !rear.includes("Kitchen")) right.push("Kitchen");
            if (free - total(left, true) >= 4)
              left.push(left.includes("Store") || !work ? "Utility" : "Store");
            if (!left.length && free) left.push("Utility");
            const leftStack = stack(left, 0, rearDepth, spine, free);
            if (!leftStack) continue;
            if (stairs)
              leftStack.push({
                type: "Stairs",
                x: 0,
                y: fmt(H - firstDepth - stairDepth),
                w: spine,
                h: stairDepth,
              });
            // On the upper floor shorten the passage by moving a room to the rear
            // of the stair. On narrow lots keep an uninterrupted side for daylight.
            for (const rw of [
              ...new Set([
                0,
                Math.max(4, Math.min(11, fmt(W - spine - (f ? 4 : 10.5)))),
                fmt(W - spine - 3.5),
                Math.min(9, Math.floor(W / 3)),
              ]),
            ]) {
              const center = fmt(W - spine - rw);
              if (center < 3.5 || rw > 19 || (!rw && right.length)) continue;
              const rooms = [...right];
              const residual = mid - total(rooms, true);
              if (f && rw >= 5 && center >= 8 && !rooms.length) {
                rooms.push("Terrace");
              } else if (rw) {
                if (
                  residual >= 8 &&
                  rw >= 6 &&
                  !rooms.includes("Study") &&
                  !rear.includes("Study") &&
                  (work || f || !rooms.length)
                )
                  rooms.push("Study");
                if (mid - total(rooms, true) >= 4.5)
                  rooms.unshift(
                    rooms.includes("Utility") ? "Store" : "Utility",
                  );
                if (!rooms.length) rooms.push("Store");
              }
              const rightStack = rw
                ? stack(rooms, fmt(W - rw), rearDepth, rw, mid)
                : [];
              if (!rightStack) continue;
              let hub: Space =
                !f && center >= 8 && mid >= 9
                  ? "Dining"
                  : center >= 6 && (!rw || rooms[0] === "Terrace") && mid >= 7
                    ? "Study"
                    : "Passage";
              if (!f && b.dining && hub !== "Dining") continue;
              if (
                (hub === "Passage" && center > 6) ||
                (hub === "Study" && rear.includes("Study"))
              )
                continue;
              if (Math.min(W - rw, W) - Math.max(front, spine) < 3) continue;
              const zones = [
                ...row,
                ...leftStack,
                ...rightStack,
                { type: hub, x: spine, y: rearDepth, w: center, h: mid },
              ] as Zone[];
              if (front)
                zones.push({
                  type: f
                    ? b.balcony
                      ? "Balcony"
                      : "Terrace"
                    : b.parking
                      ? "Parking"
                      : b.garden
                        ? "Garden"
                        : "Balcony",
                  x: 0,
                  y: H - firstDepth,
                  w: front,
                  h: firstDepth,
                });
              zones.push({
                type: f ? "Lounge" : "Living",
                x: front,
                y: H - firstDepth,
                w: W - front,
                h: firstDepth,
              });
              const value =
                score(zones, work) +
                (hub === "Study" ? Math.max(0, center - 11) * 2 : 0) +
                (hub === "Dining" ? Math.max(0, center - 12) * 2 : 0) +
                (rear[1] === "Terrace" ? 4 : 0) +
                (f && rooms[0] === "Terrace" ? Math.abs(rw - 7) * 0.43 : 0) +
                (rear[1] === "Study" && !work ? 3 : 0) +
                (kitchen && rear[1] === "Kitchen" && W >= 24 ? 4 : 0) +
                (!f && hub !== "Dining" ? 5 : 0) +
                zones.length * 0.32;
              if (winner && value >= winner.score) continue;
              const rows: Room[] = zones.map((z, j) => ({
                ...z,
                ...(z.type === "Stairs" ? { landing: true as const } : {}),
                id: "L" + f + "R" + j,
                name: "",
                x: fmt(bound.x + (mirrored ? W - z.x - z.w : z.x)),
                y: fmt(bound.y + z.y),
                w: fmt(z.w),
                h: fmt(z.h),
                ...(["Living", "Lounge", "Dining", "Passage"].includes(
                  z.type,
                ) ||
                (z.type === "Kitchen" && !work) ||
                (hub === "Study" && z.type === "Study" && z.x === spine)
                  ? { flow: true }
                  : {}),
              }));
              const test: Building = {
                format: 1,
                brief: { ...b, floors: 1 },
                variant,
                floors: [rows],
              };
              if (
                geometry(test) ||
                rows.some(
                  (r) => minimum[r.type][0] > r.w || minimum[r.type][1] > r.h,
                )
              )
                continue;
              const graph = openings(b, rows, f);
              if (
                graph.seen.size !== rows.length ||
                rows.some(
                  (r) =>
                    [
                      "Bedroom",
                      "Kitchen",
                      "Living",
                      "Lounge",
                      "Study",
                    ].includes(r.type) && !graph.result.get(r.id)?.window,
                )
              )
                continue;
              winner = { score: value, rows };
            }
          }
        }
      }
      if (!winner) break;
      floors.push(winner.rows);
      cost += winner.score;
    }
    if (floors.length === b.floors && (!best || cost < best.score)) {
      const m: Building = { format: 1, brief: b, variant, floors };
      const placed = !geometry(m) && placePrayerRoom(m);
      if (placed && buildingSchema.safeParse(placed).success)
        best = { score: cost, model: placed };
    }
  }
  return best?.model;
}
