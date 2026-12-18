import { SupplierBook } from "./SupplyDesk";
import { useState } from "react";
import { useApp } from "./ui";
import { of, today, rupees as rs, sum, type Project } from "../domain/model";
import { projectSchedule, templateCounts, span } from "../domain/schedule";
import { accounts } from "../domain/accounts";
import { ChartNoAxesCombined, ChevronDown } from "lucide-react";

export function Timing({ p }: { p: Project }) {
  const { l, v, day, busy, save, state } = useApp();
  const [source, pick] = useState(""),
    [start, change] = useState(p.start || today());
  const choices = state.projects.filter(
    (s) => !s.archived && s.id !== p.id && of(s, "task").length,
  );
  const src = choices.find((s) => s.id === source),
    counts = src && templateCounts(src);
  if (!of(p, "task").length) {
    if (
      !choices.length ||
      of(p, "material").length ||
      of(p, "boq").length ||
      of(p, "terms").length
    )
      return null;
    return (
      <details className="timeAdvice template">
        <summary>{l("Reuse an earlier site", "पुरानी साइट जैसा काम है?")}</summary>
        <form
          className="buildStack"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              src &&
              confirm(
                l(
                  "Copy work, rates and material names? Check all dates and quantities.",
                  "काम, रेट और मटेरियल की सूची लें? तारीखें और मात्रा जाँच लें।",
                ),
              )
            )
              save({
                action: "template",
                projectId: p.id,
                id: src.id,
                data: { start },
              });
          }}
        >
          <label className="field">
            {l("Use site as template", "किस साइट की सूची लें?")}
            <select
              required
              name="source"
              value={source}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">—</option>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {l("Start work", "काम की शुरुआत")}
            <input
              type="date"
              required
              name="firstDay"
              value={start}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          {counts && (
            <>
              <p>
                {l("Tasks", "काम")} {counts.tasks} ·{" "}
                {l("Material types", "मटेरियल")} {counts.materials} ·{" "}
                {l("Estimate items", "खर्च के आइटम")} {counts.items}
              </p>
              <small>
                {l(
                  "Copies editable tasks, quantities and rates. No contacts, notes, files, transactions or approvals. Check names and prices.",
                  "सिर्फ़ काम, मटेरियल, मात्रा और दरें आएँगी। लोग, नोट्स, पेमेंट, फ़ोटो और मंज़ूरी अलग रहेंगे। नाम और रेट जाँच लें।",
                )}
              </small>
              <button className="btn" disabled={busy}>
                {l("Copy lists", "सूचियाँ लें")}
              </button>
            </>
          )}
        </form>
      </details>
    );
  }
  let a;
  try {
    a = projectSchedule(p);
  } catch {
    return <p>{l("Check task dates.", "काम की तारीखें जाँचें।")}</p>;
  }
  if (!a.finish) return null;
  const delay = p.target ? span(p.target, a.finish) : 0;
  return (
    <div className="timeAdvice buildStack">
      <b>
        {l("Possible finish", "काम पूरा होने का अंदाज़ा")} · {day(a.finish, true)}
      </b>
      {delay > 0 && (
        <strong className="warn">
          {l(
            "Past target by " + delay + " days",
            "तय तारीख से " + delay + " दिन आगे",
          )}
        </strong>
      )}
      <small>
        {l("Overdue", "देरी")} {a.late.length} ·{" "}
        {l("Waiting or blocked", "रुके हुए")} {a.blocked.length}
      </small>
      {a.ready[0] && (
        <span>
          {l("Next work", "अगला काम")} · {v(a.ready[0].name)}
        </span>
      )}
      <small>{a.path.map((x) => v(x)).join(" → ")}</small>
      <small>
        {l(
          "Calendar days. Undated work counts as one day. Confirm time for work already started or blocked.",
          "छुट्टी भी गिनी है। बिना आखिरी तारीख का काम एक दिन माना है। चल रहे या रुके काम का समय खुद जाँचें।",
        )}
      </small>
      {!!a.changes.length && (
        <details>
          <summary>
            {l("Review date changes", "नई तारीखें देखें")} · {a.changes.length}
          </summary>
          {a.changes.map((t) => (
            <p key={t.id}>
              {v(t.name)} · {day(t.was, true)} → {day(t.date, true)}{" "}
              {t.due && " – " + day(t.due, true)}
            </p>
          ))}
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  l(
                    "Move pending tasks to the dates shown?",
                    "जो काम शुरू नहीं हुए, उनकी दिखाई गई तारीखें सेव करें?",
                  ),
                )
              )
                save({
                  action: "retime",
                  projectId: p.id,
                  data: { asOf: today(), changes: a.changes },
                });
            }}
          >
            {l("Save new dates", "नई तारीखें सेव करें")}
          </button>
        </details>
      )}
    </div>
  );
}

export function BusinessMoney({ projects }: { projects: Project[] }) {
  const { l, go } = useApp();
  if (!projects.length) return null;
  const list = projects.map((p) => ({ p, ...accounts(p) }));
  const complete = list.filter((a) => a.p.status === "Completed");
  const repeats = new Set(
    projects
      .filter(
        (p, i) => projects.findIndex((s) => s.clientId === p.clientId) !== i,
      )
      .map((p) => p.clientId),
  );
  const row = (label: string, value: string | number) => (
    <div className="buildLine">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
  return (
    <details className="panel shareUpdate businessMoney">
      <summary>
        <ChartNoAxesCombined size={19} />
        {l("All sites · business summary", "सभी साइटों का हिसाब")}
        <ChevronDown size={16} />
      </summary>
      <div className="buildStack">
        <small>
          {l(
            "Excludes archived and cancelled sites.",
            "बंद करके हटाई गई और रद्द साइटें अलग हैं।",
          )}
        </small>
        {row(l("Completed sites", "पूरी साइटें"), complete.length)}
        {row(
          l("Clients with multiple sites", "दो या ज़्यादा साइट वाले ग्राहक"),
          repeats.size,
        )}
        {row(
          l("Received", "ग्राहकों से मिले"),
          rs(sum(list, (a) => a.p.totals.received)),
        )}
        {row(l("Paid out", "खर्च में दिए"), rs(sum(list, (a) => a.paidOut)))}
        {row(
          l("Supplier dues", "सप्लायर का उधार"),
          rs(sum(list, (a) => a.supplierDue)),
        )}
        {row(l("Wages due", "लेबर को देना है"), rs(sum(list, (a) => a.wageDue)))}
        {row(
          l("Wages earned", "कुल बनी मज़दूरी"),
          rs(sum(list, (a) => sum(a.workers, (w) => w.earned))),
        )}
        <SupplierBook projects={projects} />
        {list.map((a) => (
          <article key={a.p.id}>
            <strong>{a.p.name}</strong>
            {row(
              l("Recorded cost incl. wages", "अब तक की लागत"),
              rs(a.incurred),
            )}
            {row(l("Cash balance", "नकद बाकी"), rs(a.cash))}
            {row(
              a.completed
                ? l("Recorded profit / loss", "दर्ज मुनाफ़ा या नुकसान")
                : l("Expected profit / loss", "मुनाफ़े या नुकसान का अंदाज़ा"),
              a.profit === undefined
                ? "—"
                : rs(a.profit) + " (" + a.margin + "%)",
            )}
            {a.need > 0 &&
              row(l("Shortfall incl. orders", "ऑर्डर समेत कम पड़ेंगे"), rs(a.need))}
            <button className="textlink" onClick={() => go("site", a.p.id)}>
              {l("Open site diary", "साइट डायरी खोलें")} →
            </button>
          </article>
        ))}
      </div>
    </details>
  );
}
