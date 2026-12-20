import { activeRelease } from "../domain/release";
import { Speak, CrewNeed, Books, Handover } from "./WorkDesk";
import { InventoryTools, Trades } from "./SiteOps";
import { Transfer } from "./SupplyDesk";
import CustomerAccess from "./CustomerAccess";
import { WhatsAppUpdate } from "./Accounts";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  History,
  Images,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import {
  of,
  sum,
  line,
  openTask,
  payroll,
  rupees as rs,
  sign,
  today,
  type Project,
  type Row,
  type Kind,
} from "../domain/model";
import {
  useApp,
  useConfirm,
  Add,
  Select,
  Blank,
  Stats,
  modules,
  pages,
  url,
  type Page,
} from "./ui";
import { TaskLine, Activity, coverUrl } from "./Dashboard";
import dynamic from "next/dynamic";
const SiteBook = dynamic(() => import("./SiteBook"));
const Studio = dynamic(() => import("./Studio"), {
  loading: () => <div className="loader" />,
});
import { Architecture } from "./Artwork";
export function Details() {
  const { p, page, state, go, open, l, v, title } = useApp();
  if (!p)
    return (
      <div className="panel">
        <Blank
          text={l(
            "Create a project to get started.",
            "शुरू करने के लिए प्रोजेक्ट बनाएँ।",
          )}
        >
          <Add click={() => open({ type: "wizard" })}>
            {l("New project", "नया प्रोजेक्ट")}
          </Add>
        </Blank>
      </div>
    );
  if ((page === "plan" || page === "3d" || page === "design") && !p.archived)
    return <Studio key={p.id + ":" + p.approvedId} p={p} />;
  return (
    <div key={p.id + page}>
      <button className="back" onClick={() => go("projects")}>
        <ArrowLeft size={16} />
        {title("projects")}
      </button>
      <div className="pagetitle">
        <div className="projectpicker">
          <select
            aria-label={l("Select project", "प्रोजेक्ट चुनें")}
            value={p.id}
            onChange={(e) => go(page, e.target.value)}
          >
            {state.projects.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <p>
            {p.width} × {p.length} {v(p.unit)} ·{" "}
            {p.floors > 1 ? "G+" + (p.floors - 1) : "G"} · {v(p.status)} ·{" "}
            {p.totals.progress}%
          </p>
        </div>
        <button
          className="iconbtn outline"
          aria-label={l("Project options", "प्रोजेक्ट विकल्प")}
          onClick={() => open({ type: "alert", p })}
        >
          <MoreHorizontal />
        </button>
      </div>
      <div className="tabs">
        {modules.map((k) => (
          <button
            key={k}
            ref={(e) => {
              if (e && page === k && e.parentElement)
                e.parentElement.scrollLeft =
                  e.offsetLeft - e.parentElement.offsetLeft;
            }}
            className={page === k ? "on" : ""}
            onClick={() => go(k, p.id)}
          >
            {title(k)}
          </button>
        ))}
      </div>
      {p.archived ? (
        <Blank text={l("Archived project", "प्रोजेक्ट संग्रह में है")}>
          <button className="btn" onClick={() => open({ type: "alert", p })}>
            {l("Restore", "वापस लें")}
          </button>
        </Blank>
      ) : page === "site" ? (
        <SiteBook key={p.id} p={p} />
      ) : page === "overview" ? (
        <>
          <ApprovalLine p={p} />
          <Overview p={p} />
        </>
      ) : (
        <Module p={p} />
      )}
    </div>
  );
}
function ApprovalLine({ p }: { p: Project }) {
  const { l, go } = useApp();
  const current = activeRelease(p);
  const drawing = p.rows.find((r) => r.id === current?.drawing);
  if (
    !current?.release ||
    !drawing ||
    (drawing.kind !== "plan" && drawing.kind !== "design")
  )
    return (
      <button className="btn" onClick={() => go("plan", p.id)}>
        {l(
          "Engineer approval pending · Review 2D",
          "इंजीनियर की मंज़ूरी बाकी · 2D जाँचें",
        )}
      </button>
    );
  return (
    <section
      className="panel"
      style={{ padding: 14, marginBottom: 12, overflowWrap: "anywhere" }}
    >
      <b>
        {current.release.demo ? l("DEMO · ", "डेमो · ") : ""}
        {l(
          "Engineer approval recorded for",
          "इंजीनियर की मंज़ूरी सिर्फ़ इस नक्शे पर",
        )}{" "}
        · {drawing.name}
        {drawing.kind === "design" ? " · v" + drawing.revision : ""}
      </b>
      <p>
        {current.name} · {current.date} · {current.release.drawingRef}
      </p>
      {p.approvedId && p.approvedId !== drawing.id && (
        <p role="alert">
          {l(
            "The customer selected a different version. Resolve this before work.",
            "ग्राहक ने दूसरा वर्ज़न चुना है। काम से पहले दोनों की पसंद मिलाएँ।",
          )}
        </p>
      )}
      {current.file && (
        <a
          className="btn"
          href={url(current.file.id)}
          target="_blank"
          rel="noreferrer"
        >
          {l("Engineer’s PDF", "इंजीनियर की PDF")}
        </a>
      )}
    </section>
  );
}
function PDF({ p, full = false }: { p: Project; full?: boolean }) {
  const { l } = useApp();
  return (
    <a
      className="btn"
      href={"/api/report/" + p.id + (full ? "?full=1" : "")}
      download
    >
      <Download size={16} />
      {full
        ? l("Project PDF", "प्रोजेक्ट PDF")
        : l("BOQ PDF", "काम और रेट की सूची (PDF)")}
    </a>
  );
}
function Overview({ p }: { p: Project }) {
  const { l, state, go, title, open, v } = useApp(),
    client = state.clients.find((c) => c.id === p.clientId)!,
    t = p.totals;
  const detail = (name: string, value: ReactNode) => (
    <div className="pair">
      <span>{name}</span>
      <b>{value || "—"}</b>
    </div>
  );
  return (
    <>
      <Speak key={p.id} p={p} />
      <WhatsAppUpdate
        key={
          p.id +
          p.clientId +
          client?.phone +
          p.totals.received +
          p.contractValue +
          p.totals.progress
        }
        p={p}
      />
      <CustomerAccess key={p.id} p={p} />{" "}
      <Stats
        data={[
          [l("Contract", "ठेका राशि"), p.contractValue],
          [l("Received", "मिले"), t.received],
          [l("Pending", "बकाया"), t.pending],
          [l("Total spent", "कुल खर्च"), t.spent],
        ]}
      />
      <div className="columns">
        <div>
          <div className="panel">
            <div className="cover bigcover">
              {p.cover ? <img src={coverUrl(p)} alt="" /> : <Architecture />}
              <button
                className="btn"
                onClick={() => open({ type: "photo", p })}
              >
                <Camera size={17} />
                {l("Cover photo", "कवर फोटो")}
              </button>
            </div>
            <div className="pad">
              <div className="between">
                <h2>{l("Site details", "साइट की जानकारी")}</h2>
                <button
                  className="textlink"
                  onClick={() => open({ type: "wizard", p })}
                >
                  <Pencil size={16} />
                  {l("Edit", "बदलें")}
                </button>
              </div>
              {detail(
                l("Client", "ग्राहक"),
                <button
                  className="textlink"
                  onClick={() => open({ type: "client", client })}
                >
                  {client.name} {client.phone}
                </button>,
              )}
              {detail(
                l("Site", "साइट"),
                [p.address, p.location].filter(Boolean).join(", "),
              )}
              {detail(
                l("Timeline", "समय अवधि"),
                (p.start || "—") + " → " + (p.target || "—"),
              )}
              {detail(
                l("Plot", "प्लॉट"),
                [
                  v(p.shape),
                  p.width + " × " + p.length + " " + v(p.unit),
                  p.corner ? l("Corner", "कोना") : "",
                  p.existing ? l("Existing structure", "पहले से निर्माण") : "",
                ]
                  .filter(Boolean)
                  .join(" · "),
              )}
              {detail(
                l("Road", "सड़क"),
                v(p.road) +
                  (p.roadWidth ? " · " + p.roadWidth + " " + v(p.unit) : ""),
              )}
              {detail(
                l("Rooms", "कमरे"),
                p.bedrooms +
                  l(" bedrooms, ", " बेडरूम, ") +
                  p.bathrooms +
                  l(" bathrooms", " बाथरूम"),
              )}
              {detail(l("Needs", "ज़रूरतें"), p.features.map(v).join(", "))}
              {[p.setbacks, p.north, p.constraints, p.notes, p.preferences]
                .filter(Boolean)
                .map((x, i) => (
                  <p className="hint" key={i}>
                    {x}
                  </p>
                ))}
              {detail(
                l("Contract", "ठेका"),
                v(p.contract) + " · " + v(p.quality),
              )}
              {detail(l("Budget", "बजट"), rs(p.budget))}
              {detail(l("Estimate", "अनुमान"), rs(t.estimate))}
              <div className="actions">
                <PDF p={p} full />
                <Add click={() => open({ type: "quick", p })}>
                  {l("Quick add", "जल्दी जोड़ें")}
                </Add>
              </div>
            </div>
          </div>
        </div>
        <div>
          <section className="panel pad">
            <h2>{l("Project register", "प्रोजेक्ट रजिस्टर")}</h2>
            {modules.slice(1).map((k) => {
              const Icon = pages[k][2],
                info = {
                  design: of(p, "design").length,
                  site: of(p, "log").length,
                  "3d": l("View", "देखें"),
                  plan: of(p, "plan").length
                    ? "v" + of(p, "plan").length
                    : l("Create", "बनाएँ"),
                  estimate: rs(t.estimate),
                  materials: of(p, "material").length,
                  labour: of(p, "worker").length,
                  tasks: of(p, "task").filter(openTask).length,
                  progress: t.progress + "%",
                  expenses: rs(t.spent),
                  payments: rs(t.received),
                  documents: p.rows.filter((x) => x.file).length,
                };
              return (
                <button key={k} className="listbtn" onClick={() => go(k, p.id)}>
                  <Icon size={18} />
                  <div>{title(k)}</div>
                  <b>{info[k as keyof typeof info]}</b>
                  <ChevronRight size={15} />
                </button>
              );
            })}
          </section>
          <section className="panel pad mt">
            <h2>
              <History />
              {l("Recent changes", "हाल के बदलाव")}
            </h2>
            <Activity p={p} />
          </section>
        </div>
      </div>
    </>
  );
}
function Module({ p }: { p: Project }) {
  const { page, go, title, open, l, v, save, day } = useApp(),
    [q, search] = useState(""),
    [tab, set] = useState(0),
    confirm = useConfirm(),
    t = p.totals;
  const add = (kind: Kind, label: string, sec = false) => (
    <Add secondary={sec} click={() => open({ type: kind, p })}>
      {label}
    </Add>
  );
  const edit = (row: Row) => open({ type: row.kind, p, row });
  const head = (buttons: ReactNode, label?: string) => (
    <div className="modulehead">
      <h2>{label || title(page)}</h2>
      <div className="actions">{buttons}</div>
    </div>
  );
  const select = (labels: string[]) => (
    <div className="chips">
      {labels.map((x, i) => (
        <button
          key={x}
          className={tab === i ? "selected" : ""}
          onClick={() => set(i)}
        >
          {x}
        </button>
      ))}
    </div>
  );
  const worker = (id: string) => of(p, "worker").find((w) => w.id === id)!.name;
  const material = (id: string) => of(p, "material").find((m) => m.id === id)!;
  const fileLink = (r: Row) =>
    r.file && (
      <a
        className="textlink"
        href={url(r.file.id)}
        target="_blank"
        rel="noreferrer"
      >
        <Paperclip size={15} />
        {r.file.name} · v{r.file.version}
      </a>
    );
  const expense = (r: Row) =>
    r.kind === "wage"
      ? worker(r.workerId) + " · " + v(r.type)
      : r.kind === "movement"
        ? material(r.materialId).name + " · " + r.supplier
        : r.kind === "expense"
          ? [v(r.category), r.person].filter(Boolean).join(" · ")
          : "";
  const records = (list: Row[]) =>
    list.length ? (
      <div>
        {list
          .sort(
            (a, b) =>
              b.date.localeCompare(a.date) ||
              b.created.localeCompare(a.created),
          )
          .map((r) => (
            <div className="record" key={r.id}>
              {r.file?.mime.startsWith("image") && (
                <a target="_blank" rel="noreferrer" href={url(r.file.id)}>
                  <img
                    className="thumb"
                    src={url(r.file.id)}
                    alt={r.file.name}
                  />
                </a>
              )}
              <div className="flex1">
                <strong>
                  {r.kind === "progress"
                    ? v(r.stage)
                    : r.kind === "task"
                      ? r.name
                      : r.kind === "movement"
                        ? r.transfer
                          ? material(r.materialId).name +
                            " · " +
                            (sign(r) > 0
                              ? l("From ", "से आया · ")
                              : l("Sent to ", "भेजा · ")) +
                            r.transfer.siteName
                          : v(r.type) + " · " + material(r.materialId).name
                        : r.kind === "attendance"
                          ? worker(r.workerId)
                          : r.kind === "payment"
                            ? [
                                r.milestone || l("Received", "पेमेंट मिली"),
                                v(r.method),
                                r.reference,
                              ]
                                .filter(Boolean)
                                .join(" · ")
                            : r.kind === "document"
                              ? r.name +
                                " · " +
                                (r.category === "Receipt"
                                  ? l("Receipt", "रसीद")
                                  : v(r.category))
                              : r.kind === "invoice"
                                ? r.name
                                : expense(r)}
                </strong>
                <small>
                  {day(r.date, true)}
                  {r.kind === "invoice"
                    ? " · " + l("Due ", "देय ") + day(r.due, true)
                    : r.kind === "movement"
                      ? " · " +
                        [
                          r.supplier,
                          r.rate
                            ? rs(r.rate) + "/" + v(material(r.materialId).unit)
                            : "",
                          r.clientOwned ? l("Client", "ग्राहक") : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : ""}
                </small>
                {r.notes && <p>{r.notes}</p>}
                {fileLink(r)}
              </div>
              <b>
                {"amount" in r
                  ? rs(r.amount)
                  : r.kind === "progress"
                    ? r.percent + "%"
                    : r.kind === "attendance"
                      ? v(r.status)
                      : r.kind === "movement"
                        ? (sign(r) > 0 ? "+" : "−") +
                          r.quantity +
                          " " +
                          v(material(r.materialId).unit)
                        : ""}
              </b>
              {r.kind === "movement" &&
              (r.type === "To warehouse" ||
                r.type === "From warehouse" ||
                r.type === "Wastage" ||
                r.transfer ||
                r.orderRef ||
                of(p, "order").some((o) => o.movementId === r.id) ||
                of(p, "supplierPay").some((s) => s.purchaseId === r.id)) ? (
                <small>{l("Linked", "हिसाब से जुड़ा")}</small>
              ) : (
                <button
                  className="iconbtn"
                  aria-label={l("Edit", "बदलें")}
                  onClick={() => edit(r)}
                >
                  <Pencil size={16} />
                </button>
              )}
            </div>
          ))}
      </div>
    ) : (
      <Blank />
    );
  if (page === "estimate") {
    const lines = of(p, "boq");
    return (
      <>
        <Stats
          data={[
            [l("Subtotal", "उप-योग"), t.sub],
            [l("Discount", "छूट"), t.discount],
            [l("Tax", "टैक्स") + " (" + t.tax + "%)", t.taxes],
            [l("Total estimate", "कुल अनुमान"), t.estimate],
          ]}
        />
        <section className="panel pad">
          {head(
            <>
              <button className="btn" onClick={() => go("design", p.id)}>
                {l("From plan", "नक्शे से")}
              </button>
              <PDF p={p} />
              <button
                className="btn"
                onClick={() =>
                  open({ type: "terms", p, row: of(p, "terms")[0] })
                }
              >
                {l("Tax & discount", "टैक्स व छूट")}
              </button>
              {add("boq", l("Add item", "आइटम जोड़ें"))}
            </>,
          )}
          {!lines.length ? (
            <Blank
              text={l(
                "Add quantities and rates to build the estimate.",
                "खर्च का अंदाज़ा लगाने के लिए माप और रेट जोड़ें।",
              )}
            />
          ) : (
            [...new Set(lines.map((x) => x.category))].map((cat) => {
              const rows = lines.filter((x) => x.category === cat);
              return (
                <div key={cat}>
                  <div className="category between">
                    <b>{v(cat)}</b>
                    <b>{rs(sum(rows, line))}</b>
                  </div>
                  {rows.map((x) => (
                    <div className="record boq" key={x.id}>
                      <div className="flex1">
                        <strong>
                          {x.name} {x.approved && <Check size={15} />}
                        </strong>
                        <small>
                          {x.quantity} {v(x.unit)} × {rs(x.rate)} ·{" "}
                          {v(x.source)} · {day(x.date)}
                        </small>
                        <small>{x.notes}</small>
                      </div>
                      <b>{rs(line(x))}</b>
                      <div className="actions">
                        <button
                          className="iconbtn"
                          title={l("Duplicate", "कॉपी")}
                          onClick={() =>
                            open({
                              type: "boq",
                              p,
                              row: { ...x, approved: false },
                              copy: true,
                            })
                          }
                        >
                          <Copy size={16} />
                        </button>
                        <button
                          className="iconbtn"
                          title={l("Edit", "बदलें")}
                          onClick={() => edit(x)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="iconbtn"
                          title={l("Remove", "हटाएँ")}
                          onClick={() => {
                            if (
                              confirm(
                                l("Remove item? ", "आइटम हटाएँ? ") + x.name,
                              )
                            )
                              save({
                                action: "delete",
                                projectId: p.id,
                                id: x.id,
                                kind: "boq",
                              });
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
          <div className="between total">
            <h3>{l("Grand total", "कुल रकम")}</h3>
            <h2>{rs(t.estimate)}</h2>
          </div>
        </section>
      </>
    );
  }
  if (page === "materials")
    return (
      <>
        <section className="panel pad">
          {head(
            <>
              {add("material", l("New material", "मटेरियल जोड़ें"), true)}
              {add("movement", l("Stock entry", "स्टॉक एंट्री"))}
            </>,
          )}
          <InventoryTools key={p.id} p={p} />
          <Transfer p={p} key={p.id} />
          {!t.stock.length ? (
            <Blank
              text={l(
                "Add materials, then log your purchases or usage.",
                "पहले मटेरियल जोड़ें, फिर खरीद या इस्तेमाल दर्ज करें।",
              )}
            />
          ) : (
            <div className="inventory">
              {of(p, "material").map((x) => {
                const stock = t.stock.find((s) => s.id === x.id)!;
                return (
                  <div key={x.id} className="item">
                    <div className="between">
                      <h3>{x.name}</h3>
                      <button className="iconbtn" onClick={() => edit(x)}>
                        <Pencil size={16} />
                      </button>
                    </div>
                    <strong className={stock.low ? "danger" : ""}>
                      {stock.left} {v(x.unit)}
                    </strong>
                    <small>
                      {stock.low ? l("Low stock", "स्टॉक कम") : ""} ·{" "}
                      {l("Alert at ", "सीमा ")}
                      {x.threshold}
                    </small>
                    <button
                      className="textlink"
                      onClick={() => open({ type: "movement", p, refId: x.id })}
                    >
                      <Plus size={15} />
                      {l("Stock entry", "स्टॉक एंट्री")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section className="panel pad mt">
          <h2>{l("Stock history", "स्टॉक का हिसाब")}</h2>
          {records(of(p, "movement"))}
        </section>
      </>
    );
  if (page === "labour") {
    const workers = of(p, "worker"),
      days = of(p, "attendance");
    return (
      <>
        <Stats
          data={[
            [l("Workers", "कुल लेबर"), String(workers.length)],
            [
              l("Present today", "आज हाज़िर"),
              String(
                days.filter((x) => x.date === today() && x.status !== "Absent")
                  .length,
              ),
            ],
            [
              l("Earned", "बनी मज़दूरी"),
              sum(workers, (w) => payroll(p, w).earned),
            ],
            [l("Paid", "दिया"), sum(workers, (w) => payroll(p, w).paid)],
          ]}
        />
        <Trades key={p.id} p={p} />
        <CrewNeed key={p.id} p={p} />
        <section className="panel pad">
          {head(
            <>
              {add("worker", l("Add worker", "लेबर जोड़ें"), true)}
              {add("wage", l("Pay", "पैसे दें"), true)}
              {add("attendance", l("Attendance", "हाज़िरी"))}
            </>,
          )}
          {select([
            l("Team", "टीम"),
            l("Attendance", "हाज़िरी"),
            l("Wages & advances", "मज़दूरी और एडवांस"),
          ])}
          {tab === 0 ? (
            workers.length ? (
              workers.map((w) => {
                const pay = payroll(p, w);
                return (
                  <div className="record" key={w.id}>
                    <div className="flex1">
                      <strong>
                        {w.name} · {w.work || v(w.role)} {w.group}
                      </strong>
                      <small>
                        {v(w.model)} · {rs(w.rate)} · {w.work ? "" : pay.days}{" "}
                        {w.work ? "" : l("days", "दिन")} · {w.phone}
                      </small>
                      <small>
                        {l("Paid ", "दिया ") + rs(pay.paid)} ·{" "}
                        {pay.balance >= 0
                          ? l("Due ", "बाकी ")
                          : l("Advance ", "एडवांस ")}
                        {rs(Math.abs(pay.balance))}
                      </small>
                    </div>
                    <button
                      className="textlink"
                      onClick={() => open({ type: "wage", p, refId: w.id })}
                    >
                      {l("Pay", "पैसे दें")}
                    </button>
                    <button className="iconbtn" onClick={() => edit(w)}>
                      <Pencil size={16} />
                    </button>
                  </div>
                );
              })
            ) : (
              <Blank />
            )
          ) : (
            records(tab === 1 ? days : of(p, "wage"))
          )}
        </section>
      </>
    );
  }
  if (page === "tasks") {
    const tasks = of(p, "task")
      .filter(
        (t) =>
          tab === 0 ||
          (tab === 1 && openTask(t)) ||
          (tab === 2 && !openTask(t)),
      )
      .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
    return (
      <section className="panel pad">
        {head(add("task", l("Add task", "काम जोड़ें")))}
        {select([l("All", "सभी"), l("Open", "बाकी"), l("Closed", "पूरे हुए")])}
        {tasks.length ? (
          tasks.map((r) => <TaskLine key={r.id} p={p} row={r} />)
        ) : (
          <Blank />
        )}
      </section>
    );
  }
  if (page === "progress")
    return (
      <section className="panel pad">
        {head(add("progress", l("Update progress", "प्रोग्रेस अपडेट करें")))}
        <div className="between">
          <h3>{v(t.stage)}</h3>
          <b>{t.progress}%</b>
        </div>
        <div className="bar mt">
          <div style={{ width: t.progress + "%" }} />
        </div>
        <p className="hint">
          {l(
            "The latest site update sets overall progress. Until then, tasks have equal weight.",
            "आखिरी अपडेट में लिखा प्रतिशत ही साइट की प्रोग्रेस दिखाता है। पहला अपडेट आने तक हर काम को बराबर गिना जाता है।",
          )}
        </p>
        <Handover key={p.id} p={p} />
        {records(of(p, "progress"))}
      </section>
    );
  if (page === "payments")
    return (
      <>
        <Stats
          data={[
            [l("Contract", "ठेका"), p.contractValue],
            [l("Billed", "बिल बना"), t.invoiced],
            [l("Received", "पेमेंट मिली"), t.received],
            [l("Pending on contract", "ठेके का बकाया"), t.pending],
          ]}
        />
        <section className="panel pad">
          {head(
            <>
              {add("invoice", l("New bill", "नया बिल"), true)}
              {add("payment", l("Record receipt", "पेमेंट जोड़ें"))}
            </>,
          )}
          {!p.contractValue && (
            <button
              className="textlink"
              onClick={() => open({ type: "wizard", p, step: 4 })}
            >
              {l("Set contract value", "ठेका राशि दर्ज करें")}
              <ArrowRight size={14} />
            </button>
          )}
          {p.contractValue > 0 && t.received > p.contractValue && (
            <p className="hint">
              {l("Above contract", "ठेके से ज़्यादा मिले")}{" "}
              {rs(t.received - p.contractValue)}
            </p>
          )}
          <Books key={p.id} p={p} />
          {select([l("Receipts", "मिली रकम"), l("Bills", "बिल")])}
          {records(tab ? of(p, "invoice") : of(p, "payment"))}
        </section>
      </>
    );
  if (page === "expenses") {
    const costs = t.costs.filter(
      (x) => !tab || x.date.startsWith(today().slice(0, 7)),
    );
    return (
      <>
        <Stats
          data={[
            [l("Total expenses", "कुल खर्च"), t.spent],
            [
              l("This month", "इस महीने"),
              sum(
                t.costs.filter((x) => x.date.startsWith(today().slice(0, 7))),
                (x) => x.amount,
              ),
            ],
            [l("Budget", "बजट"), p.budget],
            [
              l("Budget left", "बचा बजट"),
              p.budget ? Math.round((p.budget - t.spent) * 100) / 100 : "—",
            ],
          ]}
        />
        <section className="panel pad">
          {head(add("expense", l("Add expense", "खर्च जोड़ें")))}
          {select([l("All", "सभी"), l("This month", "इस महीने")])}
          <div className="chips">
            {[...new Set(costs.map((x) => x.category))].map((c) => (
              <small key={c}>
                {v(c)} ·{" "}
                {rs(
                  sum(
                    costs.filter((x) => x.category === c),
                    (x) => x.amount,
                  ),
                )}
              </small>
            ))}
          </div>
          {records(p.rows.filter((x) => costs.some((c) => c.id === x.id)))}
        </section>
      </>
    );
  }
  return (
    <section className="panel pad">
      {head(add("document", l("Upload", "अपलोड करें")))}
      <input
        type="search"
        placeholder={l("Search files or categories", "फ़ाइल का नाम या टाइप खोजें")}
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {records(
        p.rows.filter(
          (r) =>
            r.file &&
            [
              r.file.name,
              r.kind === "document"
                ? r.name +
                  " " +
                  (r.category === "Receipt"
                    ? l("Receipt", "रसीद")
                    : v(r.category))
                : v(r.kind),
              r.notes,
            ]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
        ),
      )}
    </section>
  );
}
