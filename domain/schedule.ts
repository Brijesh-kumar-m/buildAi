import { of, openTask, today, type Project, type Row } from "./model";
export const shiftDate = (date: string, days: number) => {
  const d = new Date(Date.parse(date) + days * 86400000);
  if (
    !Number.isFinite(+d) ||
    d.getUTCFullYear() > 9999 ||
    d.getUTCFullYear() < 1
  )
    throw Error("INVALID");
  return d.toISOString().slice(0, 10);
};
export const span = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export function ordered(tasks: Row<"task">[]) {
  const done = new Set<string>(),
    result: Row<"task">[] = [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const t of tasks) {
    const chain: Row<"task">[] = [],
      seen = new Set<string>();
    let id = t.id;
    while (id && !done.has(id)) {
      const next = byId.get(id);
      if (!next || seen.has(id)) throw Error("DEPENDENCY");
      chain.push(next);
      seen.add(id);
      id = next.dependency;
    }
    for (const item of chain.reverse()) {
      done.add(item.id);
      result.push(item);
    }
  }
  return result;
}
// Planned dates are minimums. Completed and underway tasks keep their history.
export function projectSchedule(p: Project, asOf = today()) {
  const tasks = ordered(of(p, "task")),
    byId = new Map(tasks.map((t) => [t.id, t]));
  const ends = new Map<string, string>(),
    changes: {
      id: string;
      name: string;
      date: string;
      due: string;
      was: string;
    }[] = [];
  const ready: Row<"task">[] = [],
    blocked: Row<"task">[] = [],
    late: Row<"task">[] = [];
  let finish = "",
    last: Row<"task"> | undefined;
  for (const t of tasks) {
    if (!openTask(t)) continue;
    const prev = byId.get(t.dependency),
      needs = prev && openTask(prev),
      end = ends.get(t.dependency);
    if (t.due && t.due < asOf) late.push(t);
    if (needs || t.status === "Blocked") blocked.push(t);
    else ready.push(t);
    const first = [asOf, t.date, ...(end ? [shiftDate(end, 1)] : [])]
      .sort()
      .at(-1)!;
    const due =
      t.status === "Pending"
        ? shiftDate(first, span(t.date, t.due || t.date))
        : [first, t.due || t.date].sort().at(-1)!;
    if (t.status === "Pending" && first !== t.date)
      changes.push({
        id: t.id,
        name: t.name,
        was: t.date,
        date: first,
        due: t.due ? due : "",
      });
    ends.set(t.id, due);
    if (due > finish) {
      finish = due;
      last = t;
    }
  }
  const path: string[] = [];
  while (last && openTask(last)) {
    path.unshift(last.name);
    last = byId.get(last.dependency);
  }
  return {
    ready: ready.sort((a, b) => a.date.localeCompare(b.date)),
    blocked,
    late,
    changes,
    finish,
    path,
  };
}
export function templateCounts(p: Project) {
  return {
    tasks: of(p, "task").length,
    materials: of(p, "material").length,
    items: of(p, "boq").length,
  };
}
