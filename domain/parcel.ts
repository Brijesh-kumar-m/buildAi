export type Point = { x: number; y: number };
type Plot = {
  width: number;
  depth: number;
  boundary?: Point[];
  taper?: number;
};
type Limits = Plot & {
  left: number;
  right: number;
  front: number;
  rear: number;
};
const fixed = (n: number) => Math.round(n * 100) / 100;
export function outline(b: Plot) {
  const t = (b.taper ?? 0) / 2;
  return (
    b.boundary ?? [
      { x: t, y: 0 },
      { x: b.width - t, y: 0 },
      { x: b.width, y: b.depth },
      { x: 0, y: b.depth },
    ]
  );
}
export function plotArea(p: Point[]) {
  return (
    Math.abs(
      p.reduce((sum, a, i) => {
        const b = p[(i + 1) % p.length];
        return sum + a.x * b.y - b.x * a.y;
      }, 0),
    ) / 2
  );
}
function cross(a: Point, b: Point, c: Point) {
  const n = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return Math.abs(n) < 1e-8 ? 0 : Math.sign(n);
}
function hit(a: Point, b: Point, c: Point, d: Point) {
  return (
    (["x", "y"] as const).every(
      (k) =>
        Math.max(a[k], b[k]) >= Math.min(c[k], d[k]) &&
        Math.max(c[k], d[k]) >= Math.min(a[k], b[k]),
    ) &&
    cross(a, b, c) * cross(a, b, d) <= 0 &&
    cross(c, d, a) * cross(c, d, b) <= 0
  );
}
export function validParcel(b: Plot) {
  const p = outline(b),
    n = p.length;
  if (
    n < 3 ||
    n > 64 ||
    !Number.isFinite(plotArea(p)) ||
    plotArea(p) < 1 ||
    (b.boundary && b.taper)
  )
    return false;
  for (let i = 0; i < n; i++) {
    const a = p[i],
      v = p[(i + 1) % n],
      c = p[(i + 2) % n];
    if (
      a.x < 0 ||
      a.x > b.width ||
      a.y < 0 ||
      a.y > b.depth ||
      Math.hypot(a.x - v.x, a.y - v.y) < 0.1
    )
      return false;
    if (
      !cross(a, v, c) &&
      (a.x - v.x) * (c.x - v.x) + (a.y - v.y) * (c.y - v.y) > 0
    )
      return false;
    for (let j = i + 2; j < n; j++)
      if (!(i === 0 && j === n - 1) && hit(a, v, p[j], p[(j + 1) % n]))
        return false;
  }
  return true;
}
export function contains(p: Point[], x: number, y: number) {
  let yes = false;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    if (
      a.y > y !== b.y > y &&
      x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)
    )
      yes = !yes;
  }
  return yes;
}
// For each candidate horizontal band remove the entire x projection of every
// boundary segment in its open interior. This also handles inward notches.
const cache = new Map<string, { x: number; y: number; w: number; h: number }>();
export function envelope(b: Limits) {
  const key = JSON.stringify([
    b.boundary,
    b.width,
    b.depth,
    b.left,
    b.right,
    b.rear,
    b.front,
  ]);
  const cached = cache.get(key);
  if (cached) return { ...cached };
  let best = { x: 0, y: 0, w: 0, h: 0 },
    score = 0;
  if (!validParcel(b)) return best;
  const p = outline(b);
  const ys = [
    ...new Set([
      ...p.map((a) => a.y),
      ...Array.from({ length: 25 }, (_, i) => fixed((i * b.depth) / 24)),
    ]),
  ].sort((a, b) => a - b);
  for (let i = 0; i < ys.length; i++)
    for (let j = i + 1; j < ys.length; j++) {
      const lo = ys[i],
        hi = ys[j],
        h = fixed(hi - lo - b.front - b.rear);
      if (h < 18) continue;
      const blocks: number[][] = [];
      for (let k = 0; k < p.length; k++) {
        const a = p[k],
          v = p[(k + 1) % p.length];
        const low = Math.max(lo, Math.min(a.y, v.y)),
          high = Math.min(hi, Math.max(a.y, v.y));
        if (low > high || high === lo || low === hi) continue;
        if (a.y === v.y) {
          blocks.push([Math.min(a.x, v.x), Math.max(a.x, v.x)]);
          continue;
        }
        const at = (y: number) => a.x + ((v.x - a.x) * (y - a.y)) / (v.y - a.y);
        blocks.push([Math.min(at(low), at(high)), Math.max(at(low), at(high))]);
      }
      let start = 0;
      for (const [left, right] of [
        ...blocks.sort((a, b) => a[0] - b[0]),
        [b.width, b.width],
      ]) {
        const x = Math.ceil((start + b.left) * 100 - 1e-7) / 100,
          w = fixed(Math.floor((left - b.right) * 100 + 1e-7) / 100 - x);
        if (w >= 14 && w * h > score && contains(p, x + w / 2, (lo + hi) / 2)) {
          best = { x, y: fixed(lo + b.rear), w, h };
          score = w * h;
        }
        start = Math.max(start, right);
      }
    }
  if (cache.size >= 100) cache.clear();
  cache.set(key, best);
  return { ...best };
}
// Feet, rear-left origin. Import closed straight SITE lines in either direction.
export function importSite(text: string) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim());
  const edges: Point[][] = [];
  let entity = "",
    fields = new Map<string, string>();
  let vertices:Point[]=[];
  function flush() {
    if(entity==="LWPOLYLINE"&&fields.get("8")?.toUpperCase()==="SITE"){
      if(!(Number(fields.get("70"))&1)||vertices.length<3||Number(fields.get("90"))!==vertices.length||edges.length+vertices.length>64||vertices.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.y))||fields.has("curve"))throw Error("DXF");
      vertices.forEach((a,i)=>edges.push([a,vertices[(i+1)%vertices.length]]));
    }
    if (entity !== "LINE" || fields.get("8")?.toUpperCase() !== "SITE") return;
    const v = ["10", "20", "11", "21"].map((k) => Number(fields.get(k)));
    if (!v.every(Number.isFinite) || edges.length >= 64) throw Error("DXF");
    edges.push([
      { x: v[0], y: v[1] },
      { x: v[2], y: v[3] },
    ]);
  }
  for (let i = 0; i < rows.length; i += 2) {
    if (rows[i] === "0") {
      flush();
      entity = rows[i + 1];
      fields = new Map();vertices=[];
    } else {
      const code=rows[i],value=rows[i+1];
      fields.set(code,value);
      if(entity==="LWPOLYLINE"){
        if(code==="10")vertices.push({x:Number(value),y:NaN});
        if(code==="20"&&vertices.length)vertices[vertices.length-1].y=Number(value);
        if((code==="42"&&Number(value)!==0)||(code==="230"&&Number(value)!==1))fields.set("curve","1");
      }
    }
  }
  flush();
  const chain = edges.shift();
  if (!chain) throw Error("DXF");
  const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.001;
  while (edges.length) {
    const end = chain.at(-1)!;
    const i = edges.findIndex((line) => line.some((a) => same(a, end)));
    if (i < 0) throw Error("DXF");
    const [a, b] = edges.splice(i, 1)[0];
    chain.push(same(a, end) ? b : a);
  }
  if (!same(chain[0], chain.pop()!)) throw Error("DXF");
  const left = Math.min(...chain.map((v) => v.x)),
    top = Math.max(...chain.map((v) => v.y));
  const boundary = chain.map((v) => ({
    x: fixed(v.x - left),
    y: fixed(top - v.y),
  }));
  const width = Math.max(...boundary.map((v) => v.x)),
    depth = Math.max(...boundary.map((v) => v.y));
  if (
    width < 12 ||
    width > 150 ||
    depth < 15 ||
    depth > 200 ||
    !validParcel({ width, depth, boundary })
  )
    throw Error("DXF");
  return { width, depth, boundary, taper: 0 };
}
