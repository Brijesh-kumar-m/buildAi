import { BusinessMoney } from "./Planning";
import Business from "./Business";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  FolderKanban,
  MapPin,
  MoreHorizontal,
  Wallet,
  ReceiptIndianRupee,
  Plus,
  Zap,
  NotebookPen,
  CircleHelp,
  Building2,
  UsersRound,
  Boxes,
  ListChecks,
  TriangleAlert,
  HardHat,
  Phone,
  Pencil,
  ArrowDownLeft,
} from "lucide-react";
import {
  active,
  of,
  openTask,
  rupees as rs,
  today,
  sum,
  type Project,
  type Row,
} from "../domain/model";
import { useApp, Blank, Add, url, type Page } from "./ui";
import { Architecture } from "./Artwork";
export const coverUrl = (p: Project) =>
  !p.cover ? "" : p.cover.length === 36 ? url(p.cover) : "/" + p.cover + ".jpg";
// Only the bundled demo covers have static thumbnails. Uploaded files
// continue to use the permission-checked URL.
export function SiteCover({p,lazy=false}:{p:Project;lazy?:boolean}) {
  if(!p.cover) return <Architecture/>;
  const sample=["sharma","verma","gupta","kapoor"].includes(p.cover);
  return <picture>
    {sample && <source media="(max-width: 760px)" srcSet={`/${p.cover}-mobile.webp`}/>}
    <img src={coverUrl(p)} loading={lazy?"lazy":"eager"} fetchPriority={lazy?"low":"auto"} decoding="async" alt=""/>
  </picture>
}
export function Site({ p }: { p: Project }) {
  const { l, v, go, open } = useApp();
  return (
    <article className="site panel">
      <button className="sitebody" onClick={() => go("overview", p.id)}>
        <div className="cover">
          <SiteCover p={p} lazy/>
          <span
            className={
              "status " +
              (p.archived
                ? "gray"
                : p.status === "Finishing"
                  ? "indigo"
                  : p.status === "Construction"
                    ? "green"
                    : "amber")
            }
          >
            <i />
            {v(p.archived ? "Archived" : p.status)}
          </span>
        </div>
        <div className="siteinfo">
          <div className="between">
            <h3>{p.name}</h3>
            <ChevronRight size={18} />
          </div>
          <span className="muted loc">
            <MapPin size={14} />
            {p.location ||
              p.address ||
              p.width + " × " + p.length + " " + p.unit}
          </span>
          <div className="between caption">
            <span>{l("Progress", "कितना काम हुआ")}</span>
            <b>{p.totals.progress}%</b>
          </div>
          <div className="bar">
            <div style={{ width: p.totals.progress + "%" }} />
          </div>
          <div className="between due">
            <span>{l("Pending payment", "बाकी पेमेंट")}</span>
            <b>{p.contractValue ? rs(p.totals.pending) : "—"}</b>
          </div>
        </div>
      </button>
      <button
        className="dots"
        onClick={() => open({ type: "alert", p })}
        aria-label={l("Options", "विकल्प") + " " + p.name}
      >
        <MoreHorizontal size={18} />
      </button>
    </article>
  );
}
export function allTasks(projects: Project[]) {
  return projects
    .flatMap((p) => of(p, "task").map((row) => ({ p, row })))
    .sort((a, b) => (a.row.due || "z").localeCompare(b.row.due || "z"));
}
export function TaskLine({
  p,
  row,
  showProject = false,
}: {
  p: Project;
  row: Row<"task">;
  showProject?: boolean;
}) {
  const { open, l, v, save, busy, day } = useApp();
  const done = row.status === "Completed";
  return (
    <div className="taskline">
      <button
        title={l("Mark complete", "पूरा करें")}
        aria-label={l("Toggle", "बदलें") + " " + row.name}
        className={"checkbox " + (done ? "checked" : "")}
        onClick={() =>
          save({
            action: "save",
            kind: "task",
            projectId: p.id,
            id: row.id,
            data: {
              ...row,
              status: done ? "Pending" : "Completed",
              percent: done ? 0 : 100,
            },
          })
        }
        disabled={busy}
      >
        {done && <Check size={14} />}
      </button>
      <button
        className="between flex1"
        onClick={() => open({ type: "task", row, p })}
      >
        <div>
          <strong className={done ? "strike" : ""}>{row.name}</strong>
          <small>
            {showProject
              ? p.name
              : [v(row.stage), row.assignee, v(row.status), row.percent + "%"]
                  .filter(Boolean)
                  .join(" · ")}
          </small>
        </div>
        <span
          className={row.due && row.due < today() && !done ? "danger" : "muted"}
        >
          {row.due === today()
            ? l("Today", "आज")
            : row.due
              ? day(row.due)
              : "—"}
        </span>
      </button>
    </div>
  );
}
export function alerts(
  projects: Project[],
  l: (a: string, b: string) => string,
) {
  return projects.filter(active).flatMap((p) => [
    ...of(p, "order")
      .filter((r) => !r.received && r.due <= today())
      .map((r) => ({
        p,
        page: "site" as Page,
        label: l("Delivery due", "डिलीवरी बाकी") + " · " + r.name,
      })),
    ...of(p, "log")
      .filter((r) => r.status === "Open" || r.status === "Fixed")
      .map((r) => ({
        p,
        page: "site" as Page,
        label: l("Site check pending", "साइट जाँच बाकी") + " · " + r.name,
      })),
    ...of(p, "decision")
      .filter((r) => r.active && r.status === "Changes")
      .map((r) => ({
        p,
        page: "design" as Page,
        label:
          l("Client requested changes", "ग्राहक ने बदलाव माँगे") +
          " · v" +
          of(p, "design").find((d) => r.designId === d.id)?.revision,
      })),
    ...(p.budget && p.totals.spent > p.budget
      ? [
          {
            p,
            page: "site" as Page,
            label:
              l("Over budget", "बजट से अधिक") +
              " · " +
              rs(p.totals.spent - p.budget),
          },
        ]
      : []),
    ...p.totals.stock
      .filter((x) => x.low)
      .map((x) => ({
        p,
        page: "materials" as Page,
        label:
          l("Low stock", "स्टॉक कम") +
          " · " +
          of(p, "material").find((m) => m.id === x.id)?.name +
          " (" +
          x.left +
          ")",
      })),
    ...of(p, "task")
      .filter((x) => openTask(x) && x.due && x.due <= today())
      .map((t) => ({
        p,
        page: "tasks" as Page,
        label:
          (t.due === today() ? l("Today", "आज") : l("Overdue", "देरी")) +
          " · " +
          t.name,
      })),
    ...(p.target && p.target < today()
      ? [
          {
            p,
            page: "overview" as Page,
            label: l("Target date passed", "तय तारीख निकल गई"),
          },
        ]
      : []),
    ...(p.totals.invoiced > p.totals.received
      ? [
          {
            p,
            page: "payments" as Page,
            label:
              l("Unpaid bills", "बकाया बिल") +
              " · " +
              rs(p.totals.invoiced - p.totals.received),
          },
        ]
      : []),
  ]);
}
export function AlertList() {
  const { l, state, go } = useApp(),
    list = alerts(state.projects, l);
  return list.length ? (
    <div>
      {list.map(({ p, page, label }, i) => (
        <button className="listbtn" key={i} onClick={() => go(page, p.id)}>
          <span className="mini amber">
            <TriangleAlert size={18} />
          </span>
          <div>
            <strong>{label}</strong>
            <small>{p.name}</small>
          </div>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  ) : (
    <Blank text={l("All caught up", "कोई सूचना नहीं")} />
  );
}
export function Activity({ p }: { p?: Project }) {
  const { state, l, v, day, go } = useApp();
  const list = state.history.filter((x) => !p || x.projectId === p.id);
  return (
    <div>
      {list.length ? (
        list.slice(0, p ? 12 : 5).map((x, i) => (
          <div className="listbtn" key={i}>
            <div>
              <strong>
                {v(x.action)} · {v(x.label)}
              </strong>
              <small>
                {x.actor} ·{" "}
                {state.projects.find((y) => y.id === x.projectId)?.name}
              </small>
            </div>
            <small>{day(x.at.slice(0, 10))}</small>
          </div>
        ))
      ) : !p ? (
        state.projects.filter(active).flatMap((y) =>
          of(y, "progress")
            .slice(0, 1)
            .map((r) => (
              <button
                key={r.id}
                className="listbtn"
                onClick={() => go("progress", y.id)}
              >
                <div>
                  <strong>{y.name}</strong>
                  <small>
                    {v(r.stage)} · {r.percent}%
                  </small>
                </div>
                <small>{day(r.date)}</small>
              </button>
            )),
        )
      ) : (
        <Blank />
      )}
    </div>
  );
}
import {OfficeTools} from "./OfficeTools";
export function Dashboard() {
  const { hi, l, v, open, state, go } = useApp(),
    { user, projects } = state;
  const live = projects.filter(active),
    ps = projects.filter((x) => !x.archived && x.status !== "Cancelled"),
    jobs = allTasks(live).filter(
      (t) => openTask(t.row) && t.row.due === today(),
    );
  const cost = sum(ps, (p) =>
    sum(
      p.totals.costs.filter((c) => c.date.startsWith(today().slice(0, 7))),
      (x) => x.amount,
    ),
  );
  const metrics = [
    {
      label: l("Active projects", "चालू साइटें"),
      number: live.length,
      icon: FolderKanban,
      cls: "orange",
      link: "projects",
    },
    {
      label: l("Payments received", "मिली पेमेंट"),
      number: rs(sum(ps, (p) => p.totals.received)),
      icon: Wallet,
      cls: "green",
      link: "payments",
    },
    {
      label: l("Pending payments", "बाकी पेमेंट"),
      number: rs(sum(ps, (p) => p.totals.pending)),
      icon: Clock3,
      cls: "indigo",
      link: "payments",
    },
    {
      label: l("This month’s expenses", "इस महीने का खर्च"),
      number: rs(cost),
      icon: ReceiptIndianRupee,
      cls: "rose",
      link: "expenses",
    },
  ];
  const [selected, pick] = useState("");
  const site = live.find((x) => x.id === selected) ?? live[0];
  const first = user.name.split(" ")[0];
  return (
    <>
      <section className="hero">
        <Architecture />
        <div className="intro">
          <div className="date">
            <CalendarDays size={16} />
            {new Date(today() + "T12:00:00").toLocaleDateString(
              hi ? "hi-IN" : "en-IN",
              {
                weekday: "long",
                month: "long",
                year: "numeric",
                day: "numeric",
              },
            )}
            {user.demo && (
              <button
                className="demochip"
                onClick={() => open({ type: "account" })}
              >
                {l("Demo", "डेमो")}
              </button>
            )}
          </div>
          <h1>
            {l("Namaste, ", "नमस्ते, ")}
            {user.name === "Manohar Babu"
              ? l("Manohar Babu", "मनोहर बाबू")
              : first}
            {l(" Ji!", " जी!")}
          </h1>
          <div className="actions">
            <Add click={() => open({ type: "wizard" })}>
              {l("New project", "नया प्रोजेक्ट")}
            </Add>
            <button
              className="btn quick"
              onClick={() => open({ type: "quick" })}
            >
              <Zap size={17} />
              {l("Quick add", "जल्दी जोड़ें")}
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
      </section>
      <OfficeTools/>
      {site && (
        <section className="panel dailyTasks">
          <div className="dailyTop">
            <h2>{l("Daily work", "रोज़ का काम")}</h2>
            <label>
              <MapPin size={17} />
              <select
                aria-label={l("Choose site", "साइट चुनें")}
                value={site.id}
                onChange={(e) => pick(e.target.value)}
              >
                {live.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="dailyGrid">
            <button onClick={() => go("site", site.id)}>
              <NotebookPen />
              {l("Write diary", "डायरी लिखें")}
            </button>
            <button onClick={() => open({ type: "attendance", p: site })}>
              <HardHat />
              {l("Mark attendance", "हाज़िरी लगाएँ")}
            </button>
            <button onClick={() => open({ type: "expense", p: site })}>
              <ReceiptIndianRupee />
              {l("Record expense", "खर्च लिखें")}
            </button>
            <button onClick={() => open({ type: "payment", p: site })}>
              <Wallet />
              {l("Money received", "पैसे मिले")}
            </button>
            <button
              className="stockShortcut"
              onClick={() => open({ type: "movement", p: site })}
            >
              <Boxes />
              {l("Material entry", "सामान आया या लगा")}
            </button>
          </div>
          <details>
            <summary>
              <CircleHelp size={16} />
              {l("How do I use this?", "कैसे करें?")}
            </summary>
            <p>
              {l(
                "Check the site name above first. Then choose what you want to record.",
                "पहले ऊपर साइट का नाम देख लें। बदलने के लिए नाम पर दबाएँ।",
              )}
            </p>
            <ul>
              <li>
                {l(
                  "Write diary to note the day's work. You can add a photo.",
                  "डायरी लिखें में आज का काम लिखें। चाहें तो फ़ोटो लगाएँ।",
                )}
              </li>
              <li>
                {l(
                  "Mark attendance for each worker and save.",
                  "हाज़िरी लगाएँ में हर मिस्त्री और लेबर की पूरी या आधी दिहाड़ी चुनें।",
                )}
              </li>
              <li>
                {l(
                  "Record expense for other costs like transport. Do not enter material purchases or wages twice.",
                  "खर्च लिखें में भाड़ा जैसे दूसरे खर्च डालें। मटेरियल और लेबर में दर्ज खर्च दोबारा न लिखें।",
                )}
              </li>
              <li>
                {l(
                  "Money received is for payments from your customer.",
                  "पैसे मिले में ग्राहक से मिली रकम लिखें।",
                )}
              </li>
              <li>
                {l(
                  "Record materials here. Use Purchased to include cost. Tap Speak to fill in a form, check and save.",
                  "सामान आया या लगा में खरीदा चुनने पर खर्च भी जुड़ेगा। बोलकर भरें दबाएँ, जानकारी जाँचें और सेव करें।",
                )}
              </li>
            </ul>
            <p>
              {l(
                "Check the details and tap Save once.",
                "जानकारी जाँचकर एक बार सेव करें दबाएँ।",
              )}
            </p>
          </details>
        </section>
      )}
      <Business />
      <BusinessMoney projects={ps} />
      <div className="metrics">
        {metrics.map((m) => (
          <button
            key={m.link + m.cls}
            className="metric panel"
            onClick={() =>
              m.link === "projects"
                ? go("projects")
                : open({ type: "alert", code: m.cls })
            }
          >
            <span className={"mini " + m.cls}>
              <m.icon size={22} />
            </span>
            <div>
              <span>{m.label}</span>
              <strong>{m.number}</strong>
            </div>
            <ArrowUpRight className="uparrow" size={16} />
          </button>
        ))}
      </div>
      <div className="sectiontitle">
        <h2>
          {l("Active projects", "चल रही साइटें")}{" "}
          <span className="count">{live.length}</span>
        </h2>
        <button className="textlink" onClick={() => go("projects")}>
          {l("View all", "सभी देखें")}
          <ArrowRight size={16} />
        </button>
      </div>
      {live.length ? (
        <div className="sites">
          {live.slice(0, 3).map((p) => (
            <Site key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="panel">
          <Blank
            text={l(
              "Add a client and start your first site.",
              "ग्राहक जोड़कर पहला प्रोजेक्ट शुरू करें।",
            )}
          >
            <Add click={() => open({ type: "wizard" })}>
              {l("New project", "नया प्रोजेक्ट")}
            </Add>
          </Blank>
        </div>
      )}
      <div className="columns lower">
        <section className="panel pad">
          <div className="between">
            <h2>
              <ListChecks />
              {l("Today’s tasks", "आज के काम")}{" "}
              <span className="count">{jobs.length}</span>
            </h2>
            <button
              className="iconbtn"
              aria-label={l("Add task", "काम जोड़ें")}
              onClick={() => open({ type: live.length ? "task" : "wizard" })}
            >
              <Plus size={20} />
            </button>
          </div>
          {jobs.length ? (
            jobs.map((t) => <TaskLine key={t.row.id} {...t} showProject />)
          ) : (
            <Blank text={l("No tasks due today", "आज कोई काम बाकी नहीं है")} />
          )}
        </section>
        <section className="panel pad">
          <div className="between">
            <h2>
              <Clock3 />
              {l("Recent activity", "हाल की गतिविधि")}
            </h2>
          </div>
          {ps.length ? <Activity /> : <Blank />}
        </section>
      </div>
    </>
  );
}
export function Projects({ clients = false }: { clients?: boolean }) {
  const { state, open, go, title, l } = useApp(),
    [filter, set] = useState(0),
    [q, search] = useState("");
  const list = state.projects.filter(
    (x) =>
      (filter === 0
        ? !x.archived
        : filter === 1
          ? active(x)
          : filter === 2
            ? x.status === "Completed" && !x.archived
            : x.archived) &&
      [
        x.name,
        x.address,
        x.location,
        state.clients.find((c) => c.id === x.clientId)?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="pagetitle">
        <h1>{title(clients ? "clients" : "projects")}</h1>
        <Add click={() => open({ type: clients ? "client" : "wizard" })}>
          {clients
            ? l("Add client", "ग्राहक जोड़ें")
            : l("New project", "नया प्रोजेक्ट")}
        </Add>
      </div>
      <div className="between tools">
        {!clients && (
          <div className="chips">
            {[
              l("All", "सभी"),
              l("Active", "चालू"),
              l("Completed", "पूरे हुए"),
              l("Archived", "संग्रह"),
            ].map((s, i) => (
              <button
                key={s}
                className={filter === i ? "selected" : ""}
                onClick={() => set(i)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <input
          type="search"
          value={q}
          onChange={(e) => search(e.target.value)}
          placeholder={l("Search…", "खोजें…")}
        />
      </div>
      {clients ? (
        <div className="sites">
          {state.clients
            .filter((c) =>
              (c.name + c.phone).toLowerCase().includes(q.toLowerCase()),
            )
            .map((c) => (
              <div key={c.id} className="panel pad contact">
                <div className="between">
                  <h3>{c.name}</h3>
                  <button
                    className="iconbtn"
                    aria-label={l("Edit", "बदलें")}
                    onClick={() => open({ type: "client", client: c })}
                  >
                    <Pencil size={17} />
                  </button>
                </div>
                {c.phone && (
                  <a className="textlink" href={"tel:" + c.phone}>
                    <Phone size={15} />
                    {c.phone}
                  </a>
                )}
                <p>{c.address}</p>
                <p>{c.notes}</p>
                {state.projects
                  .filter((x) => x.clientId === c.id)
                  .map((x) => (
                    <button
                      className="listbtn"
                      key={x.id}
                      onClick={() => go("overview", x.id)}
                    >
                      {x.name}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                <button
                  className="textlink"
                  onClick={() => open({ type: "wizard", client: c })}
                >
                  <Plus size={15} />
                  {l("New project", "नया प्रोजेक्ट")}
                </button>
              </div>
            ))}
          {!state.clients.some((c) =>
            (c.name + c.phone).toLowerCase().includes(q.toLowerCase()),
          ) && <Blank />}
        </div>
      ) : list.length ? (
        <div className="sites">
          {list.map((p) => (
            <Site key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <Blank />
      )}
    </>
  );
}
