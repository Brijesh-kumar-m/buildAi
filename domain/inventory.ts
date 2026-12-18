import { of, today, type Project, type Row } from "./model";
const normal = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const stored = (type: string) =>
  type === "To warehouse" || type === "From warehouse";
export function warehouse(sites: Project[], m: Row<"material">) {
  let total = 0;
  for (const site of sites) {
    const ids = new Set(
      of(site, "material")
        .filter(
          (x) =>
            normal(x.name) === normal(m.name) &&
            normal(x.unit) === normal(m.unit),
        )
        .map((x) => x.id),
    );
    for (const r of of(site, "movement"))
      if (ids.has(r.materialId) && stored(r.type))
        total +=
          (r.type === "To warehouse" ? 1 : -1) * Math.round(r.quantity * 1000);
  }
  return total / 1000;
}
export function usage(p: Project, id: string) {
  const end = today(),
    start = today(-6);
  let waste = 0,
    used = 0;
  for (const r of of(p, "movement")) {
    if (r.materialId !== id || r.date > end) continue;
    if (r.type === "Wastage") waste += Math.round(r.quantity * 1000);
    if (r.type === "Consumption" && r.date >= start)
      used += Math.round(r.quantity * 1000);
  }
  const left = p.totals.stock.find((s) => s.id === id)?.left ?? 0;
  return {
    left,
    waste: waste / 1000,
    week: used / 1000,
    days: used ? Math.floor((left * 7000) / used) : null,
  };
}
