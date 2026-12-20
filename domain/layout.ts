import { compactPlan } from "./compact";
import { placePrayerRoom } from "./vastu";
import {
  type Space,
  type Room,
  type Brief,
  type Building,
  box,
  briefSchema,
  minimum,
  fmt,
  endY,
  endX,
  geometry,
  review,
  buildingSchema,
} from "./plan";

type Bay = { x: number; w: number; y: number; h: number };
const ideal: Record<Space, number> = {
  Bedroom: 13,
  Living: 14,
  Bath: 6,
  Kitchen: 10,
  Stairs: 11,
  Passage: 5,
  Parking: 16,
  Garden: 8,
  Store: 5,
  Pooja: 5,
  Dining: 10,
  Lounge: 11,
  Study: 10,
  Utility: 6,
  Terrace: 8,
  Balcony: 5,
};
const sum = (items: Space[], size: (t: Space) => number) =>
  items.reduce((s, t) => s + size(t), 0);
const want = (t: Space) => ideal[t];
const minH = (t: Space) => minimum[t][1];
const quarter = (v: number) => Math.round(v * 4) / 4;

// Compare possible partitions into the two banks served by the passage.
// Each floor has the same staircase footprint, even when the room count differs.
function fit(program: Space[], banks: Bay[], variant: number, floor: number) {
  if (program.length > 12) return;
  let best: { score: number; sides: Space[][] } | undefined;
  for (let mask = 0; mask < 2 ** program.length; mask++) {
    const sides: Space[][] = [[], []];
    let invalid = false;
    for (let i = 0; i < program.length; i++) {
      const k = (mask >> i) & 1,
        t = program[i];
      if (banks[k].w < minimum[t][0]) {
        invalid = true;
        break;
      }
      sides[k].push(t);
    }
    if (invalid) continue;
    let score = 0;
    for (const [i, group] of sides.entries()) {
      const bank = banks[i],
        min = sum(group, minH);
      if (
        min > bank.h + 0.0001 ||
        (!group.length && bank.h > 0 && bank.h < 3)
      ) {
        invalid = true;
        break;
      }
      const target = sum(group, want);
      const slack = bank.h - target;
      score += Math.abs(slack) * (slack < 0 ? 2 : 0.48);
      if (!group.length) score += 4;
      for (const t of group) {
        if (t === "Bedroom") score += Math.abs(bank.w - 12) * 0.72;
        if (t === "Bath" || t === "Pooja")
          score += Math.max(0, bank.w - 8) * 0.55;
        if (t === "Kitchen" && i !== (variant === 1 ? 0 : 1)) score += 4;
      }
    }
    if (!invalid && (!best || score < best.score)) best = { score, sides };
  }
  if (!best) return;
  const rooms: Omit<Room, "id" | "name">[] = [];
  best.sides.forEach((spaces, i) => {
    const bank = banks[i];
    if (bank.h === 0) return;
    const priority =
      variant === 2
        ? ["Kitchen", "Bedroom", "Bath", "Pooja", "Store", "Dining"]
        : ["Bedroom", "Bath", "Store", "Pooja", "Kitchen", "Dining"];
    spaces.sort((a, b) => priority.indexOf(a) - priority.indexOf(b));
    const spare = bank.h - sum(spaces, want);
    if (!spaces.length || spare >= 8) {
      const extra: Space =
        floor > 0
          ? "Terrace"
          : bank.w >= 7 &&
              spare >= 10 &&
              !program.includes("Dining") &&
              !rooms.some((r) => r.type === "Dining")
            ? "Dining"
            : "Utility";
      if (floor > 0) spaces.unshift(extra);
      else spaces.push(extra);
    }
    let y = bank.y,
      available = bank.h;
    for (const [j, type] of spaces.entries()) {
      const rest = spaces.slice(j + 1);
      const pool = [type, ...rest];
      const excess = available - sum(pool, minH);
      const blend = (t: Space) => Math.max(1, want(t) - minH(t));
      const adjusted = (t: Space) =>
        excess < sum(pool, blend)
          ? blend(t)
          : t === "Terrace" || t === "Utility"
            ? Math.max(4, spare)
            : want(t);
      const h = rest.length
        ? fmt(
            Math.max(
              minH(type),
              Math.min(
                available - sum(rest, minH),
                quarter(
                  minH(type) + (excess * adjusted(type)) / sum(pool, adjusted),
                ),
              ),
            ),
          )
        : fmt(available);
      rooms.push({ type, x: bank.x, y, w: bank.w, h });
      y = fmt(y + h);
      available = fmt(available - h);
    }
  });
  return { rooms, score: best.score };
}

