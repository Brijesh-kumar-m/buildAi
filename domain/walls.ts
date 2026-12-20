import {
  type Room,
  type Building,
  type Side,
  type Opening,
  openings,
  openPair,
  horizontal,
  exterior,
  fmt,
  endX,
  endY,
  sides,
} from "./plan";
export const levelHeight = 10;
export const riseAt=(m:Building,f:number)=>m.brief.site?.heights[f]??levelHeight;
export const baseAt=(m:Building,f:number)=>fmt((m.brief.site?.plinth??0)+m.floors.slice(0,f).reduce((n,_,i)=>n+riseAt(m,i),0));
export const roofEdge=(m:Building)=>m.brief.site?.parapet??1.18;
export const totalHeight=(m:Building)=>fmt(baseAt(m,m.floors.length)+0.42+roofEdge(m));
export type WallPart = {
  x: number;
  z: number;
  alongX: boolean;
  length: number;
  room: Room;
  kind: "solid" | "door" | "window" | "rail";
  outside: boolean;
  entrance: boolean;
};
type Edge = { start: number; end: number; room: Room; side: Side };
type Hole = {
  start: number;
  end: number;
  room: Room;
  kind: "door" | "window";
  entry: boolean;
};

// Every coincident line is partitioned at all neighbouring corners and opening
// jambs. A doorway in one room therefore also cuts the opposite face.
export function wallParts(model: Building, floor: number) {
  const rooms = model.floors[floor];
  const access = openings(model.brief, rooms, floor).result;
  const lines = new Map<
    string,
    { alongX: boolean; coord: number; edges: Edge[]; holes: Hole[] }
  >();
  for (const room of rooms)
    for (const side of sides) {
      const alongX = horizontal(side);
      const coord =
        side === "left"
          ? room.x
          : side === "right"
            ? endX(room)
            : side === "top"
              ? room.y
              : endY(room);
      const key = (alongX ? "x" : "z") + coord;
      const start = alongX ? room.x : room.y,
        end = alongX ? endX(room) : endY(room);
      if (!lines.has(key))
        lines.set(key, { alongX, coord, edges: [], holes: [] });
      const line = lines.get(key)!;
      line.edges.push({ start, end, side, room });
      const cut = (op: Opening | undefined, kind: Hole["kind"]) => {
        if (!op || op.side !== side || op.gate) return;
        line.holes.push({
          start: fmt(start + op.start),
          end: fmt(start + op.start + op.size),
          kind,
          room,
          entry: kind === "door" && !op.to,
        });
      };
      const a = access.get(room.id)!;
      cut(a.door, "door");
      cut(a.window, "window");
    }
  const out: WallPart[] = [];
  for (const { edges, holes, alongX, coord } of lines.values()) {
    const points = Array.from(
      new Set([...edges, ...holes].flatMap((e) => [e.start, e.end])),
    ).sort((a, b) => a - b);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        mid = (a + b) / 2;
      const here = (e: Edge | Hole) => mid > e.start && mid < e.end;
      const pair = edges.filter(here);
      if (!pair.length) continue;
      if (pair.length === 2 && openPair(pair[0].room, pair[1].room)) continue;
      const enclosed = pair.filter((e) => !exterior(e.room.type));
      if (!enclosed.length && (!floor || pair.length > 1)) continue;
      const hole = holes.find(here);
      const room = hole?.room ?? (enclosed[0] ?? pair[0]).room;
      out.push({
        x: alongX ? mid : coord,
        z: alongX ? coord : mid,
        alongX,
        length: fmt(b - a),
        room,
        kind: hole?.kind ?? (enclosed.length ? "solid" : "rail"),
        outside: enclosed.length === 1,
        entrance: !!hole?.entry,
      });
    }
  }
  return out;
}
