import {
  buildingSchema,
  type Building,
  type Room,
  type Side,
  type Space,
  geometry,
  fmt,
  box,
  endX,
  endY,
} from "./plan";
export function replaceFloor(m: Building, f: number, rooms: Room[]): Building {
  return { ...m, floors: m.floors.map((list, i) => (i === f ? rooms : list)) };
}
export function patchRoom(
  m: Building,
  f: number,
  id: string,
  data: Partial<Room>,
) {
  return replaceFloor(
    m,
    f,
    m.floors[f].map((r) => (r.id === id ? { ...r, ...data } : r)),
  );
}
const intersects = (a: number, a2: number, b: number, b2: number) =>
  Math.min(a2, b2) > Math.max(a, b);
export function moveWall(
  m: Building,
  f: number,
  id: string,
  side: Side,
  delta: number,
) {
  const horizontal = side === "left" || side === "right";
  const start = horizontal ? "x" : "y",
    size = horizontal ? "w" : "h",
    end = horizontal ? endX : endY;
  const other = horizontal ? "y" : "x",
    otherEnd = horizontal ? endY : endX;
  const chosen = m.floors[f].find((r) => r.id === id)!;
  const alongStart = side === "left" || side === "top";
  const edge = alongStart ? chosen[start] : end(chosen);
  const bound = box(m.brief);
  // Only reflow a partition when the selected wall meets its adjacent rooms.
  const connected = m.floors[f].some(
    (r) =>
      r !== chosen &&
      (alongStart ? end(r) : r[start]) === edge &&
      intersects(chosen[other], otherEnd(chosen), r[other], otherEnd(r)),
  );
  if (!connected || edge === bound[start] || edge === end(bound)) {
    return patchRoom(m, f, id, {
      [start]: fmt(chosen[start] + (alongStart ? delta : 0)),
      [size]: fmt(chosen[size] + (alongStart ? -delta : delta)),
    });
  }
  const items = m.floors[f];
  const passage = horizontal
    ? items.find(
        (r) =>
          r.type === "Passage" &&
          (r.x === edge || endX(r) === edge) &&
          intersects(r.y, endY(r), chosen.y, endY(chosen)),
      )
    : undefined;
  const movePassage = !!passage && passage !== chosen;
  const positions = movePassage ? [passage.x, endX(passage)] : [edge];
  // Grow the connected span of the partition. Do not move unrelated collinear walls.
  let low = chosen[other],
    high = otherEnd(chosen);
  for (let k = 0; k < items.length; k++) {
    const before = [low, high];
    for (const r of items)
      if (
        (positions.includes(r[start]) || positions.includes(end(r))) &&
        intersects(low, high, r[other], otherEnd(r))
      ) {
        low = Math.min(low, r[other]);
        high = Math.max(high, otherEnd(r));
      }
    if (low === before[0] && high === before[1]) break;
  }
  const change = (r: Room): Room => {
    if (!intersects(low, high, r[other], otherEnd(r))) return r;
    const a = positions.includes(r[start]) ? delta : 0,
      b = positions.includes(end(r)) ? delta : 0;
    if (!a && !b) return r;
    return { ...r, [start]: fmt(r[start] + a), [size]: fmt(r[size] + b - a) };
  };
  const affected = items.some((r) => r.type === "Stairs" && change(r) !== r);
  return {
    ...m,
    floors: m.floors.map((list, i) =>
      i === f || affected ? list.map(change) : list,
    ),
  };
}
export function resize(
  m: Building,
  f: number,
  id: string,
  w: number,
  h: number,
) {
  const old = m.floors[f].find((r) => r.id === id)!;
  if (w === old.w && h === old.h) return m;
  const bound = box(m.brief);
  const xs: Side[] =
    endX(old) === endX(bound) ? ["left", "right"] : ["right", "left"];
  const ys: Side[] =
    endY(old) === endY(bound) ? ["top", "bottom"] : ["bottom", "top"];
  let last = m;
  for (const x of xs)
    for (const y of ys) {
      const wide =
        old.w === w
          ? m
          : moveWall(m, f, id, x, fmt((x === "left" ? -1 : 1) * (w - old.w)));
      const test =
        old.h === h
          ? wide
          : moveWall(wide, f, id, y, fmt((y === "top" ? -1 : 1) * (h - old.h)));
      last = test;
      if (!geometry(test) && buildingSchema.safeParse(test).success)
        return test;
    }
  return last;
}
export function splitRoom(
  m: Building,
  f: number,
  id: string,
  kind: Space,
  axis: "x" | "y",
  newId: string,
) {
  const chosen = m.floors[f].find((r) => r.id === id)!;
  const size = axis === "x" ? "w" : "h";
  const first = fmt(chosen[size] / 2);
  const a = { ...chosen, [size]: first };
  const b: Room = {
    ...a,
    id: newId,
    [axis]: fmt(chosen[axis] + first),
    [size]: fmt(chosen[size] - first),
    type: kind,
    flow: undefined,
    name: "",
    door: undefined,
    window: "auto",
  };
  return replaceFloor(m, f, [
    ...m.floors[f].map((r) => (r === chosen ? a : r)),
    b,
  ]);
}
export function swap(m: Building, f: number, id: string, otherId: string) {
  const list = m.floors[f],
    a = list.find((r) => r.id === id)!,
    b = list.find((r) => r.id === otherId)!;
  const at = (r: Room, to: Room) => ({
    ...r,
    x: to.x,
    y: to.y,
    w: to.w,
    h: to.h,
    window: "auto" as const,
  });
  return replaceFloor(
    m,
    f,
    list.map((r) => (r === a ? at(a, b) : r === b ? at(b, a) : r)),
  );
}
