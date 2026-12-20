import { today, of, type Project, type Row } from "./model";
import { inspect, limits } from "./inspection";
import { type Building } from "./plan";

export function finalChecks(m: Building) {
  const r = inspect(m);
  const blocked: string[] = [];
  if (r.invalid || r.issues.length)
    blocked.push("कमरों, खिड़कियों और रास्तों की जाँच पूरी करें");
  if (!r.surveyed) blocked.push("2D में साइट की जाँची हुई ऊँचाइयाँ दर्ज करें");
  if (!r.cited) blocked.push("प्राधिकरण, आदेश और जाँच की तारीख भरें");
  const date = m.brief.site?.rules.date;
  if (
    date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date > today())
  )
    blocked.push("स्थानीय जाँच की सही तारीख भरें");
  for (const x of r.checks)
    if (x.ok === false) blocked.push(limits[x.k][0] + " की सीमा ठीक करें");
  const pending = r.checks
    .filter((x) => x.ok === null)
    .map((x) => limits[x.k][0]);
  return { blocked, pending };
}

// Entries come from the server in descending insertion order. Never fall
// back to an older release when the current one is withdrawn.
export function activeRelease(p: Project): Row<"technical"> | undefined {
  const history = of(p, "technical");
  const last = history.find((x) => x.release);
  if (
    !last?.release ||
    last.file?.mime !== "application/pdf" ||
    last.decision !== "Approved"
  )
    return;
  const d = p.rows.find((x) => x.id === last.drawing);
  if (
    !d ||
    (d.kind !== "plan" && d.kind !== "design") ||
    last.release.revision !== d.revision
  )
    return;
  if (
    history
      .slice(0, history.indexOf(last))
      .some((x) => x.drawing === last.drawing && x.decision === "Changes")
  )
    return;
  return last;
}
