import { useMemo, useState } from "react";
import { Sparkles, CheckCircle2, ChevronDown } from "lucide-react";
import { optimise } from "../domain/optimise";
import { type Building, review, labels } from "../domain/plan";
import {
  type Learning,
  analyse,
  reasons,
  rank,
  priorities,
  type Focus,
  fingerprint,
} from "../domain/choices";
import { study } from "../domain/study";
import { rupees } from "../domain/model";
import { classic } from "../domain/layout";
import { of, type Project } from "../domain/model";
import PlanDrawing, { FloorPicker } from "./PlanDrawing";
import { useApp } from "./ui";
import CustomerAccess from "./CustomerAccess";

type Option = { model: Building; name: string; id: string; status?: string };
export function PlanOptions({
  project,
  options,
  selected,
  pick,
  hi,
  learning,
  approved,
  disabled,
  improve,
}: {
  project?: Project;
  options: Option[];
  selected: string;
  pick: (id: string) => void;
  hi: boolean;
  learning?: Learning;
  approved?: string;
  disabled?: boolean;
  improve?: (pair: Building[], selected: number) => void;
}) {
  const l = (en: string, h: string) => (hi ? h : en);
  const [proposal, preview] = useState<{
    key: string;
    plans: ReturnType<typeof optimise>[];
  }>();
  const [level, viewLevel] = useState(0);
  const levels = Math.max(1, ...options.map((x) => x.model.floors.length));
  const floor = level < levels ? level : 0;
  const [thinking, wait] = useState(false);
  const [focus, set] = useState<Focus>("balanced");
  const metrics = useMemo(
    () => options.map((o) => analyse(o.model)),
    [options],
  );
  const studies = useMemo(
    () =>
      project ? options.map((x) => study(project, x.model, learning)) : [],
    [project, options, learning],
  );
  const scores = studies.map((s) => s.score);
  const best =
    scores.length && focus === "balanced"
      ? scores.indexOf(Math.max(...scores))
      : rank(metrics, focus, learning);
  if (!options.length) return null;
  const unit = l(" ft²", " वर्ग फुट");
  const current = options.findIndex((o) => o.id === selected);
  const floorArea = metrics[best];
  const key = JSON.stringify([focus, options.map((x) => x.id)]);
  const result = proposal?.key === key ? proposal.plans : undefined;
  return (
    <div className="compareChoices">
      <div className="choiceTop">
        <b>
          <Sparkles size={17} />
          {l("What matters most?", "आपके लिए क्या ज़रूरी है?")}
        </b>
        <select
          aria-label={l("Priority", "प्राथमिकता")}
          value={focus}
          onChange={(e) => set(e.target.value as Focus)}
        >
          {Object.entries(priorities).map(([key, pair]) => (
            <option key={key} value={key}>
              {pair[hi ? 1 : 0]}
            </option>
          ))}
        </select>
      </div>
      {improve && (
        <div className="planSearch">
          <button
            className="btn"
            type="button"
            disabled={thinking || disabled}
            onClick={() => {
              wait(true);
              setTimeout(() => {
                try {
                  preview({
                    key,
                    plans: options.map((o) =>
                      optimise(o.model, focus, learning),
                    ),
                  });
                } finally {
                  wait(false);
                }
              }, 40);
            }}
          >
            <Sparkles size={16} />
            {thinking
              ? l("Checking layouts…", "जगह जाँच रहे हैं…")
              : l("Optimise room sizes", "AI से जगह सुधारें")}
          </button>
          {result && (
            <div role="status">
              <b>
                {result.reduce((n, r) => n + r.tried, 0)}{" "}
                {l("wall adjustments checked", "बदलाव जाँचे")}
              </b>
              {result.map(({ changes }, i) => (
                <p key={i}>
                  <b>{"AB"[i]}</b> ·{" "}
                  {changes.length
                    ? changes
                        .map(
                          (c) =>
                            (c.floor ? "G+" + c.floor : "G") +
                            " " +
                            (hi ? labels[c.type] : c.type) +
                            " " +
                            (c.delta > 0 ? "+" : "") +
                            c.delta,
                        )
                        .join(" · ") + l(" ft²", " वर्ग फुट")
                    : l("Keep these sizes", "मौजूदा माप ही रखें")}
                </p>
              ))}
              {result.some((x) => x.changes.length > 0) && (
                <>
                  <small>
                    {l(
                      "Same plot and floor area. Review changes before sharing.",
                      "प्लॉट और अंदर का कुल क्षेत्र उतना ही है। ग्राहक को दिखाने से पहले माप जाँचें।",
                    )}
                  </small>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      const next = result.map((r) => r.model);
                      improve(
                        next,
                        rank(
                          result.map((x) => x.metrics),
                          focus,
                          learning,
                        ),
                      );
                      preview(undefined);
                    }}
                  >
                    {l("Use revised drafts", "सुधारे हुए नक्शे खोलें")}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {levels > 1 && (
        <FloorPicker count={levels} active={floor} pick={viewLevel} hi={hi} />
      )}
      <div className="choiceTiles">
        {options.map(({ model: m, name, id, status }, i) => {
          const x = metrics[i],
            b = m.brief;
          return (
            <button
              type="button"
              key={id}
              disabled={disabled}
              className="choiceTile"
              aria-label={l("View option ", "विकल्प देखें ") + "AB"[i]}
              aria-pressed={id === selected}
              onClick={() => pick(id)}
            >
              {studies[i] && (
                <small>
                  {rupees(studies[i].cost)} · खिड़की {studies[i].lit}/
                  {studies[i].total} · हवा का रास्ता {studies[i].air}
                </small>
              )}
              <span className="tileHeading">
                <b>{"AB"[i]}</b>
                {approved === id ? (
                  <em>{l("Approved", "मंज़ूर")}</em>
                ) : status === "Changes" ? (
                  <em>{l("Changes", "बदलाव")}</em>
                ) : (
                  best === i && <em>{l("Suggested", "सुझाव")}</em>
                )}
              </span>
              <div className="planThumb">
                {m.floors[floor] ? (
                  <PlanDrawing
                    key={floor}
                    model={m}
                    floor={floor}
                    hi={hi}
                    miniature
                  />
                ) : (
                  <small>
                    {l(
                      "This option has no such floor",
                      "इस विकल्प में यह मंज़िल नहीं है",
                    )}
                  </small>
                )}
              </div>
              <strong>{name}</strong>
              <small>
                {b.width} × {b.depth} {l("ft", "फुट")} · {m.floors.length}{" "}
                {l("fl.", "मंज़िल")}
              </small>
              <span>
                {x.beds} {l("bed", "बेडरूम")} · {x.baths} {l("bath", "बाथ")}
              </span>
              <span>
                {l("Corridor", "गलियारा")} {x.corridor}
                {unit}
              </span>
              <span>
                {l("Inner walls", "अंदर की दीवारें")} {Math.round(x.walls)}{" "}
                {l("ft", "फुट")}
              </span>
              <span>
                {l("Windows", "खिड़कियाँ")} {x.windows}
              </span>
              {x.smallest > 0 && (
                <span>
                  {l("Smallest bed", "छोटा बेडरूम")} {x.smallest}
                  {unit}
                </span>
              )}
              <small>{reasons(x, metrics, hi)}</small>
              {!!x.issues && (
                <small>
                  {l("Check", "जाँचें")} · {x.issues}
                </small>
              )}
            </button>
          );
        })}
      </div>
      <div className="choiceAdvice">
        <strong>
          {l("Suggestion", "सुझाव")} · {"AB"[best]}
        </strong>{" "}
        {focus === "privacy"
          ? l("Bedrooms off a passage", "गलियारे से खुलने वाले बेडरूम") +
            " " +
            floorArea.privateBeds +
            " · " +
            l("Separate kitchens", "अलग किचन") +
            " " +
            floorArea.privateKitchen
          : focus === "bed"
            ? l("Smallest bedroom", "सबसे छोटा बेडरूम") +
              " " +
              floorArea.smallest +
              unit
            : focus === "light"
              ? l("Window openings", "खिड़कियाँ") + " " + floorArea.windows
              : l("Inside floor", "अंदर का फ़र्श") +
                " " +
                floorArea.inside +
                unit +
                " · " +
                l("Dedicated corridor", "अलग गलियारा") +
                " " +
                floorArea.corridor +
                unit}
        {focus === "balanced" && !!learning?.count && (
          <div>
            {l(
              "Includes choices learned from your projects",
              "आपकी पिछली साइटों की पसंद भी शामिल है",
            )}{" "}
            · {learning.count}
          </div>
        )}
        <small>
          {l(
            "Preview shows ground level. Measurements cover all floors. Check ventilation and structural details with your engineer.",
            "छोटे नक्शे में नीचे की मंज़िल है। माप सभी मंज़िलों के हैं। हवा, रोशनी और ढाँचा इंजीनियर से जाँचें।",
          )}
        </small>
      </div>
      {current >= 0 && (
        <strong className="showingPlan">
          {l("Viewing", "अभी खुला है")} · {"AB"[current]} ·{" "}
          {options[current].name}
        </strong>
      )}
    </div>
  );
}
export function shortlist(
  options: Building[],
  model: Building,
  history: Learning | undefined,
  originalPair: Building[],
) {
  if (
    originalPair.length &&
    originalPair.some((x) => fingerprint(x) === fingerprint(model))
  )
    return originalPair;
  const selected = options.findIndex((x) => x.variant === model.variant);
  let pool = options.filter(
    (x) => fingerprint(x) !== fingerprint(model) && x.variant !== model.variant,
  );
  if (pool.length === 0 && !review(model).length) {
    for (const v of [0, 1, 2]) {
      const other = classic(model.brief, v);
      if (
        other &&
        !review(other).length &&
        JSON.stringify(other.floors) !== JSON.stringify(model.floors)
      ) {
        pool = [other];
        break;
      }
    }
  }
  if (!pool.length) return [model];
  const best = pool[rank(pool.map(analyse), "balanced", history)];
  return selected > 0 ? [best, model] : [model, best];
}
export function PlanLab({
  p,
  model,
  options,
  choose,
  improve,
}: {
  improve?: (pair: Building[], selected: number) => void;
  p: Project;
  model: Building;
  options: Building[];
  choose: (m: Building) => void;
}) {
  const { hi, l, state, save, busy, go, error } = useApp();
  const [open, toggle] = useState(false);
  const list = options.filter((m) => !review(m).length);
  const plans = of(p, "plan");
  const saved = list.map((m) =>
    plans.find((r) => fingerprint(r.model) === fingerprint(m)),
  );
  const ready = saved.every(Boolean);
  const current = fingerprint(model);
  return (
    <section className="planLab">
      <button
        className="labTrigger"
        type="button"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Sparkles size={18} />
        <span>
          {l("AI plan comparison", "AI से नक्शों की तुलना")}
          <small>
            {l(
              "Compare layouts and send options for approval",
              "नक्शे मिलाएँ और ग्राहक को पसंद करने दें",
            )}
          </small>
        </span>
        <ChevronDown size={18} />
      </button>
      {open && (
        <div className="labBody">
          {list.length ? (
            <>
              <PlanOptions
                project={p}
                improve={improve}
                hi={hi}
                learning={state.learning}
                options={list.map((model, i) => ({
                  id: fingerprint(model),
                  model,
                  name: saved[i]?.name ?? l("New plan", "नया नक्शा"),
                }))}
                selected={current}
                pick={(id) => {
                  const chosen = list.find((x) => fingerprint(x) === id);
                  if (chosen && id !== current) choose(chosen);
                }}
              />
              <div className="actions">
                <button className="btn" onClick={() => go("3d", p.id)}>
                  {l("View current in 3D", "खुला नक्शा 3D में देखें")}
                </button>
                {!ready && (
                  <button
                    className="btn primary saveChoices"
                    disabled={busy}
                    onClick={() =>
                      save({
                        action: "saveSet",
                        projectId: p.id,
                        data: { models: list },
                      })
                    }
                  >
                    {l("Save options", "सभी विकल्प सेव करें")} · {list.length}
                  </button>
                )}
              </div>
              {ready && (
                <CustomerAccess p={p} preset={saved.map((r) => r!.id)} />
              )}
              {!list.some((x) => fingerprint(x) === current) && (
                <p>
                  {l(
                    "The current draft isn't among these checked options. Select one to open it.",
                    "खुला नक्शा इन विकल्पों में शामिल नहीं है। कोई विकल्प दबाकर खोलें।",
                  )}
                </p>
              )}
              {error && <p className="error">{error}</p>}
            </>
          ) : (
            <p>
              {l(
                "No checked layouts. Review plot dimensions and room needs.",
                "अभी कोई नक्शा जाँच में पास नहीं हुआ। प्लॉट का माप और कमरों की ज़रूरत देखें।",
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
export function Approved({
  p,
  current,
  restore,
}: {
  p: Project;
  current: boolean;
  restore: () => void;
}) {
  const { l } = useApp();
  const chosen = p.rows.find((r) => r.id === p.approvedId);
  if (!chosen || !(chosen.kind === "plan" || chosen.kind === "design"))
    return null;
  return (
    <div className="chosenPlan" data-choice={chosen.id} data-current={current}>
      <CheckCircle2 size={18} />
      <strong>
        {l("Customer approved", "ग्राहक की मंज़ूरी")} · {chosen.name}
        {chosen.kind === "design" ? " · v" + chosen.revision : ""}
      </strong>
      {!current && (
        <button className="btn" onClick={restore}>
          {l("Return to approved plan", "मंज़ूर नक्शा खोलें")}
        </button>
      )}
    </div>
  );
}
