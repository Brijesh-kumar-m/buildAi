"use client";
import { useRef, useState } from "react";
import { IndianRupee, Paperclip } from "lucide-react";
import { makeMoney, type Task, type Site, type Note } from "../domain/diary";
import { today, categories, rupees } from "../domain/model";
import { toFile } from "../domain/photo";
import { moneySpeech } from "../domain/voice";
import { VoiceEntry } from "./VoiceEntry";
import { tr } from "./ui";

const kinds = ["expense", "payment", "invoice"] as const;
export function PocketBook({
  site,
  hi,
  online,
  save,
}: {
  site: Site;
  hi: boolean;
  online: boolean;
  save: (s: Site, t: Task, u?: Note["upload"]) => Promise<void>;
}) {
  const l = (en: string, h: string) => (hi ? h : en);
  const [mode, set] = useState<(typeof kinds)[number]>("expense"),
    [amount, edit] = useState(""),
    [error, fail] = useState(""),
    [success, show] = useState(""),
    [file, attach] = useState(""),
    [busy, wait] = useState(false);
  const lock = useRef(false);
  const labels = {
    expense: l("Expense", "खर्च"),
    payment: l("Received", "पैसे मिले"),
    invoice: l("Client bill", "बिल बनाया"),
  };
  return (
    <section className="panel buildCard buildStack pocket">
      <h2>
        <IndianRupee size={18} /> {l("Site accounts", "साइट का हिसाब")}
      </h2>
      <div className="movementChoices">
        {kinds.map((k) => (
          <button
            type="button"
            key={k}
            disabled={busy}
            aria-pressed={mode === k}
            onClick={() => {
              if (k !== mode) {
                set(k);
                edit("");
                fail("");
                show("");
                attach("");
              }
            }}
          >
            {labels[k]}
          </button>
        ))}
      </div>
      <form
        key={mode}
        className="buildStack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (lock.current) return;
          const form = e.currentTarget,
            d = new FormData(form),
            upload = d.get("receipt") as File;
          d.delete("receipt");
          show("");
          fail("");
          const task = makeMoney(mode, {
            ...Object.fromEntries(d),
            amount: Number(amount),
          });
          if (!task)
            return fail(
              l(
                "Check the date and amount. The due date must be on or after the bill date.",
                "तारीख और रकम जाँचें। बिल की आखिरी तारीख बिल बनने से पहले नहीं हो सकती।",
              ),
            );
          if (
            !confirm(
              site.name +
                " · " +
                labels[mode] +
                " " +
                rupees(Number(amount)) +
                "\n" +
                task.date +
                " · " +
                l("Save this entry?", "एंट्री सेव करें?"),
            )
          )
            return;
          lock.current = true;
          wait(true);
          try {
            let photo;
            if (upload?.size) {
              try {
                photo = await toFile(upload);
              } catch {
                return fail(
                  l(
                    "Use a photo or PDF up to 6 MB.",
                    "फ़ोटो या PDF 6 MB तक रखें।",
                  ),
                );
              }
            }
            await save(site, task, photo);
            form.reset();
            edit("");
            attach("");
            show(
              labels[mode] +
                " · " +
                rupees(Number(amount)) +
                " · " +
                l("Check sync status above.", "ऊपर सेव होने की स्थिति देखें।"),
            );
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
            lock.current = false;
          }
        }}
      >
        <VoiceEntry
          hi={hi}
          example={l("Five hundred rupees", "पाँच सौ रुपये")}
          apply={(s) => {
            const n = moneySpeech(s);
            if (!n) return false;
            edit(String(n));
            return true;
          }}
        />
        <div className="buildFields">
          <label className="field">
            {l("Amount ₹", "रकम ₹")}
            <input
              type="number"
              inputMode="decimal"
              name="amount"
              min=".01"
              max="100000000000"
              step=".01"
              value={amount}
              onChange={(e) => edit(e.target.value)}
              required
            />
          </label>
          <label className="field">
            {l("Date", "तारीख")}
            <input
              type="date"
              name="date"
              defaultValue={today()}
              max={today()}
              required
            />
          </label>
          {mode === "expense" ? (
            <>
              <label className="field">
                {l("Paid to", "किसको दिए?")}
                <input name="person" maxLength={180} />
              </label>
              <label className="field">
                {l("Category", "किस काम के लिए?")}
                <select name="category" defaultValue="Other">
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {tr(c, hi)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : mode === "payment" ? (
            <>
              <label className="field">
                {l("Method", "कैसे मिले?")}
                <select name="method">
                  {["Cash", "UPI", "Bank", "Cheque", "Other"].map((m) => (
                    <option key={m} value={m}>
                      {tr(m, hi)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {l("Receipt / UPI ID", "रसीद या UPI नंबर")}
                <input name="reference" maxLength={180} />
              </label>
              <label className="field full">
                {l("For work or bill", "किस काम या बिल के लिए?")}
                <input name="milestone" maxLength={180} />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                {l("Bill name", "बिल का नाम")}
                <input name="name" maxLength={180} required />
              </label>
              <label className="field">
                {l("Due by", "कब तक लेने हैं?")}
                <input
                  type="date"
                  name="due"
                  defaultValue={today(7)}
                  required
                />
              </label>
            </>
          )}
        </div>
        <label className="field">
          {l("Notes", "नोट्स")}
          <textarea name="notes" rows={2} maxLength={2000} />
        </label>
        <label className="file">
          <Paperclip size={16} />
          {file || l("Attach photo or PDF", "फ़ोटो या PDF लगाएँ")}
          <input
            type="file"
            name="receipt"
            accept="image/jpeg,image/webp,image/png,application/pdf"
            onChange={(e) => attach(e.target.files?.[0]?.name || "")}
          />
        </label>
        <small>
          {mode === "expense"
            ? l(
                "Exclude wages or purchases already entered.",
                "पहले दर्ज लेबर या खरीद का खर्च दोबारा न जोड़ें।",
              )
            : mode === "invoice"
              ? l(
                  "A bill does not add a payment.",
                  "बिल बनाने से मिले पैसे नहीं बढ़ेंगे।",
                )
              : l(
                  "Only record money actually received.",
                  "सिर्फ़ मिली हुई रकम लिखें।",
                )}
        </small>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {success && <p role="status">{success}</p>}
        <button className="btn primary" disabled={busy}>
          {busy
            ? l("Saving…", "सेव हो रहा है…")
            : online
              ? l("Save", "सेव करें")
              : l("Save on phone", "फ़ोन पर सेव करें")}
        </button>
      </form>
    </section>
  );
}
