"use client";
import { useState, useRef, type FormEvent } from "react";
import { VoiceEntry } from "./VoiceEntry";
import { markSpeech, stockSpeech } from "../domain/voice";
import {
  type Task,
  type Site,
  type Mark,
  type StockEntry,
} from "../domain/diary";
import { today, rupees, attendance } from "../domain/model";
import { tr } from "./ui";

const unitNames: Record<string, string> = {
  bags: "बोरी",
  bag: "बोरी",
  kg: "किलो",
  pieces: "नग",
  tonne: "टन",
  litre: "लीटर",
};
export const unit = (value: string, hi: boolean) =>
  hi ? unitNames[value.toLowerCase()] || value : value;
export function describeTask(task: Task, hi: boolean) {
  if (task.kind === "roll")
    return task.records
      .map(
        ({ worker, status, units }) =>
          worker.name +
          " · " +
          tr(status, hi) +
          (worker.model === "Piece rate" && status !== "Absent"
            ? " × " + units
            : ""),
      )
      .join("\n");
  if (task.kind === "money") {
    const m = task.money;
    return [
      rupees(m.entry.amount),
      m.kind === "payment"
        ? [tr(m.entry.method, hi), m.entry.reference, m.entry.milestone]
            .filter(Boolean)
            .join(" · ")
        : m.kind === "invoice"
          ? m.entry.name + " · " + m.entry.due
          : [tr(m.entry.category, hi), m.entry.person]
              .filter(Boolean)
              .join(" · "),
      m.entry.notes,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const x = task.entry;
  return [
    x.material.name,
    tr(x.type, hi),
    x.quantity + " " + unit(x.material.unit, hi),
    x.type === "Purchase" && !x.clientOwned ? rupees(x.quantity * x.rate) : "",
    x.supplier,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function FieldPad({
  kind,
  hi,
  site,
  save,
  online,
}: {
  kind: "roll" | "stock";
  hi: boolean;
  site: Site;
  save: (t: Task) => Promise<void>;
  online: boolean;
}) {
  const l = (en: string, h: string) => (hi ? h : en);
  const [date, setDate] = useState(today()),
    [marks, mark] = useState<Record<string, Mark>>({}),
    [qty, Q] = useState(""),
    [rate, R] = useState(""),
    [mat, M] = useState(""),
    [type, T] = useState<StockEntry["type"]>("Receipt"),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [message, S] = useState("");
  const [supplier, shop] = useState(""),
    [upfront, pay] = useState("");
  const sending = useRef(false);
  const workers = site.workers ?? [],
    materials = site.materials ?? [],
    selected = materials.find((m) => m.id === mat) ?? materials[0];
  const roll = kind === "roll";
  if (!site.workers || !site.materials)
    return (
      <p className="panel pad">
        {l(
          "Update your offline list by setting a PIN again while online.",
          "इंटरनेट चालू करके फिर PIN सेट करें। लेबर और सामान की सूची आ जाएगी।",
        )}
      </p>
    );
  if (roll ? !workers.length : !materials.length)
    return (
      <p className="panel pad">
        {roll
          ? l("First add workers under Labour.", "पहले लेबर में नाम जोड़ें।")
          : l(
              "First add items under Materials.",
              "पहले मटेरियल में सामान जोड़ें।",
            )}{" "}
        {l("Then refresh your offline PIN.", "फिर ऑफलाइन PIN दोबारा सेट करें।")}
      </p>
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    E("");
    S("");
    if (
      !roll &&
      type === "Purchase" &&
      upfront !== "" &&
      (!supplier.trim() || Number(upfront) > Number(qty) * Number(rate) + 0.005)
    )
      return E(
        l("Check paid amount and supplier.", "दिए पैसे और दुकान का नाम जाँचें।"),
      );
    const task: Task = roll
      ? { kind: "roll", date, records: Object.values(marks) }
      : {
          kind: "stock",
          date,
          entry: {
            type,
            material: selected,
            paidNow:
              type === "Purchase" && upfront !== ""
                ? Number(upfront)
                : undefined,
            clientOwned: type === "Receipt",
            quantity: Number(qty),
            rate: type === "Purchase" ? Number(rate) : 0,
            notes: "",
            supplier,
          },
        };
    if (roll && !Object.keys(marks).length)
      return E(l("Choose attendance first.", "पहले हाज़िरी चुनें।"));
    if (
      !confirm(
        site.name +
          " · " +
          date +
          "\n" +
          describeTask(task, hi) +
          "\n" +
          l("Save this entry?", "सेव करें?"),
      )
    )
      return;
    B(true);
    sending.current = true;
    try {
      await save(task);
      mark({});
      Q("");
      R("");
      shop("");
      pay("");
      S(l("Check the status above.", "ऊपर देखें कि एंट्री कहाँ सेव हुई।"));
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
      sending.current = false;
    }
  }
  const stockTypes = ["Receipt", "Purchase", "Consumption", "Return"] as const;
  return (
    <form className="panel buildCard fieldPad" onSubmit={submit}>
      <h2>
        {roll
          ? l("Labour attendance", "लेबर की हाज़िरी")
          : l("Material entry", "मटेरियल का हिसाब")}
      </h2>
      <fieldset
        disabled={busy}
        onChange={() => {
          S("");
          E("");
        }}
      >
        <label className="field">
          {l("Date", "तारीख")}
          <input
            name="fieldDay"
            type="date"
            max={today()}
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              mark({});
            }}
          />
        </label>
        {roll ? (
          <>
            <VoiceEntry
              hi={hi}
              example={workers[0].name + l(" half day", " आधी दिहाड़ी")}
              apply={(s) => {
                const m = markSpeech(s, workers);
                if (!m) return false;
                mark((old) => ({ ...old, [m.worker.id]: m }));
                return true;
              }}
            />
            {workers.map((w) => {
              const m = marks[w.id];
              return (
                <div className="oneWorker" key={w.id}>
                  <b>{w.name}</b>
                  <div>
                    {attendance.map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={m?.status === status}
                        onClick={() => {
                          S("");
                          mark({
                            ...marks,
                            [w.id]: { worker: w, status, units: 0 },
                          });
                        }}
                      >
                        {tr(status, hi)}
                      </button>
                    ))}
                  </div>
                  {m && w.model === "Piece rate" && m.status !== "Absent" && (
                    <label className="field">
                      {l("Units", "कितना काम हुआ?")}
                      <input
                        type="number"
                        min="0.001"
                        step=".001"
                        max="1000000"
                        required
                        value={m.units || ""}
                        onChange={(e) =>
                          mark({
                            ...marks,
                            [w.id]: { ...m, units: Number(e.target.value) },
                          })
                        }
                      />
                    </label>
                  )}
                </div>
              );
            })}
            <small>
              {l(
                "Corrections to an existing day need the online Labour screen.",
                "पहले की हाज़िरी बदलने के लिए इंटरनेट चालू करके लेबर खोलें।",
              )}
            </small>
          </>
        ) : (
          <>
            <VoiceEntry
              hi={hi}
              example={
                selected.name +
                " 5 " +
                unit(selected.unit, hi) +
                l(" used", " इस्तेमाल")
              }
              apply={(s) => {
                const x = stockSpeech(s, materials);
                if (!x) return false;
                M(x.material.id);
                Q(String(x.quantity));
                T(x.type === "Purchase" && x.clientOwned ? "Receipt" : x.type);
                R(x.rate ? String(x.rate) : "");
                return true;
              }}
            />
            <label className="field">
              {l("Material", "मटेरियल")}
              <select
                name="stockName"
                value={selected.id}
                onChange={(e) => {
                  M(e.target.value);
                  Q("");
                  R("");
                }}
              >
                {materials.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {unit(x.unit, hi)}
                  </option>
                ))}
              </select>
            </label>
            <div className="movementChoices">
              {stockTypes.map((t, i) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={t === type}
                  onClick={() => {
                    S("");
                    T(t);
                  }}
                >
                  {
                    [
                      l("Received", "सामान मिला"),
                      l("Purchased", "खरीदा"),
                      l("Used", "इस्तेमाल किया"),
                      l("Returned", "वापस किया"),
                    ][i]
                  }
                </button>
              ))}
            </div>
            <label className="field">
              {l("Quantity", "कितना") + " (" + unit(selected.unit, hi) + ")"}
              <input
                name="stockQty"
                type="number"
                step=".001"
                min=".001"
                max="1000000000"
                required
                value={qty}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
            {type === "Purchase" && (
              <>
                <label className="field">
                  {l("Price per ", "एक ") +
                    unit(selected.unit, hi) +
                    l(" (₹)", " का रेट (₹)")}
                  <input
                    name="stockRate"
                    type="number"
                    min=".01"
                    step=".01"
                    max="100000000000"
                    required
                    value={rate}
                    onChange={(e) => R(e.target.value)}
                  />
                </label>
                <label className="field">
                  {l(
                    "Paid now ₹ · blank means fully paid",
                    "अभी दिए ₹ · पूरा दिया हो तो खाली छोड़ें",
                  )}
                  <input
                    type="number"
                    name="paidNow"
                    min="0"
                    step=".01"
                    value={upfront}
                    onChange={(e) => pay(e.target.value)}
                    placeholder={l("0 for credit", "पूरा उधार हो तो 0 लिखें")}
                  />
                </label>
                <label className="field">
                  {l("Supplier", "दुकान का नाम")}
                  <input
                    maxLength={180}
                    value={supplier}
                    onChange={(e) => shop(e.target.value)}
                  />
                </label>
              </>
            )}
            <div className="buildNotice">
              {type === "Purchase"
                ? l("Stock increases. Expense ", "स्टॉक बढ़ेगा। खर्च ") +
                  rupees(Number(qty) * Number(rate))
                : type === "Receipt"
                  ? l(
                      "Adds stock only. If you paid, use Purchased.",
                      "सिर्फ़ स्टॉक बढ़ेगा। पैसे आपने दिए तो खरीदा चुनें।",
                    )
                  : l(
                      "Stock decreases. No new expense.",
                      "स्टॉक घटेगा। खर्च दोबारा नहीं जुड़ेगा।",
                    )}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {message && <small role="status">{message}</small>}
        <button className="btn primary" disabled={busy}>
          {busy
            ? l("Saving…", "सेव हो रहा है…")
            : !online
              ? l("Save on phone", "फ़ोन पर सेव करें")
              : l("Save", "सेव करें")}
        </button>
      </fieldset>
    </form>
  );
}