function program(b: Brief, f: number, shift: number) {
  // Project bedroom and bathroom counts are totals, not per-floor counts.
  const share = (n: number) =>
    Math.floor(n / b.floors) + Number((f + shift) % b.floors < n % b.floors);
  const spaces: Space[] = [];
  for (let i = 0; i < share(b.beds); i++) spaces.push("Bedroom");
  for (let i = 0; i < share(b.baths); i++) spaces.push("Bath");
  if (!f) {
    if (b.kitchen) spaces.push("Kitchen");
    if (b.pooja) spaces.push("Pooja");
    if (b.store) spaces.push("Store");
    if (b.dining) spaces.push("Dining");
  }
  return spaces;
}
export function classic(b: Brief, variant: number) {
  const bound = box(b),
    W = bound.w,
    H = bound.h;
  const hasStair = b.stairs || b.floors > 1;
  const stairBack = variant === 2;
  const flipped = variant === 1;
  const passage = W >= 28 ? 4 : 3.5;
  const total = W - passage;
  const stairH = hasStair ? (H >= 49 ? 13.5 : H >= 43 ? 11 : 10) : 0;
  const widths = [
    ...new Set([
      quarter(total * 0.5),
      quarter(total * 0.42),
      quarter(total * 0.56),
      8,
      9,
      10,
      11,
      12,
      13,
      14,
      6.5,
      7,
      quarter(total - 8),
      quarter(total - 12),
    ]),
  ];
  const frontDepths = b.parking ? [15, 14, 16] : [11, 9, 13, 15];
  let best: { score: number; model: Building } | undefined;
  for (const frontH of frontDepths) {
    const length = fmt(H - frontH);
    if (
      length < Math.max(5, stairH) ||
      (length > stairH && length - stairH < 3)
    )
      continue;
    for (const a of widths) {
      const c = fmt(total - a);
      if (a < (hasStair ? 6 : 4) || c < 4) continue;
      const left = flipped ? c : a,
        mid = fmt(bound.x + left);
      const porch = b.parking || b.garden || (b.balcony && b.floors === 1);
      const parkWidth = porch
        ? Math.max(b.parking ? 8.5 : 4, Math.min(a, b.parking ? 10.5 : 8))
        : 0;
      if (parkWidth > a + passage - 3 || W - parkWidth < 8) continue;
      if (b.parking && b.garden && W - parkWidth < 12) continue;
      for (const shift of b.floors === 1 ? [0] : [b.floors - 1, 0]) {
        const floors: Room[][] = [];
        let score =
          (variant === 2 && shift !== 0 ? 4 : 0) +
          Math.abs(a - c) * 1.5 +
          Math.abs(a - (hasStair ? 10 : total / 2)) * 0.4 +
          Math.abs(frontH - (b.parking ? 15 : variant === 2 ? 13 : 11)) * 2;
        for (let f = 0; f < b.floors; f++) {
          const plan: Room[] = [];
          const add = (
            type: Space,
            x: number,
            y: number,
            w: number,
            h: number,
          ) =>
            plan.push({
              type,
              ...(type === "Stairs" ? { landing: true as const } : {}),
              id: "L" + f + "R" + plan.length,
              name: "",
              x: fmt(x),
              y: fmt(y),
              w: fmt(w),
              h: fmt(h),
            });
          const start = bound.y;
          const sx = flipped ? fmt(mid + passage) : bound.x;
          const ox = flipped ? bound.x : fmt(mid + passage);
          const zones: Bay[] = [
            {
              x: sx,
              y: stairBack ? fmt(start + stairH) : start,
              w: a,
              h: fmt(length - stairH),
            },
            { x: ox, y: start, w: c, h: length },
          ];
          const result = fit(program(b, f, shift), zones, variant, f);
          if (!result) break;
          score += result.score;
          result.rooms.forEach((r) => add(r.type, r.x, r.y, r.w, r.h));
          if (hasStair)
            add(
              "Stairs",
              sx,
              stairBack ? start : start + length - stairH,
              a,
              stairH,
            );
          add("Passage", mid, start, passage, length);
          const sideArea =
            f === 0 ? parkWidth : b.balcony ? Math.min(a, 7.5) : Math.min(a, 9);
          const frontY = fmt(start + length);
          const garden = !f && b.parking && b.garden ? 4 : 0;
          const frontX = bound.x + (flipped ? garden : sideArea);
          if (sideArea)
            add(
              f
                ? b.balcony
                  ? "Balcony"
                  : "Terrace"
                : b.parking
                  ? "Parking"
                  : b.garden
                    ? "Garden"
                    : "Balcony",
              flipped ? endX(bound) - sideArea : bound.x,
              frontY,
              sideArea,
              frontH,
            );
          if (garden)
            add(
              "Garden",
              flipped ? bound.x : endX(bound) - garden,
              frontY,
              garden,
              frontH,
            );
          add(
            f ? "Lounge" : "Living",
            frontX,
            frontY,
            W - sideArea - garden,
            frontH,
          );
          if (!f && b.balcony && b.floors === 1 && (b.parking || b.garden)) {
            const front = plan.at(-1)!;
            if (front.h < 12) break;
            const width = fmt(Math.min(front.w * 0.42, 6));
            // Keep the entrance on the road edge by placing the balcony on a side instead.
            if (front.w - width < 8) break;
            add(
              "Balcony",
              flipped ? front.x : endX(front) - width,
              front.y,
              width,
              front.h,
            );
            if (flipped) front.x = fmt(front.x + width);
            front.w = fmt(front.w - width);
          }
          floors.push(plan);
        }
        if (floors.length < b.floors || (best && score >= best.score)) continue;
        const model: Building = { format: 1, brief: b, variant, floors };
        const placed = !geometry(model) && placePrayerRoom(model);
        if (placed) best = { score, model: placed };
      }
    }
  }
  return best?.model;
}
export function sameLayout(a: Room[], b: Room[]) {
  const shape = (rows: Room[]) =>
    rows
      .map(({ type, x, y, w, h }) => [type, x, y, w, h].join(":"))
      .sort()
      .join("|");
  return shape(a) === shape(b);
}

