import {
  type Building,
  area,
  fmt,
  review,
  openings,
  buildingSchema,
} from "./plan";
import { wallParts } from "./walls";

export type Focus = "balanced" | "space" | "privacy" | "bed" | "light";
export const priorities: Record<Focus, [string, string]> = {
  balanced: ["Balanced", "सभी ज़रूरतें"],
  space: ["Fewer partitions", "कम दीवारें"],
  privacy: ["Privacy", "प्राइवेसी"],
  bed: ["Roomier bedrooms", "बड़े बेडरूम"],
  light: ["More windows", "ज़्यादा खिड़कियाँ"],
};
export function fingerprint(m: Building) {
  const b = buildingSchema.parse(m);
  return JSON.stringify(
    b.lines?.length ? [b.brief, b.floors, b.lines] : [b.brief, b.floors],
  );
}
export function analyse(m: Building) {
  const rooms = m.floors.flat();
  const beds = rooms.filter((r) => r.type === "Bedroom");
  const inside = fmt(m.floors.reduce((s, f) => s + area(f), 0));
  const corridor = fmt(
    rooms
      .filter((r) => r.type === "Passage")
      .reduce((s, r) => s + r.w * r.h, 0),
  );
  const walls = fmt(
    m.floors.reduce(
      (n, _, f) =>
        n +
        wallParts(m, f).reduce(
          (s, w) => s + (!w.outside && w.kind === "solid" ? w.length : 0),
          0,
        ),
      0,
    ),
  );
  const smallest = beds.length
    ? fmt(Math.min(...beds.map((r) => r.w * r.h)))
    : 0;
  let windows = 0,
    privateBeds = 0,
    privateKitchen = 0;
  for (const [f, list] of m.floors.entries()) {
    const graph = openings(m.brief, list, f).result;
    for (const r of list) {
      const o = graph.get(r.id);
      if (o?.window) windows++;
      const to = list.find((x) => x.id === o?.door?.to);
      if (r.type === "Bedroom" && to?.type === "Passage" && !o?.door?.open)
        privateBeds++;
      if (r.type === "Kitchen" && o?.door && !o.door.open) privateKitchen++;
    }
  }
  const issues = review(m);
  // Comparable ratios across plot sizes. Larger values are preferred.
  const features = [
    1 - corridor / Math.max(inside, 1),
    1 - Math.min(1, walls / (Math.max(inside, 1) * 0.2)),
    privateBeds / Math.max(1, beds.length),
    Number(privateKitchen > 0),
    Math.min(1, smallest / 180),
    Math.min(1, windows / rooms.length),
  ];
  return {
    beds: beds.length,
    baths: rooms.filter((r) => r.type === "Bath").length,
    inside,
    corridor,
    walls,
    smallest,
    windows,
    privateBeds,
    privateKitchen,
    features,
    issues: issues.length,
  };
}
export type Measures = ReturnType<typeof analyse>;
export type Learning = { count: number; weights: number[] };
const dot = (x: number[], y: number[]) =>
  x.reduce((s, n, i) => s + n * y[i], 0);
// Pairwise logistic regression. Learn from the selected plan vs each rejected
// alternative once per project. Only anonymous feature differences are used.
export function learn(groups: number[][][]): Learning {
  const weights = Array(6).fill(0) as number[];
  const examples = groups.filter((g) => g.length);
  for (let epoch = 0; epoch < 18; epoch++) {
    const grad = weights.map((w) => -0.045 * w);
    for (const g of examples)
      for (const diff of g) {
        const step =
          1 /
          (1 + Math.exp(dot(weights, diff))) /
          g.length /
          Math.max(1, examples.length);
        diff.forEach((v, i) => (grad[i] += step * v));
      }
    grad.forEach((v, i) => (weights[i] += v));
  }
  return { weights, count: examples.length };
}
export function preference(selected: Building, others: Building[]) {
  const x = analyse(selected).features;
  return others
    .map((m) => analyse(m).features.map((v, i) => x[i] - v))
    .filter((d) => d.some((v) => Math.abs(v) > 0.001));
}
const base: Record<Focus, number[]> = {
  balanced: [4, 1.8, 0.22, 0.12, 1, 1],
  space: [7, 6, 0, 0, 0.4, 0.4],
  privacy: [0.5, 0.25, 4, 2, 0.3, 0.4],
  bed: [0.6, 0.4, 0.1, 0.1, 7, 0.3],
  light: [0.6, 0.1, 0.1, 0, 0.5, 6],
};
export function quality(m: Measures, focus: Focus, learning?: Learning) {
  return (
    dot(m.features, base[focus]) +
    (learning && focus === "balanced"
      ? dot(m.features, learning.weights) * Math.min(0.85, learning.count / 6)
      : 0) -
    m.issues * 25
  );
}
export function rank(metrics: Measures[], focus: Focus, learning?: Learning) {
  const scores = metrics.map((m) => quality(m, focus, learning));
  return scores.indexOf(Math.max(...scores));
}
export function reasons(m: Measures, all: Measures[], hi: boolean) {
  const result: string[] = [];
  if (m.corridor === 0)
    result.push(hi ? "अलग गलियारा नहीं" : "No separate corridor");
  else if (m.corridor < Math.max(...all.map((a) => a.corridor)))
    result.push(hi ? "गलियारे में कम जगह" : "Less corridor space");
  if (m.privateKitchen) result.push(hi ? "अलग किचन" : "Separate kitchen");
  if (m.privateBeds) result.push(hi ? "गलियारे से बेडरूम" : "Bedroom off passage");
  if (
    m.smallest &&
    m.smallest === Math.max(...all.map((a) => a.smallest)) &&
    all.some((a) => a.smallest < m.smallest)
  )
    result.unshift(hi ? "बड़ा बेडरूम" : "Roomier bedroom");
  if (
    m.windows === Math.max(...all.map((a) => a.windows)) &&
    all.some((a) => a.windows < m.windows)
  )
    result.push(hi ? "ज़्यादा खिड़कियाँ" : "More windows");
  return result.slice(0, 2).join(" · ");
}
