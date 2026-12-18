import { Vision } from "./Vision";
import { Bill } from "./Bill";
import { VoiceEntry } from "./VoiceEntry";
import { markSpeech, stockSpeech, moneySpeech } from "../domain/voice";
import { fieldSite, makeMoney, type Mark } from "../domain/diary";
import { useFieldSave } from "./Diary";
import { unit as displayUnit } from "./FieldPads";
import { toFile } from "../domain/photo";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Upload } from "lucide-react";
import {
  attendance,
  categories,
  contracts,
  compass,
  docTypes,
  features,
  moves,
  of,
  stages,
  statuses,
  taskStates,
  today,
  wageModels,
  rupees as rs,
  type Kind,
  type Project,
  type Row,
} from "../domain/model";
import { useApp, Modal, Submit, Select, useConfirm } from "./ui";

type Val = string | number | boolean | string[];
type Data = Record<string, Val>;
type Options = readonly (string | [string, string])[];
function useForm(initial: object) {
  const [d, update] = useState(initial as Data);
  const { l, v } = useApp();
  const set = (k: string, value: Val) =>
    update((prev) => ({ ...prev, [k]: value }));
  function field(
    k: string,
    en: string,
    hi: string,
    type = "text",
    required = false,
    opts: {
      min?: number;
      max?: number;
      step?: number;
      hint?: string;
      list?: readonly string[];
    } = {},
  ) {
    const label = l(en, hi) + (required ? " *" : "");
    if (type === "bool")
      return (
        <label className="toggle">
          <input
            type="checkbox"
            checked={!!d[k]}
            onChange={(e) => set(k, e.target.checked)}
          />
          {label}
        </label>
      );
    if (type === "note")
      return (
        <label className="field full">
          {label}
          <textarea
            value={String(d[k] || "")}
            maxLength={2000}
            onChange={(e) => set(k, e.target.value)}
            rows={2}
          />
        </label>
      );
    const number = type === "number";
    return (
      <label className="field">
        {label}
        <input
          type={type}
          placeholder={opts.hint}
          required={required}
          min={number ? (opts.min ?? 0) : undefined}
          step={number ? (opts.step ?? 0.01) : undefined}
          max={opts.max}
          maxLength={type === "tel" ? 20 : 180}
          value={
            number && d[k] === 0 && !required && k !== "paidNow"
              ? ""
              : String(d[k] ?? "")
          }
          list={opts.list ? k + "-list" : undefined}
          onChange={(e) =>
            set(
              k,
              number && e.target.value !== ""
                ? Number(e.target.value)
                : e.target.value,
            )
          }
        />
        {opts.list && (
          <datalist id={k + "-list"}>
            {opts.list.map((x) => (
              <option key={x} value={x}>
                {v(x)}
              </option>
            ))}
          </datalist>
        )}
      </label>
    );
  }
  function select(
    k: string,
    en: string,
    hi: string,
    items: Options,
    req = true,
  ) {
    return (
      <Select
        label={l(en, hi) + (req ? " *" : "")}
        options={items}
        value={String(d[k] ?? "")}
        required={req}
        onChange={(value) => set(k, value)}
      />
    );
  }
  function values() {
    return Object.fromEntries(
      Object.entries(d).filter(
        ([k, x]) =>
          x !== "" ||
          ![
            "budget",
            "contractValue",
            "threshold",
            "percent",
            "rate",
            "roadWidth",
            "units",
            "discount",
            "tax",
          ].includes(k),
      ),
    );
  }
  return { d, update, set, field, select, values };
}
function ClientFields({ form }: { form: ReturnType<typeof useForm> }) {
  const f = form.field;
  return (
    <>
      {f("name", "Client name", "ग्राहक का नाम", "text", true)}
      {f("phone", "Phone", "फ़ोन", "tel")}
      {f("address", "Address", "पता")}
      {f("notes", "Notes", "नोट्स", "note")}
    </>
  );
}
export function ClientForm() {
  const { modal, l, save, state } = useApp(),
    profile = modal?.type === "profile",
    form = useForm(
      profile
        ? { name: state.user.name, org: state.user.org }
        : modal?.client || {},
    );
  return (
    <Modal
      title={
        profile
          ? l("Edit profile", "प्रोफ़ाइल बदलें")
          : modal?.client
            ? l("Edit client", "ग्राहक बदलें")
            : l("Add client", "ग्राहक जोड़ें")
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({
            action: profile ? "profile" : "client",
            id: modal?.client?.id,
            data: form.values(),
          });
        }}
      >
        <div className="fields">
          {profile ? (
            <>
              {form.field("name", "Full name", "आपका नाम", "text", true)}
              {form.field("org", "Business name", "फर्म का नाम", "text", true)}
            </>
          ) : (
            <ClientFields form={form} />
          )}
        </div>
        <Submit />
      </form>
    </Modal>
  );
}
export function Wizard() {
  const { state, l, modal, save, busy, v } = useApp(),
    editing = modal!.p;
  const key =
    "buildai.draft." +
    state.user.id +
    "." +
    (editing?.id || modal?.client?.id || "new");
  const [draft] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [step, setStep] = useState<number>(modal?.step ?? draft?.step ?? 0);
  const [clientId, choose] = useState<string>(
    draft?.clientId ?? editing?.clientId ?? modal?.client?.id ?? "",
  );
  const c = useForm(draft?.client || {});
  const form = useForm(
    draft?.project ||
      (editing
        ? Object.fromEntries(
            Object.entries(editing).filter(
              ([k]) => !["rows", "totals"].includes(k),
            ),
          )
        : {
            status: "Planning",
            shape: "Rectangle",
            road: "Unspecified",
            unit: "ft",
            floors: 1,
            bedrooms: 2,
            bathrooms: 2,
            quality: "Standard",
            features: ["Kitchen", "Living room"],
            contract: "Material & labour",
            start: today(),
          }),
  );
  const { d, field: f, select: s } = form;
  const customer =
    state.clients.find((x) => x.id === clientId)?.name ||
    String(c.d.name || "");
  const pref = d.features as string[];
  const steps = [
    l("Client", "ग्राहक"),
    l("Site", "साइट"),
    l("Plot", "प्लॉट"),
    l("Requirements", "ज़रूरतें"),
    l("Budget", "बजट"),
    l("Review", "सारांश"),
  ];
  useEffect(() => {
    sessionStorage.setItem(
      key,
      JSON.stringify({ step, clientId, client: c.d, project: d }),
    );
  }, [step, clientId, c.d, d, key]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step < 5) {
      if (!step && !d.name)
        form.set("name", customer + l(" Residence", " निवास"));
      setStep(step + 1);
      return;
    }
    const saved = await save(
      {
        action: "project",
        projectId: editing?.id,
        data: { ...form.values(), clientId },
        client: clientId ? undefined : (c.values() as { name: string }),
      },
      "overview",
    );
    if (saved) sessionStorage.removeItem(key);
  }
  return (
    <Modal
      wide
      title={
        editing
          ? l("Edit project", "प्रोजेक्ट बदलें")
          : l("New project", "नया प्रोजेक्ट")
      }
    >
      <div className="steps">
        {steps.map((x, i) => (
          <button
            key={x}
            disabled={step < i}
            onClick={() => setStep(i)}
            className={step >= i ? "current" : ""}
          >
            {i + 1}. {x}
          </button>
        ))}
      </div>
      <form onSubmit={submit} key={step}>
        {step === 0 && (
          <div className="fields">
            <div className="full">
              <Select
                label={l("Choose client", "ग्राहक चुनें")}
                value={clientId}
                options={[
                  ["", l("+ New client", "+ नया ग्राहक")],
                  ...state.clients.map(
                    (x) => [x.id, x.name + "   " + x.phone] as [string, string],
                  ),
                ]}
                onChange={choose}
              />
            </div>
            {!clientId && <ClientFields form={c} />}
          </div>
        )}
        {step === 1 && (
          <div className="fields">
            {f("name", "Project name", "प्रोजेक्ट का नाम", "text", true)}
            {s("status", "Project status", "स्थिति", statuses)}
            {f("address", "Site address", "साइट का पता")}
            {f("location", "Locality, city", "इलाका, शहर")}
            {f("notes", "Site notes", "साइट के नोट्स", "note")}
          </div>
        )}
        {step === 2 && (
          <div className="fields">
            {f("width", "Width", "चौड़ाई", "number", true, { min: 0.01 })}
            {f("length", "Length", "लंबाई", "number", true, { min: 0.01 })}
            {s("unit", "Unit", "माप", ["ft", "m", "yd"])}
            {s("shape", "Shape", "आकार", [
              "Rectangle",
              "Square",
              "Irregular",
              "Other",
            ])}
            {s("road", "Road side", "सड़क की दिशा", compass)}
            {f(
              "roadWidth",
              "Road width (" + d.unit + ")",
              "सड़क की चौड़ाई (" + v(String(d.unit)) + ")",
              "number",
            )}
            {f("north", "North direction", "उत्तर दिशा")}
            {f("setbacks", "Setbacks", "खाली छोड़ी जगह")}
            {f("corner", "Corner plot", "कोने का प्लॉट", "bool")}
            {f("existing", "Existing structure", "पहले से निर्माण", "bool")}
            {f("constraints", "Other constraints", "अन्य सीमाएँ", "note")}
          </div>
        )}
        {step === 3 && (
          <>
            <div className="fields thirds">
              {f("floors", "Total floors", "कुल मंज़िल", "number", true, {
                min: 1,
                max: 100,
                step: 1,
              })}
              {f("bedrooms", "Bedrooms", "बेडरूम", "number", true, { step: 1 })}
              {f("bathrooms", "Bathrooms", "बाथरूम", "number", true, {
                step: 1,
              })}
            </div>
            <div className="chips features">
              {features.map((x) => (
                <button
                  key={x}
                  type="button"
                  className={pref.includes(x) ? "selected" : ""}
                  onClick={() =>
                    form.set(
                      "features",
                      pref.includes(x)
                        ? pref.filter((y) => y !== x)
                        : [...pref, x],
                    )
                  }
                >
                  {pref.includes(x) && <Check size={14} />}
                  {v(x)}
                </button>
              ))}
            </div>
            {f("preferences", "Other requirements", "अन्य ज़रूरतें", "note")}
          </>
        )}
        {step === 4 && (
          <div className="fields">
            {f("budget", "Estimated budget (₹)", "बजट (₹)", "number")}
            {f(
              "contractValue",
              "Agreed contract (₹)",
              "ठेके की तय रकम (₹)",
              "number",
            )}
            {s("contract", "Contract type", "ठेके का प्रकार", contracts)}
            {s("quality", "Quality", "गुणवत्ता", [
              "Basic",
              "Standard",
              "Premium",
              "Custom",
            ])}
            {f("start", "Start date", "शुरू होने की तारीख", "date")}
            {f("target", "Target completion", "पूरा करने की तारीख", "date")}
            <p className="hint full">
              {l(
                "Pending payment is calculated from the agreed contract. Leave it blank until agreed.",
                "बकाया ठेके की तय रकम से निकलेगा। ठेका तय न हो तो इसे खाली रखें।",
              )}
            </p>
          </div>
        )}
        {step === 5 && (
          <div className="summary">
            <h3>{String(d.name)}</h3>
            <p>
              {customer} ·{" "}
              {String(d.location || d.address || v(String(d.status)))}
            </p>
            <p>
              {String(d.width)} × {String(d.length)} {v(String(d.unit))} ·{" "}
              {d.floors} {l("floors", "मंज़िल")} · {d.bedrooms} BHK ·{" "}
              {d.bathrooms} {l("bathrooms", "बाथरूम")}
            </p>
            <p>{pref.map(v).join(" · ")}</p>
            <p>
              {v(String(d.contract))} · {l("Budget", "बजट")}{" "}
              {rs(Number(d.budget) || 0)} · {l("Contract", "ठेका")}{" "}
              {rs(Number(d.contractValue) || 0)}
            </p>
          </div>
        )}
        <div className="submit">
          {step > 0 ? (
            <button
              type="button"
              className="btn"
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft size={15} />
              {l("Back", "पीछे")}
            </button>
          ) : (
            <small>{l("Draft saved on this tab", "ड्राफ़्ट इस टैब में सेव है")}</small>
          )}
          <button className="btn primary" disabled={busy}>
            {step === 5
              ? editing
                ? l("Save changes", "बदलाव सेव करें")
                : l("Create project", "प्रोजेक्ट बनाएँ")
              : l("Continue", "आगे बढ़ें")}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
const itemLabels: Record<Kind, [string, string]> = {
  handover: ["Handover", "चाबी और कागज़"],
  technical: ["Engineering review", "इंजीनियर की जाँच"],
  design: ["Design", "डिज़ाइन"],
  supplierPay: ["Supplier payment", "सप्लायर को दिया"],
  forecast: ["Remaining costs", "बाकी खर्च"],
  order: ["Purchase order", "खरीद ऑर्डर"],
  log: ["Site book", "साइट डायरी"],
  decision: ["Review", "समीक्षा"],
  plan: ["2D floor plan", "2D नक्शा"],
  boq: ["BOQ item", "काम और उसका खर्च"],
  terms: ["Tax & discount", "टैक्स और छूट"],
  material: ["Material", "मटेरियल"],
  movement: ["Stock entry", "स्टॉक की एंट्री"],
  worker: ["Worker", "लेबर"],
  attendance: ["Attendance", "हाज़िरी"],
  wage: ["Wages & advances", "मज़दूरी और एडवांस"],
  task: ["Task", "काम"],
  progress: ["Progress update", "साइट प्रोग्रेस"],
  document: ["Upload document", "फ़ाइल या फ़ोटो जोड़ें"],
  invoice: ["Client bill", "ग्राहक का बिल"],
  expense: ["Expense", "खर्च"],
  payment: ["Payment received", "पेमेंट मिली"],
};
export function Entry() {
  const { modal: m, state, l, hi, p, open } = useApp();
  const kind = m!.type as Kind | "photo",
    row = m!.row;
  const projects = state.projects.filter((x) => !x.archived);
  const [pid, choose] = useState(m?.p?.id || p?.id || projects[0]?.id);
  const site = projects.find((x) => x.id === pid);
  const title =
    kind === "photo"
      ? l("Cover photo", "कवर फोटो")
      : itemLabels[kind][hi ? 1 : 0];
  return (
    <Modal title={title} wide={kind === "attendance"}>
      {site ? (
        <>
          <div className="contextbar">
            {row || m?.p ? (
              <b>{site.name}</b>
            ) : (
              <Select
                label={l("Project", "प्रोजेक्ट")}
                value={site.id}
                options={projects.map((x) => [x.id, x.name])}
                onChange={choose}
              />
            )}
          </div>
          {kind === "attendance" ? (
            <Attendance key={pid} p={site} />
          ) : (
            <EntryForm key={pid + kind} kind={kind} p={site} row={row} />
          )}
        </>
      ) : (
        <AddProject />
      )}
    </Modal>
  );
}
export function AddProject() {
  const { l, open } = useApp();
  return (
    <button className="btn primary" onClick={() => open({ type: "wizard" })}>
      {l("Create a project first", "पहले प्रोजेक्ट बनाएँ")}
    </button>
  );
}
function Attendance({ p }: { p: Project }) {
  const { l, save, v, open, hi } = useApp(),
    confirm = useConfirm(),
    workers = of(p, "worker").filter((x) => !x.work);
  const [date, set] = useState(today()),
    [data, change] = useState<
      Record<string, { status: string; units: number }>
    >({});
  const offline = useFieldSave(hi);
  const [problem, fail] = useState(""),
    [working, wait] = useState(false);
  const existing = of(p, "attendance").filter((a) => a.date === date);
  const current = (id: string) =>
    data[id] ||
    existing.find((a) => a.workerId === id) || { status: "", units: 0 };
  if (!workers.length)
    return (
      <button
        className="btn primary"
        onClick={() => open({ type: "worker", p })}
      >
        {l("Add worker first", "पहले लेबर जोड़ें")}
      </button>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (working) return;
        if (!navigator.onLine) {
          const site = fieldSite(p);
          const records = Object.entries(data).map(([id, r]) => ({
            worker: site.workers!.find((w) => w.id === id)!,
            status: r.status as Mark["status"],
            units: r.units,
          }));
          if (!records.length) return;
          if (existing.some((r) => data[r.workerId]))
            return fail(
              l(
                "Use online Labour to correct existing attendance.",
                "हाज़िरी बदलने के लिए पहले इंटरनेट चालू करें।",
              ),
            );
          if (
            !confirm(
              p.name +
                " · " +
                date +
                "\n" +
                records
                  .map((r) => r.worker.name + " · " + v(r.status))
                  .join("\n") +
                "\n" +
                l("Save on phone?", "फ़ोन पर सेव करें?"),
            )
          )
            return;
          wait(true);
          try {
            await offline.store(site, { kind: "roll", date, records });
            open(null);
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
          return;
        }
        if (!Object.keys(data).length || (existing.length && !confirm()))
          return;
        save({
          action: "attendance",
          projectId: p.id,
          data: {
            records: Object.entries(data).map(([workerId, r]) => ({
              ...r,
              date,
              workerId,
            })),
          },
        });
      }}
    >
      <VoiceEntry
        hi={hi}
        example={workers[0].name + l(" half day", " आधी दिहाड़ी")}
        apply={(text) => {
          const result = markSpeech(text, workers);
          if (!result) return false;
          change((prev) => ({
            ...prev,
            [result.worker.id]: {
              status: result.status,
              units: current(result.worker.id).units,
            },
          }));
          return true;
        }}
      />
      <div className="between">
        <input
          type="date"
          required
          max={today()}
          value={date}
          onChange={(e) => {
            set(e.target.value);
            change({});
          }}
        />
        <button
          type="button"
          className="textlink"
          onClick={() =>
            change(
              Object.fromEntries(
                workers.map((w) => [
                  w.id,
                  { ...current(w.id), status: "Present" },
                ]),
              ),
            )
          }
        >
          {l("All present", "सभी हाज़िर")}
        </button>
      </div>
      {workers.map((w) => (
        <div key={w.id} className="between mark">
          <b>{w.name}</b>
          <div className="chips">
            {attendance.map((a) => (
              <button
                type="button"
                className={current(w.id).status === a ? "selected" : ""}
                key={a}
                onClick={() =>
                  change({ ...data, [w.id]: { ...current(w.id), status: a } })
                }
              >
                {v(a)}
              </button>
            ))}
            {w.model === "Piece rate" &&
              current(w.id).status &&
              current(w.id).status !== "Absent" && (
                <label>
                  {l("Units", "कितना")}
                  <input
                    type="number"
                    step=".001"
                    min="0"
                    value={current(w.id).units}
                    onChange={(e) =>
                      change({
                        ...data,
                        [w.id]: {
                          ...current(w.id),
                          units: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              )}
          </div>
        </div>
      ))}
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      {Object.keys(data).length ? (
        <Submit
          label={
            !offline.online ? l("Save on phone", "फ़ोन पर सेव करें") : undefined
          }
        />
      ) : (
        <p className="hint">
          {l("Select attendance to save.", "सेव करने के लिए हाज़िरी चुनें।")}
        </p>
      )}
    </form>
  );
}
function EntryForm({
  p,
  kind: k,
  row,
}: {
  p: Project;
  kind: Exclude<Kind, "attendance"> | "photo";
  row?: Row;
}) {
  const { modal, l, v, open, save, hi } = useApp(),
    confirm = useConfirm();
  const offline = useFieldSave(hi);
  const workers = of(p, "worker"),
    materials = of(p, "material"),
    tasks = of(p, "task");
  const m = k === "movement",
    w = k === "wage",
    photo = k === "photo",
    doc = k === "document",
    b = k === "boq",
    task = k === "task",
    prog = k === "progress",
    exp = k === "expense",
    pay = k === "payment",
    inv = k === "invoice",
    terms = k === "terms";
  const form = useForm(
    row || {
      date: today(),
      category: doc ? "Drawing" : exp ? "Other" : "Civil work",
      type: w ? "Wage" : p.contract === "Labour only" ? "Receipt" : "Purchase",
      clientOwned: p.contract === "Labour only",
      materialId: modal?.refId || materials[0]?.id || "",
      workerId: modal?.refId || workers[0]?.id || "",
      role: "Mason",
      model: "Daily",
      stage: prog ? p.totals.stage : "Foundation",
      percent: prog ? p.totals.progress : 0,
      status: "Pending",
      method: "UPI",
      due: today(),
      tax: 0,
      discount: 0,
      source: "Manual",
    },
  );
  const { d, field: f, select: s } = form;
  const [error, err] = useState(""),
    [file, setFile] = useState<File>(),
    [reading, read] = useState(false);
  if ((m && !materials.length) || (w && !workers.length))
    return (
      <button
        className="btn primary"
        onClick={() => open({ type: m ? "material" : "worker", p })}
      >
        {m
          ? l("Add material first", "पहले मटेरियल जोड़ें")
          : l("Add worker first", "पहले लेबर जोड़ें")}
      </button>
    );
  const id = modal?.copy ? undefined : row?.id;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (reading) return;
    if (
      (exp || pay || inv || w || terms || m || (id && k !== "task")) &&
      !confirm(l("Save this entry for ", "यह एंट्री सेव करें • ") + p.name + "?")
    )
      return;
    read(true);
    err("");
    try {
      const upload = file ? await toFile(file) : undefined;
      const data = form.values();
      if (inv && !data.gst) delete data.gst;
      if (m && d.type === "Purchase" && d.clientOwned && !data.rate)
        data.rate = 0;
      if (m && d.type !== "Purchase") data.rate = 0;
      if (
        m &&
        (data.type !== "Purchase" || data.clientOwned || data.paidNow === "")
      )
        delete data.paidNow;
      if (
        m &&
        data.paidNow !== undefined &&
        (!String(data.supplier || "").trim() ||
          Number(data.paidNow) >
            Number(data.quantity) * Number(data.rate) + 0.005)
      )
        return err(
          l("Check supplier and amount paid.", "दुकान का नाम और दिए हुए पैसे जाँचें।"),
        );
      if (
        (k === "expense" || k === "payment" || k === "invoice") &&
        !id &&
        !navigator.onLine
      ) {
        const task = makeMoney(k, data);
        if (!task)
          return err(
            l(
              "Check amount, date and due date.",
              "रकम, तारीख और बिल की आखिरी तारीख जाँचें।",
            ),
          );
        try {
          await offline.store(fieldSite(p), task, upload);
          open(null);
        } catch (e) {
          err((e as Error).message);
        }
        return;
      }
      if (m && !id && !navigator.onLine) {
        const site = fieldSite(p);
        const material = site.materials!.find((x) => x.id === data.materialId)!;
        if (
          !material ||
          (data.type === "Purchase" && !data.clientOwned && !Number(data.rate))
        )
          return err(l("Check the price.", "रेट जाँचें।"));
        try {
          await offline.store(
            site,
            {
              kind: "stock",
              date: String(data.date),
              entry: {
                material,
                paidNow:
                  data.paidNow === undefined ? undefined : Number(data.paidNow),
                type: data.type as Row<"movement">["type"],
                rate: Number(data.rate || 0),
                quantity: Number(data.quantity),
                supplier: String(data.supplier || ""),
                clientOwned: !!data.clientOwned,
                notes: String(data.notes || ""),
              },
            },
            upload,
          );
          open(null);
        } catch (e) {
          err((e as Error).message);
        }
        return;
      }
      if (photo) await save({ action: "photo", projectId: p.id, upload });
      else
        await save({
          action: "save",
          kind: k,
          projectId: p.id,
          id,
          data,
          upload,
        });
    } catch {
      err(
        l(
          "Choose a valid image or PDF up to 6 MB.",
          "सही फोटो या 6 MB तक की PDF चुनें।",
        ),
      );
    } finally {
      read(false);
    }
  }
  const qty = f("quantity", "Quantity", "कितना", "number", true, {
    min: 0.001,
    step: 0.001,
  });
  const rate = f(
    "rate",
    k === "worker" && d.model === "Contract"
      ? "Contract amount (₹)"
      : "Rate (₹)",
    k === "worker" && d.model === "Contract" ? "ठेका राशि (₹)" : "रेट (₹)",
    "number",
    true,
  );
  const unit = f("unit", "Unit", "माप", "text", true, {
    list: [
      "bags",
      "kg",
      "tonne",
      "pieces",
      "sq ft",
      "cu ft",
      "m",
      "litre",
      "day",
      "lot",
    ],
  });
  const name = f("name", "Name", "नाम", "text", true);
  return (
    <form onSubmit={submit}>
      <div className="fields">
        {m && (
          <VoiceEntry
            hi={hi}
            example={
              materials[0].name +
              " 5 " +
              displayUnit(materials[0].unit, hi) +
              l(" used", " इस्तेमाल")
            }
            apply={(text) => {
              const rec = stockSpeech(text, materials);
              if (!rec) return false;
              form.update((prev) => ({
                ...prev,
                materialId: rec.material.id,
                type: rec.type,
                quantity: rec.quantity,
                rate: rec.rate || "",
                clientOwned: rec.clientOwned,
              }));
              return true;
            }}
          />
        )}
        {(pay || exp) && (
          <VoiceEntry
            hi={hi}
            example={
              pay
                ? l("Received 5000", "5000 रुपये मिले")
                : l("Transport 500", "भाड़ा 500 रुपये")
            }
            apply={(text) => {
              const amount = moneySpeech(text);
              if (!amount) return false;
              form.set("amount", amount);
              return true;
            }}
          />
        )}
        {b && (
          <>
            {f("name", "Item description", "आइटम विवरण", "text", true)}
            {s("category", "Category", "किस काम का खर्च है?", categories)}
            {qty}
            {unit}
            {rate}
            {f("source", "Rate source", "रेट कहाँ से लिया")}
            {f("approved", "Reviewed & approved", "जाँच कर मंज़ूर किया", "bool")}
            <b>{rs(Number(d.quantity || 0) * Number(d.rate || 0))}</b>
          </>
        )}
        {terms && (
          <>
            {f("tax", "Tax (%)", "टैक्स (%)", "number", true, { max: 100 })}
            {f("discount", "Discount (₹)", "छूट (₹)", "number", true)}
          </>
        )}
        {k === "material" && (
          <>
            {name}
            {unit}
            {f("threshold", "Low stock alert at", "कम स्टॉक की सीमा", "number")}
          </>
        )}
        {m && (
          <>
            {s(
              "materialId",
              "Material",
              "मटेरियल",
              materials.map((x) => [x.id, x.name + " (" + x.unit + ")"]),
            )}
            {s(
              "type",
              "Movement",
              "लेनदेन",
              moves.filter(
                (x) =>
                  !["To warehouse", "From warehouse", "Wastage"].includes(x),
              ),
            )}
            {qty}
            {f("supplier", "Supplier", "सप्लायर")}
            {d.type === "Purchase" && (
              <>
                {rate}
                {f("clientOwned", "Paid by client", "ग्राहक ने खरीदा", "bool")}
                {!d.clientOwned &&
                  f(
                    "paidNow",
                    "Paid now ₹ · blank means fully paid",
                    "अभी दिए ₹ · पूरा दिया हो तो खाली छोड़ें",
                    "number",
                    false,
                    { hint: l("0 for full credit", "पूरा उधार हो तो 0 लिखें") },
                  )}
              </>
            )}
            <p className="hint full">
              {d.type === "Purchase" && !d.clientOwned
                ? l(
                    "Adds to stock and records an expense of ",
                    "स्टॉक में जुड़ेगा और खर्च दर्ज होगा ",
                  ) + rs(Number(d.quantity || 0) * Number(d.rate || 0))
                : l(
                    "Stock changes only. Record any refund separately.",
                    "सिर्फ़ स्टॉक बदलेगा। रिफ़ंड का हिसाब अलग रखें।",
                  )}
            </p>
          </>
        )}
        {k === "worker" && (
          <>
            {name}
            {f("phone", "Phone", "फ़ोन", "tel")}
            {f("role", "Trade", "काम", "text", true, {
              list: [
                "Mason",
                "Helper",
                "Carpenter",
                "Electrician",
                "Plumber",
                "Painter",
                "Supervisor",
              ].map(v),
            })}
            {f("group", "Team", "टीम का नाम")}{" "}
            {s("model", "Pay model", "मज़दूरी कैसे तय है?", wageModels)}
            {rate}
            {id && (
              <small>
                {l(
                  "Rate changes apply to all days.",
                  "नया रेट पुरानी हाज़िरी पर भी लागू होगा।",
                )}
              </small>
            )}
          </>
        )}
        {w && (
          <>
            {s(
              "workerId",
              "Worker",
              "लेबर",
              workers.map((x) => [x.id, x.name]),
            )}
            {s(
              "type",
              "Type",
              "किस बात की पेमेंट है?",
              workers.find((x) => x.id === d.workerId)?.work
                ? ["Work approved", "Wage", "Advance", "Deduction"]
                : ["Wage", "Advance"],
            )}
            <small className="full">
              {d.type === "Deduction"
                ? l("Give the reason in Notes.", "नोट्स में कटौती की वजह लिखें।")
                : d.type === "Work approved"
                  ? l(
                      "Only newly approved work. No cash paid.",
                      "सिर्फ़ आज मंज़ूर हुआ काम लिखें। इससे पैसे नहीं कटेंगे।",
                    )
                  : l(
                      "Included in project expenses automatically.",
                      "यह प्रोजेक्ट के खर्च में अपने आप जुड़ जाएगा।",
                    )}
            </small>
          </>
        )}
        {(w || pay || exp || inv) &&
          f("amount", "Amount (₹)", "राशि (₹)", "number", true, { min: 0.01 })}
        {exp && (
          <>
            {s("category", "Category", "किस काम का खर्च है?", categories)}
            {f("person", "Paid to", "किसको दिया")}
            <small className="full">
              {l(
                "Exclude purchases and wages already logged.",
                "पहले दर्ज की गई खरीद और मज़दूरी दोबारा न जोड़ें।",
              )}
            </small>
          </>
        )}
        {pay && (
          <>
            {s("method", "Payment method", "पेमेंट कैसे मिली?", [
              "Cash",
              "UPI",
              "Bank",
              "Cheque",
              "Other",
            ])}
            {f(
              "milestone",
              "Bill / milestone",
              "बिल या काम का नाम",
              "text",
              false,
              {
                list: of(p, "invoice").map((x) => x.name),
              },
            )}
            {f("reference", "Reference", "रसीद नंबर")}
          </>
        )}
        {inv && (
          <>
            {f(
              "gst",
              "Included GST %",
              "कुल रकम में शामिल GST %",
              "number",
              false,
              { min: 0, max: 100 },
            )}
            {f(
              "interstate",
              "Interstate (IGST)",
              "दूसरे राज्य का बिल (IGST)",
              "bool",
            )}
            {f("name", "Bill / milestone", "बिल या काम का नाम", "text", true)}
            {f("due", "Due date", "देय तारीख", "date", true)}
          </>
        )}
        {task && (
          <>
            {f("name", "Task name", "काम का नाम", "text", true)}
            {s("status", "Status", "स्थिति", taskStates)}
            {f("assignee", "Assign to", "किसे सौंपें", "text", false, {
              list: workers.map((x) => x.name),
            })}
            {f("due", "Due date", "आखिरी तारीख", "date")}
            {s(
              "dependency",
              "Depends on",
              "पहले पूरा होने वाला काम",
              [
                ["", "—"],
                ...tasks
                  .filter((x) => x.id !== id)
                  .map((x) => [x.id, x.name] as [string, string]),
              ],
              false,
            )}
          </>
        )}
        {(task || prog) &&
          f(
            "stage",
            "Stage",
            "साइट पर अभी कौन सा काम चल रहा है?",
            "text",
            true,
            {
              list: stages.map(v),
            },
          )}
        {(prog ||
          (task && ["In progress", "Blocked"].includes(String(d.status)))) &&
          f(
            "percent",
            prog ? "Overall progress (%)" : "Task progress (%)",
            prog ? "कुल कितना काम हुआ (%)" : "कितना काम हुआ (%)",
            "number",
            true,
            { max: 100 },
          )}
        {doc && (
          <>
            {name}
            {s(
              "category",
              "Category",
              "फ़ाइल का टाइप",
              docTypes.map((x) => [
                x,
                x === "Receipt" ? l("Receipt", "रसीद") : v(x),
              ]),
            )}
          </>
        )}
        {!photo &&
          f(
            "date",
            task ? "Start date" : "Date",
            task ? "शुरू होने की तारीख" : "तारीख",
            "date",
            true,
          )}
        {!photo && f("notes", "Notes", "नोट्स", "note")}
        {(exp || prog) && file?.type.startsWith("image/") && (
          <Vision
            key={file.name + file.size + file.lastModified}
            file={file}
            projectId={p.id}
            bill={exp}
            apply={(r) =>
              form.update((prev) => ({
                ...prev,
                ...(exp && r.amount ? { amount: r.amount } : {}),
                ...(prog && r.stage ? { stage: r.stage } : {}),
                notes: [prev.notes, r.summary]
                  .filter(Boolean)
                  .join(" · ")
                  .slice(0, 2000),
              }))
            }
          />
        )}
        {exp && file?.type.startsWith("image/") && (
          <Bill
            key={file.name + file.size + file.lastModified}
            file={file}
            p={p}
            apply={(r) =>
              form.update((prev) => ({
                ...prev,
                ...(r.amount ? { amount: r.amount } : {}),
                ...(r.date && r.date <= today() ? { date: r.date } : {}),
                ...(r.reference
                  ? {
                      notes: [prev.notes, "Bill #" + r.reference]
                        .filter(Boolean)
                        .join(" · ")
                        .slice(0, 2000),
                    }
                  : {}),
              }))
            }
          />
        )}
        {(photo || doc || m || exp || prog || task || inv || pay) && (
          <label className="file full">
            <Upload size={18} />
            {photo || prog
              ? l("Site photo", "साइट फोटो")
              : l("Photo or PDF · 6 MB", "फोटो या PDF · 6 MB")}
            <input
              type="file"
              required={(photo || doc) && !row?.file}
              accept={
                "image/png,image/jpeg,image/webp" +
                (photo || prog ? "" : ",application/pdf")
              }
              onChange={(e) => {
                const f = e.target.files?.[0];
                setFile(f);
                if (doc && f && !d.name) form.set("name", f.name);
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <Submit
        label={
          reading
            ? l("Saving…", "सेव हो रहा है…")
            : (m || exp || pay || inv) && !id && !offline.online
              ? l("Save on phone", "फ़ोन पर सेव करें")
              : undefined
        }
      />
    </form>
  );
}
