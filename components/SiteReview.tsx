import { hindiLevel } from "../domain/plan";
import { useState } from "react";
import {
  buildingSchema,
  fmt,
  openings,
  roomName,
  type Building,
} from "../domain/plan";
import { baseAt, riseAt, totalHeight } from "../domain/walls";
import {
  draftSite,
  edgeClearances,
  inspect,
  keys,
  limits,
  upper,
  type Site,
} from "../domain/inspection";
import { of, type Project } from "../domain/model";
import { activeRelease } from "../domain/release";
type Props = { m: Building; p: Project; hi: boolean; revision?: string };
const guide = "https://www.awasbandhu.in/en/pages/bye-laws";
export function ReleaseStatus({
  p,
  revision,
  hi,
}: {
  p: Project;
  revision?: string;
  hi: boolean;
}) {
  const l = (e: string, h: string) => (hi ? h : e);
  const record = activeRelease(p);
  const current = revision && record?.drawing === revision ? record : undefined;
  const last = of(p, "technical").find((t) => t.drawing === revision);
  if (!current?.release)
    return (
      <p className="hint">
        {last?.decision === "Changes"
          ? l(
              "Changes requested. No final approval for this version.",
              "बदलाव माँगे गए हैं। इस वर्ज़न को निर्माण की मंज़ूरी नहीं है।",
            )
          : l(
              "No final construction approval for this version.",
              "इस वर्ज़न की निर्माण मंज़ूरी बाकी है।",
            )}
      </p>
    );
  const a = current.release;
  return (
    <div className="releaseState">
      <b>
        {a.demo ? l("DEMO · ", "डेमो · ") : ""}
        {l("Final engineer approval recorded", "इंजीनियर की अंतिम मंज़ूरी दर्ज है")} ·
        v{a.revision}
      </b>
      <p>
        {current.name} · {a.registration} · {current.date} ·{" "}
        {l("Drawing", "ड्रॉइंग")} {a.drawingRef}
      </p>
      <p>
        {l("Permit / exemption", "अनुमति या छूट")} · {a.permit} · {current.notes}
      </p>
      {current.file && (
        <a
          href={"/api/file/" + current.file.id}
          target="_blank"
          rel="noreferrer"
        >
          {l("View engineer’s PDF", "इंजीनियर की PDF देखें")}
        </a>
      )}
      <p>
        {l(
          "Check the original signed documents before work.",
          "काम से पहले हस्ताक्षर वाले असली कागज़ जाँचें।",
        )}
      </p>
    </div>
  );
}
function Checks({ m, hi, p, revision }: Props) {
  const a = inspect(m),
    l = (en: string, h: string) => (hi ? h : en);
  const latest = revision
    ? of(p, "technical").find((t) => t.drawing === revision && !t.release)
    : undefined;
  const r = draftSite(m).rules;
  return (
    <div className="buildStack">
      <strong>
        {l(
          "Mirzapur, UP · preliminary review",
          "मिर्ज़ापुर, उत्तर प्रदेश · शुरुआती जाँच",
        )}{" "}
        · {a.plot} ft²
      </strong>
      <span>
        {a.surveyed
          ? l("Measurements marked as surveyed", "साइट का माप दर्ज है")
          : l("Estimated measurements", "माप अनुमानित हैं")}{" "}
        ·{" "}
        {a.cited
          ? [r.authority, r.source, r.date].join(" · ")
          : l(
              "Local authority or reference missing",
              "स्थानीय नियम की पुष्टि बाकी है",
            )}
      </span>
      <small>
        {l(
          "Check which authority covers this plot. Limits are entered by the contractor. Area excludes open spaces and parking. Verify definitions, setbacks and exceptions locally.",
          "पहले इस प्लॉट का प्राधिकरण पता करें। तुलना भरी गई सीमाओं से है। क्षेत्र में खुली जगह और पार्किंग शामिल नहीं हैं। स्थानीय परिभाषा और छूट अलग से जाँचें।",
        )}
      </small>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: 13, textAlign: "left" }}>
          <thead>
            <tr>
              <th>{l("Check", "जाँच")}</th>
              <th>{l("Plan", "नक्शा")}</th>
              <th>{l("Limit", "सीमा")}</th>
              <th>{l("Result", "नतीजा")}</th>
            </tr>
          </thead>
          <tbody>
            {a.checks.map(({ k, value, limit, ok }) => (
              <tr key={k}>
                <td>
                  {limits[k][hi ? 0 : 1]} {limits[k][2]}
                </td>
                <td>
                  {value === undefined ? "—" : Math.round(value * 1000) / 1000}
                </td>
                <td>
                  {limit === undefined ? "—" : (upper(k) ? "≤ " : "≥ ") + limit}
                </td>
                <td
                  style={{
                    color:
                      ok === false ? "#9b341e" : ok ? "#14634e" : "#805207",
                  }}
                >
                  {ok === null
                    ? l("Pending", "बाकी")
                    : ok
                      ? l("Matches", "मेल")
                      : l("Revise", "बदलें")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {m.brief.boundary || m.brief.taper ? (
        <b>
          {l(
            "Check each angled boundary on site. Setbacks left pending.",
            "टेढ़े प्लॉट की हर सीमा पर दूरी अलग से नापें। ये जाँचें बाकी हैं।",
          )}
        </b>
      ) : null}
      {m.brief.boundary || m.brief.taper ? (
        <details>
          <summary>
            {l(
              "Plot side · length / nearest room (ft)",
              "प्लॉट का किनारा · लंबाई / सबसे नज़दीकी कमरा (फुट)",
            )}
          </summary>
          <div className="fields">
            {edgeClearances(m).map((v) => (
              <span key={v.edge}>
                {v.edge} · {v.length} / {v.nearest} ft
              </span>
            ))}
          </div>
          <small>
            {l(
              "Shortest plan distance to enclosed room outlines on any level. Excludes projections and wall thickness.",
              "किसी भी मंज़िल के बंद कमरे की रेखा तक सबसे छोटी दूरी। इसमें दीवार की मोटाई और बाहर निकले छज्जे शामिल नहीं हैं।",
            )}
          </small>
        </details>
      ) : null}
      <span>
        {l("Drawing issues", "नक्शे की कमियाँ")} ·{" "}
        {a.issues.length + Number(!!a.invalid)} ·{" "}
        {l("Unassigned floor area", "बची जगह")} {a.gaps.join(" / ")} ft²
      </span>
      <ReleaseStatus p={p} revision={revision} hi={hi} />
      {latest && !activeRelease(p) && (
        <b>
          {l("Preliminary review", "शुरुआती राय")} ·{" "}
          {latest
            ? latest.name +
              " · " +
              latest.date +
              " · " +
              (latest.decision === "Approved"
                ? l("Reviewed and approved", "मंज़ूर")
                : l("Changes requested", "बदलाव चाहिए"))
            : l("This version needs review", "इस नक्शे की जाँच बाकी है")}
        </b>
      )}
      <small>
        {l(
          "For review only. Get signed structural, service and site drawings and required permits before work.",
          "यह जाँच की प्रति है। निर्माण से पहले ढाँचे, बिजली, पाइप और साइट की हस्ताक्षरित ड्रॉइंग और ज़रूरी मंज़ूरी लें।",
        )}
      </small>
    </div>
  );
}
export function SiteReview({
  m,
  p,
  hi,
  locked,
  apply,
  revision: ref,
}: Props & { locked: boolean; apply: (m: Building) => boolean }) {
  const l = (e: string, h: string) => (hi ? h : e);
  const [site, set] = useState<Site>(() => draftSite(m)),
    [error, say] = useState("");
  const result = buildingSchema.safeParse({
    ...m,
    brief: { ...m.brief, site },
  });

  const r = site.rules,
    patch = (a: Partial<Site["rules"]>) =>
      set({ ...site, rules: { ...r, ...a } });
  const num = (
    title: string,
    n: number | undefined,
    fn: (n: number | undefined) => void,
    min = 0,
    max = 500,
    step = 0.01,
    required = false,
  ) => (
    <label className="field" key={title}>
      {title}
      <input
        type="number"
        required={required}
        step={step}
        min={min}
        max={max}
        value={n ?? ""}
        onChange={(e) =>
          fn(e.target.value === "" ? undefined : e.target.valueAsNumber)
        }
      />
    </label>
  );
  const dirty = JSON.stringify(site) !== JSON.stringify(draftSite(m));
  return (
    <details className="timeAdvice survey">
      <summary>
        {l(
          "Site heights, local limits & drawing checks",
          "साइट की ऊँचाई, स्थानीय नियम और नक्शे की जाँच",
        )}
      </summary>
      <form
        className="buildStack"
        onSubmit={(e) => {
          e.preventDefault();
          if (locked || !result.success) return;
          if (
            !confirm(
              l(
                "Apply these measurements and rules to this draft?",
                "नए माप और नियम इस नक्शे पर लागू करें?",
              ),
            )
          )
            return;
          if (!apply(result.data))
            say(l("Check the plan first", "पहले नक्शा जाँचें"));
        }}
      >
        <fieldset
          disabled={locked}
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          <div className="fields">
            {site.heights.map((h, i) =>
              num(
                l(
                  "Level " + i + " · floor to floor (ft)",
                  hindiLevel(i) + " · फर्श से अगला तल (फुट)",
                ),
                h,
                (n) =>
                  set({
                    ...site,
                    surveyed: false,
                    heights: site.heights.map((v, j) =>
                      j === i ? (n ?? 0) : v,
                    ),
                  }),
                8.5,
                18,
                0.01,
                true,
              ),
            )}
            {num(
              l("Plinth (ft)", "ज़मीन से फर्श (फुट)"),
              site.plinth,
              (n) => set({ ...site, plinth: n ?? 0, surveyed: false }),
              0,
              6,
              0.01,
              true,
            )}
            {num(
              l("Parapet (ft)", "छत की मुंडेर (फुट)"),
              site.parapet,
              (n) => set({ ...site, parapet: n ?? 0, surveyed: false }),
              0.5,
              6,
              0.01,
              true,
            )}
            {num(
              l("Steps per floor", "हर मंज़िल के पायदान"),
              site.steps,
              (n) => set({ ...site, steps: n ?? 0, surveyed: false }),
              12,
              32,
              2,
              true,
            )}
            <label className="field">
              {l("Roof finish", "छत की सतह")}
              <select
                value={site.roof}
                onChange={(e) =>
                  set({ ...site, roof: e.target.value as Site["roof"] })
                }
              >
                <option value="plain">{l("Plain", "सादी")}</option>
                <option value="cool">{l("White", "सफ़ेद")}</option>
                <option value="tile">{l("Clay tile", "लाल टाइल")}</option>
              </select>
            </label>
          </div>
          <label>
            <input
              type="checkbox"
              checked={site.surveyed}
              onChange={(e) => set({ ...site, surveyed: e.target.checked })}
            />{" "}
            {l("I checked these heights on site", "ये ऊँचाइयाँ साइट पर जाँची हैं")}
          </label>
          <details>
            <summary>
              {l("Enter local limits · optional", "स्थानीय सीमा भरें · वैकल्पिक")}
            </summary>
            <a href={guide} target="_blank" rel="noreferrer">
              {l(
                "UP model byelaws & amendments",
                "उत्तर प्रदेश के मॉडल नियम और संशोधन",
              )}{" "}
              ↗
            </a>
            <div className="fields">
              <label className="field">
                {l("Authority", "प्राधिकरण")}
                <input
                  value={r.authority}
                  maxLength={90}
                  onChange={(e) => patch({ authority: e.target.value })}
                />
              </label>
              <label className="field">
                {l("Order and clause", "आदेश और धारा")}
                <input
                  value={r.source}
                  maxLength={160}
                  onChange={(e) => patch({ source: e.target.value })}
                />
              </label>
              <label className="field">
                {l("Checked on", "जाँच की तारीख")}
                <input
                  type="date"
                  value={r.date}
                  onChange={(e) => patch({ date: e.target.value })}
                />
              </label>
              {num(
                l("Actual road width (ft)", "सड़क की असली चौड़ाई (फुट)"),
                r.road,
                (n) => patch({ road: n }),
              )}
              {keys.map((k) =>
                num(
                  (upper(k) ? l("Max ", "अधिकतम ") : l("Min ", "कम से कम ")) +
                    limits[k][hi ? 0 : 1] +
                    " " +
                    limits[k][2],
                  r[k],
                  (v) => patch({ [k]: v }),
                  0,
                  k === "coverage" ? 100 : k === "far" ? 30 : 500,
                ),
              )}
            </div>
          </details>
        </fieldset>
        {result.success ? (
          <Checks
            m={result.data}
            p={p}
            hi={hi}
            revision={dirty ? undefined : ref}
          />
        ) : (
          <b>
            {l(
              "Check limits and use an even step count",
              "माप जाँचें और पायदान की संख्या सम रखें।",
            )}
          </b>
        )}
        {locked ? (
          <small>{l("Edit a copy first", "बदलने के लिए कॉपी खोलें")}</small>
        ) : (
          <button className="btn primary" disabled={!result.success}>
            {l("Apply to draft", "नक्शे पर लागू करें")}
          </button>
        )}
        {error && <span role="alert">{error}</span>}
      </form>
    </details>
  );
}
export function ReviewSheet({ m, p, hi, revision }: Props) {
  const l = (e: string, h: string) => (hi ? h : e);
  const match = p.rows.find((x) => x.id === revision);
  const z = totalHeight(m);
  return (
    <>
      <article>
        <h2>
          {p.name} ·{" "}
          {match && (match.kind === "plan" || match.kind === "design")
            ? match.name
            : l("Draft", "कच्चा नक्शा")}
        </h2>
        <Checks m={m} hi={hi} p={p} revision={match?.id} />
        {m.brief.boundary || m.brief.taper ? (
          <p>
            {l(
              "Edge / nearest enclosed room (ft)",
              "किनारा / बंद कमरे तक दूरी (फुट)",
            )}{" "}
            ·{" "}
            {edgeClearances(m)
              .map((v) => v.edge + " / " + v.nearest)
              .join(" · ")}
          </p>
        ) : null}
        <h3>{l("Levels from ground · ft", "ज़मीन से ऊँचाई · फुट")}</h3>
        <svg viewBox="0 0 400 148" style={{ width: "100%", maxHeight: "56mm" }}>
          {[
            0,
            ...m.floors.map((_, i) => baseAt(m, i)),
            baseAt(m, m.floors.length),
            z,
          ].map((n, i) => {
            const y = 138 - (n / z) * 128;
            return (
              <g key={i}>
                <path d={"M100 " + y + "h170"} stroke="#394958" />
                <text x={i % 2 ? 12 : 280} y={y + 3} fontSize={9}>
                  {i === 0
                    ? l("Ground", "ज़मीन")
                    : i === m.floors.length + 2
                      ? l("Top", "मुंडेर")
                      : i === m.floors.length + 1
                        ? l("Roof", "छत")
                        : "L" + (i - 1)}{" "}
                  · {n}
                </text>
              </g>
            );
          })}
        </svg>
      </article>
      {m.floors.map((rooms, i) => {
        const a = openings(m.brief, rooms, i);
        return (
          <article key={i}>
            <h2>
              {p.name} · L{i} · {riseAt(m, i)} ft
            </h2>
            <p>
              {l(
                "Room dimensions and opening widths in feet · verify on site",
                "कमरे और दरवाज़े-खिड़की की चौड़ाई फुट में · साइट पर जाँचें",
              )}
            </p>
            <table style={{ width: "100%", fontSize: 12, textAlign: "left" }}>
              <thead>
                <tr>
                  <th>{l("Room", "कमरा")}</th>
                  <th>X / Y</th>
                  <th>{l("Size", "माप")}</th>
                  <th>{l("Door", "दरवाज़ा")}</th>
                  <th>{l("Window", "खिड़की")}</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => {
                  const op = a.result.get(r.id);
                  return (
                    <tr key={r.id}>
                      <td>{roomName(r, hi)}</td>
                      <td>
                        {r.x} / {r.y}
                      </td>
                      <td>
                        {r.w} × {r.h}
                      </td>
                      <td>{op?.door?.open ? "—" : (op?.door?.size ?? "—")}</td>
                      <td>{op?.window?.size ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p>
              {l(
                "Origin at rear left. Measurements only, do not scale print.",
                "माप पीछे बाएँ कोने से हैं। प्रिंट पर स्केल रखकर माप न लें।",
              )}
            </p>
          </article>
        );
      })}
    </>
  );
}
