import { Timing } from "./Planning";
import { Accounts, OrderCard } from "./Accounts";
import { fieldSite } from "../domain/diary";
import { DiaryForm, topics, skies } from "./Diary";
import { useState } from "react";
import {
  NotebookPen,
  Truck,
  ListChecks,
  CalendarDays,
  ChartNoAxesCombined,
  Plus,
  ChevronRight,
} from "lucide-react";
import { useApp } from "./ui";
import {
  of,
  rupees as rs,
  today,
  line,
  sum,
  openTask,
  type Project,
} from "../domain/model";
import { inspections } from "../domain/scope";
export default function SiteBook({ p }: { p: Project }) {
  const { l, hi, v, open, go, save, busy, day } = useApp();
  const [tab, set] = useState(0),
    [stage, choose] = useState(0),
    [when, date] = useState(today()),
    [mat, select] = useState(of(p, "material")[0]?.id || "");
  const [qty, Q] = useState(""),
    [rate, R] = useState("");
  const labels = [
    l("Diary", "डायरी"),
    l("Orders", "ऑर्डर"),
    l("Quality", "जाँच"),
    l("Schedule", "समय"),
    l("Accounts", "हिसाब"),
  ];
  const logs = of(p, "log"),
    orders = of(p, "order"),
    materials = of(p, "material"),
    tasks = of(p, "task").sort((a, b) => a.date.localeCompare(b.date)),
    t = p.totals;
  const section = stage === inspections.length - 1 ? "Handover" : "Inspection";
  const checks = inspections[stage].filter((_, i) => i >= 2 && i % 2 === 0);
  const ledger = logs.filter((r) =>
    tab === 0 ? r.section === "Diary" : r.section !== "Diary",
  );
  const openIssues = logs.filter((r) => ["Open", "Fixed"].includes(r.status));
  const add = (kind: "log" | "order", data: object, id?: string) =>
    save({
      action: "save",
      kind,
      id,
      projectId: p.id,
      data: { date: today(), ...data },
    });
  const title = (k: string) =>
    ({
      Open: l("Open", "बाकी"),
      Fixed: l("Fixed", "सुधार हुआ"),
      Verified: l("Verified", "जाँच पूरी"),
      Recorded: l("Recorded", "दर्ज"),
    })[k] || k;
  const field = (
    label: string,
    name: string,
    required = false,
    type = "text",
    value = "",
  ) => (
    <label className="field">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        maxLength={180}
        defaultValue={value}
      />
    </label>
  );
  const notes = (
    <label className="field">
      {l("Notes", "विवरण")}
      <textarea name="notes" maxLength={2000} />
    </label>
  );
  const pair = (s: string, t: string | number) => (
    <div className="buildLine" key={s}>
      <span>{s}</span>
      <b>{t}</b>
    </div>
  );
  const end = tasks.reduce(
    (a, r) => (a > (r.due || r.date) ? a : r.due || r.date),
    today(-36500),
  );
  const days = (a: string, b: string) =>
    Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const range = tasks.length ? Math.max(1, days(tasks[0].date, end) + 1) : 1;
  const hist = orders.filter((r) => r.materialId === mat);
  const supplies = of(p, "movement").filter(
    (r) => r.materialId === mat && r.type === "Purchase",
  );
  const summary = (
    <section className="panel buildCard">
      <h2>{l("Site summary", "साइट का हाल")}</h2>
      <div>
        {pair(l("Progress", "साइट प्रोग्रेस"), t.progress + "%")}
        {pair(l("Open checks", "बाकी जाँच"), openIssues.length)}
        {pair(
          l("Overdue tasks", "समय से पीछे काम"),
          tasks.filter((r) => openTask(r) && r.due && r.due < today()).length,
        )}
        {pair(
          l("Pending orders", "मटेरियल आना बाकी"),
          orders.filter((r) => !r.received).length,
        )}
        {pair(
          l("Low stock items", "कम स्टॉक"),
          t.stock.filter((r) => r.low).length,
        )}
      </div>
      <button className="btn" onClick={() => go("progress", p.id)}>
        {l("Progress & photos", "काम और फ़ोटो")}
        <ChevronRight size={16} />
      </button>
    </section>
  );
  return (
    <div className="delivery">
      <div className="buildNav">
        {labels.map((s, i) => {
          const Icon = [
            NotebookPen,
            Truck,
            ListChecks,
            CalendarDays,
            ChartNoAxesCombined,
          ][i];
          return (
            <button key={i} aria-pressed={tab === i} onClick={() => set(i)}>
              <Icon size={16} />
              {s}
            </button>
          );
        })}
      </div>
      <div className="buildLayout">
        <div className="buildStack">
          {(tab === 0 || tab === 2) && (
            <>
              {tab === 0 ? (
                <DiaryForm
                  key={p.id}
                  site={fieldSite(p)}
                  hi={hi}
                  when={when}
                  date={date}
                >
                  <div className="buildNotice">
                    {l("Attendance entries", "हाज़िरी रिकॉर्ड")} ·{" "}
                    {of(p, "attendance").filter((r) => r.date === when).length}
                    　{l("Stock entries", "स्टॉक रिकॉर्ड")} ·{" "}
                    {of(p, "movement").filter((r) => r.date === when).length}　
                    {l("Spend", "खर्च")} ·{" "}
                    {rs(
                      sum(
                        t.costs.filter((r) => r.date === when),
                        (r) => r.amount,
                      ),
                    )}
                  </div>
                </DiaryForm>
              ) : (
                <form
                  key={tab + "-" + stage}
                  className="panel buildCard"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      d = new FormData(form);
                    const done = d.getAll("checks");
                    const status =
                      done.length === checks.length ? "Verified" : "Open";
                    if (
                      status === "Verified" &&
                      !confirm(
                        l(
                          "Confirm these checks were verified on site?",
                          "साइट पर सभी चेक पूरे होने की पुष्टि करें।",
                        ),
                      )
                    )
                      return;
                    if (
                      await add("log", {
                        ...Object.fromEntries(d),
                        name: inspections[stage][0],
                        checks: done,
                        section,
                        status,
                        date: when,
                      })
                    )
                      form.reset();
                  }}
                >
                  <h2>{l("Quality & handover", "गुणवत्ता और घर सौंपना")}</h2>
                  <div className="buildFields">
                    <label className="field">
                      {l("Date", "तारीख")}
                      <input
                        required
                        type="date"
                        value={when}
                        onChange={(e) => date(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      {l("Checklist", "चेकलिस्ट")}
                      <select
                        value={stage}
                        onChange={(e) => choose(+e.target.value)}
                      >
                        {inspections.map((a, i) => (
                          <option key={i} value={i}>
                            {a[hi ? 1 : 0]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {field(
                      l("Responsible person", "ज़िम्मेदार व्यक्ति"),
                      "owner",
                      tab === 2,
                    )}
                    {tab === 2 &&
                      field(
                        l("Review by", "जाँच की तारीख"),
                        "due",
                        false,
                        "date",
                      )}
                  </div>
                  <>
                    {checks.map((c, i) => (
                      <label className="checkbox" key={i}>
                        <input type="checkbox" name="checks" value={c} />
                        {hi ? inspections[stage][3 + 2 * i] : c}
                      </label>
                    ))}
                    <p>
                      {l(
                        "Leave pending items unchecked. Record the issue below. Required professional inspections still apply.",
                        "बाकी काम पर टिक न लगाएँ। समस्या नीचे लिखें। ज़रूरी पेशेवर जाँच भी कराएँ।",
                      )}
                    </p>
                    {section === "Handover" && (
                      <p className="buildNotice">
                        {l(
                          "Review open checks, pending work and balance before handover.",
                          "घर सौंपने से पहले बाकी जाँच, काम और बकाया देखें।",
                        )}{" "}
                        {openIssues.length} · {tasks.filter(openTask).length} ·{" "}
                        {rs(t.pending)}
                      </p>
                    )}
                  </>
                  {notes}
                  <button disabled={busy} className="btn primary">
                    <Plus size={16} />
                    {l("Record check", "जाँच दर्ज करें")}
                  </button>
                </form>
              )}
              {tab === 2 && (
                <a
                  download
                  className="btn"
                  href={"/api/report/" + p.id + "?handover=1"}
                >
                  {l("Handover PDF", "घर सौंपने की रिपोर्ट PDF")}
                </a>
              )}
              {ledger.map((a) => (
                <section key={a.id} className="panel buildCard">
                  <div className="buildRow">
                    <strong>
                      {inspections.find((row) => row[0] === a.name)?.[
                        hi ? 1 : 0
                      ] || a.name}
                    </strong>
                    <small>{title(a.status)}</small>
                  </div>
                  <p>
                    {day(a.date, true)} · {a.owner}{" "}
                    {a.due && " · " + day(a.due)}{" "}
                  </p>
                  {a.topic && (
                    <small>
                      {topics.find((x) => x[0] === a.topic)?.[hi ? 2 : 1]}
                      {a.weather &&
                        " · " +
                          skies.find((x) => x[0] === a.weather)?.[hi ? 2 : 1]}
                    </small>
                  )}
                  {a.file?.mime.startsWith("image/") && (
                    <a
                      href={"/api/file/" + a.file.id}
                      target="_blank"
                      rel="noopener"
                    >
                      <img
                        loading="lazy"
                        className="siteSnapshot"
                        alt={a.name}
                        src={"/api/file/" + a.file.id}
                      />
                    </a>
                  )}
                  {a.checks.map((c) => (
                    <small key={c}>✓ {c}</small>
                  ))}
                  {a.notes && (
                    <div
                      style={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {a.notes}
                    </div>
                  )}
                  {a.status !== "Recorded" && a.status !== "Verified" && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => {
                        const fixed = a.status === "Fixed";
                        const note = prompt(
                          fixed
                            ? l(
                                "Who verified all remaining items on site?",
                                "साइट पर बाकी जाँच किसने पूरी की?",
                              )
                            : l("What was fixed?", "क्या सुधार किया गया?"),
                        );
                        if (note?.trim())
                          add(
                            "log",
                            {
                              ...a,
                              status: fixed ? "Verified" : "Fixed",
                              notes:
                                a.notes +
                                "\n" +
                                today() +
                                " · " +
                                title(fixed ? "Verified" : "Fixed") +
                                " · " +
                                note.trim(),
                            },
                            a.id,
                          );
                      }}
                    >
                      {a.status === "Fixed"
                        ? l("Verify fix", "सुधार जाँचें")
                        : l("Record fix", "सुधार दर्ज करें")}
                    </button>
                  )}
                </section>
              ))}
            </>
          )}
          {tab === 1 && (
            <>
              <section className="panel buildCard">
                <h2>{l("Supplier order", "सप्लायर ऑर्डर")}</h2>
                {materials.length ? (
                  <form
                    className="buildStack"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget,
                        d = new FormData(form);
                      if (
                        await add("order", {
                          ...Object.fromEntries(d),
                          materialId: mat,
                          quantity: Number(qty),
                          rate: Number(rate),
                        })
                      ) {
                        form.reset();
                        Q("");
                        R("");
                      }
                    }}
                  >
                    <div className="buildFields">
                      <label className="field">
                        {l("Material", "मटेरियल")}
                        <select
                          value={mat}
                          onChange={(e) => select(e.target.value)}
                        >
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} · {m.unit}
                            </option>
                          ))}
                        </select>
                      </label>
                      {field(l("Supplier", "सप्लायर"), "name", true)}
                      {field(l("Phone", "फ़ोन"), "phone", false, "tel")}
                      {field(
                        l("Delivery due", "डिलीवरी तारीख"),
                        "due",
                        true,
                        "date",
                        today(3),
                      )}
                      <label className="field">
                        {l("Quantity", "मात्रा")}
                        <input
                          type="number"
                          min=".001"
                          step=".001"
                          max="1000000"
                          required
                          value={qty}
                          onChange={(e) => Q(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        {l("Unit rate ₹", "रेट ₹")}
                        <input
                          type="number"
                          min=".01"
                          max="1000000"
                          step=".01"
                          required
                          value={rate}
                          onChange={(e) => R(e.target.value)}
                        />
                      </label>
                    </div>
                    {notes}
                    <div className="buildRow">
                      <b>{rs(Number(qty) * Number(rate))}</b>
                      <button className="btn primary" disabled={busy}>
                        {l("Save order", "ऑर्डर सेव करें")}
                      </button>
                    </div>
                    <p>
                      {l(
                        "Record only the quantity received. Each delivery is added to stock and costs.",
                        "जितना सामान आया है उतना ही दर्ज करें। वही स्टॉक और खर्च में जुड़ेगा। मटेरियल में दोबारा न जोड़ें।",
                      )}
                    </p>
                    {(hist.length > 0 || supplies.length > 0) && (
                      <details>
                        <summary>
                          {l("Compare supplier rates", "सप्लायर की दरें मिलाएँ")}
                        </summary>
                        {[...hist.filter((x) => !x.received), ...supplies]
                          .sort((a, b) => a.rate - b.rate)
                          .map((o) => (
                            <div className="buildLine" key={o.id}>
                              <span>
                                {(o.kind === "order" ? o.name : o.supplier) ||
                                  "—"}{" "}
                                · {day(o.date)}
                              </span>
                              <b>{rs(o.rate)}</b>
                            </div>
                          ))}
                      </details>
                    )}
                  </form>
                ) : (
                  <button
                    className="btn"
                    onClick={() => open({ type: "material", p })}
                  >
                    {l("Add material", "मटेरियल जोड़ें")}
                  </button>
                )}
              </section>
              {orders.map((o) => (
                <OrderCard p={p} o={o} key={o.id} />
              ))}
            </>
          )}
          {tab === 3 && (
            <section className="panel buildCard">
              <div className="buildRow">
                <h2>{l("Site timeline", "काम की समय सारणी")}</h2>
                <button className="textlink" onClick={() => go("tasks", p.id)}>
                  {l("Manage tasks", "काम बदलें")}
                </button>
              </div>
              <Timing key={p.id} p={p} />
              {!tasks.length ? (
                <form
                  className="buildStack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    if (
                      confirm(
                        l(
                          "Add 10 consecutive draft stages? Check dates with the contractor.",
                          "10 चरण जोड़ें? तारीखें ठेकेदार से जाँचें।",
                        ),
                      )
                    )
                      save({
                        action: "schedule",
                        projectId: p.id,
                        data: {
                          start: data.get("start"),
                          days: Number(data.get("days")),
                        },
                      });
                  }}
                >
                  <p>
                    {l(
                      "Draft template only. Set actual durations with your site engineer.",
                      "सिर्फ शुरुआती समय सारणी। असली अवधि इंजीनियर से तय करें।",
                    )}
                  </p>
                  {field(
                    l("Start", "शुरुआत"),
                    "start",
                    true,
                    "date",
                    p.start || today(),
                  )}
                  <label className="field">
                    {l("Days per stage", "हर काम में कितने दिन लगेंगे?")}
                    <input
                      type="number"
                      name="days"
                      min={1}
                      max={365}
                      required
                      defaultValue={7}
                    />
                  </label>
                  <button disabled={busy} className="btn primary">
                    {l("Add schedule", "समय सारणी जोड़ें")}
                  </button>
                </form>
              ) : (
                tasks.map((o) => (
                  <button
                    className="timeLine"
                    key={o.id}
                    onClick={() => open({ type: "task", p, row: o })}
                  >
                    <span className="buildRow">
                      <strong>{v(o.name)}</strong>
                      <small>
                        {day(o.date)} – {day(o.due || o.date)} · {v(o.status)}
                      </small>
                    </span>
                    <i>
                      <b
                        style={{
                          left:
                            (100 * days(tasks[0].date, o.date)) / range + "%",
                          width:
                            (100 * (days(o.date, o.due || o.date) + 1)) /
                              range +
                            "%",
                          background:
                            o.status === "Completed"
                              ? "#348461"
                              : o.due && o.due < today()
                                ? "#c54d36"
                                : "#e89a4d",
                        }}
                      />
                    </i>
                  </button>
                ))
              )}
            </section>
          )}
          {tab === 4 && <Accounts p={p} />}
        </div>
        <div className="buildStack">
          {summary}
          <section className="panel buildCard">
            <button className="textlink" onClick={() => go("design", p.id)}>
              {l("Design, cost & reviews", "डिज़ाइन, लागत और मंज़ूरी")}
              <ChevronRight size={16} />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