// Repeated upper floors can share the wet core and stairs while the top
// lounge opens onto a larger terrace. Only offer a fully checked variant.
export function terraceOption(m: Building): Building | undefined {
  const f = m.floors.length - 1;
  const rooms = m.floors[f];
  if (f < 2 || !sameLayout(rooms, m.floors[f - 1])) return;
  const hall = rooms.find((r) => r.type === "Lounge");
  if (!hall) return;
  const open = rooms.find(
    (r) =>
      (r.type === "Terrace" || r.type === "Balcony") &&
      r.y === hall.y &&
      r.h === hall.h &&
      (endX(r) === hall.x || endX(hall) === r.x),
  );
  if (!open) return;
  const left = open.x < hall.x;
  for (const d of [3, 2, 1.5, 1, -1.5, -2]) {
    if (hall.w - d < Math.min(9, hall.w) || open.w + d < 4) continue;
    const next = rooms.map((r) =>
      r === open
        ? { ...r, x: fmt(r.x - (left ? 0 : d)), w: fmt(r.w + d) }
        : r === hall
          ? { ...r, x: fmt(r.x + (left ? d : 0)), w: fmt(r.w - d) }
          : r,
    );
    const model = { ...m, floors: [...m.floors.slice(0, f), next] };
    if (
      !geometry(model) &&
      buildingSchema.safeParse(model).success &&
      !review(model).length
    )
      return model;
  }
}

export function candidates(input: Brief) {
  const result = briefSchema.safeParse(input);
  if (!result.success) return [];
  const b = result.data;
  if (
    b.beds + b.baths > 6 * b.floors ||
    box(b).w < 14 ||
    box(b).h < 18 ||
    (b.floors === 1 && b.garden && b.parking && b.balcony)
  )
    return [];
  const seen = new Set<string>();
  return [0, 1, 2].flatMap((v) => {
    const m = (v < 2 ? compactPlan(b, v) : undefined) ?? classic(b, v);
    if (!m || !buildingSchema.safeParse(m).success) return [];
    const model = terraceOption(m) ?? m;
    const key = JSON.stringify(model.floors);
    if (seen.has(key)) return [];
    seen.add(key);
    return [model];
  });
}
