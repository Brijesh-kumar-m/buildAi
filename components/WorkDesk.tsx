import { journal } from "../domain/office";
import {
  Mic,
  ChevronDown,
  UserCheck,
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { of, rupees as rs, today, type Project } from "../domain/model";
import {
  checkCommands,
  productivity,
  ledger,
  reconcile,
  gst,
} from "../domain/office";
import { VoiceEntry } from "./VoiceEntry";
import { useApp } from "./ui";

type Props = { p: Project };
export function Speak({ p }: Props) {
  const { save, busy, hi, v, l } = useApp();
  const [text, set] = useState(""),
    [done, show] = useState(0),
    [recording, listen] = useState(false),
    [open, expand] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const rows = checkCommands(p, text);
  const entries = rows.flatMap((r) => (r.entry ? [r.entry] : []));
  const ready =
    rows.length > 0 && rows.length <= 8 && entries.length === rows.length;
  const frozen = busy || recording;
  const add = (phrase: string) => {
    set((old) => (old.trim() ? old.trim() + "\n" + phrase : phrase));
    show(0);
    return true;
  };
  const example = hi ? "500 खर्च और 2000 मिले" : "500 spent and 2000 received";
  const worker = of(p, "worker").find((x) => !x.work && x.model === "Daily");
  const errorText: Record<string, string> = {
    today: l("Only today's entries here.", "यहाँ सिर्फ़ आज की एंट्री करें।"),
    cash: l(
      "Use the payment form for bank or UPI.",
      "बैंक या UPI की एंट्री अलग से करें।",
    ),
    duplicate: l(
      "Attendance repeated. Keep one.",
      "हाज़िरी दो बार आई है। एक रखें।",
    ),
    details: l("Check the name or amount.", "नाम या रकम जाँचें।"),
  };
  const total = (kind: string) =>
    entries.reduce(
      (sum, e) =>
        sum + (e.kind === kind && e.kind !== "attendance" ? e.amount : 0),
      0,
    );
  const received = total("payment"),
    spent = total("expense"),
    marks = entries.filter((x) => x.kind === "attendance").length;
  const summary = [
    received && l("Received ", "मिले ") + rs(received),
    spent && l("Spent ", "खर्च ") + rs(spent),
    marks && l("Attendance ", "हाज़िरी ") + marks,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <details
      className="timeAdvice transferBox mt voiceDesk"
      onToggle={(e) => {
        expand(e.currentTarget.open);
        if (!e.currentTarget.open) listen(false);
      }}
    >
      <summary>
        <Mic size={18} />
        {l("Add entries by voice", "बोलकर कई एंट्री करें")}
        <ChevronDown size={18} />
      </summary>
      <div className="batchBody">
        <div className="batchSite">
          <strong>{p.name}</strong>
          <span>
            {l("Today", "आज")} · {today().split("-").reverse().join("/")}
          </span>
        </div>
        <small>
          {l(
            "Cash spent, cash received and daily attendance. Up to 8 entries.",
            "नकद खर्च, ग्राहक से मिले नकद पैसे और दिहाड़ी की हाज़िरी। एक बार में 8 तक।",
          )}
        </small>
        {open && (
          <VoiceEntry
            hi={hi}
            example={example}
            disabled={busy}
            batch={{ active: listen, more: !!text.trim() }}
            apply={add}
          />
        )}
        <label className="batchInput">
          <span>
            {l("Speak or type", "बोलें या लिखें")}
            <small>{rows.length}/8</small>
          </span>
          <textarea
            ref={input}
            value={text}
            readOnly={frozen}
            rows={3}
            placeholder={example}
            onChange={(e) => {
              set(e.target.value);
              show(0);
            }}
          />
        </label>
        {!text && !done && (
          <small>
            {l("Example", "उदाहरण")} · {example}
            {worker &&
              (hi
                ? " और " + worker.name + " हाज़िर"
                : " and " + worker.name + " present")}
          </small>
        )}
        <div aria-live="polite" className="batchReview">
          {rows.map(({ source, entry, error }, i) => {
            const Icon = !entry
              ? CircleAlert
              : entry.kind === "expense"
                ? ArrowUpRight
                : entry.kind === "payment"
                  ? ArrowDownLeft
                  : UserCheck;
            return (
              <div
                key={i}
                className={"batchLine " + (entry?.kind ?? "invalid")}
              >
                <Icon size={18} />
                <div>
                  <strong>
                    {!entry
                      ? errorText[error]
                      : entry.kind === "attendance"
                        ? entry.label
                        : entry.kind === "expense"
                          ? l("Cash spent", "नकद खर्च")
                          : l("Cash received", "नकद मिले")}
                  </strong>
                  <small>{source}</small>
                </div>
                {entry && (
                  <b>
                    {entry.kind === "attendance"
                      ? v(entry.status)
                      : rs(entry.amount)}
                  </b>
                )}
                <button
                  type="button"
                  disabled={frozen}
                  aria-label={l("Remove entry ", "एंट्री हटाएँ ") + (i + 1)}
                  onClick={() => {
                    set(
                      rows
                        .filter((_, n) => i !== n)
                        .map((r) => r.source)
                        .join("\n"),
                    );
                    input.current?.focus();
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            );
          })}
          {rows.length > 8 ? (
            <small className="warn">
              {l("Keep at most 8 entries.", "एक बार में 8 तक एंट्री रखें।")}
            </small>
          ) : rows.length > entries.length ? (
            <small className="warn">
              {l(
                "Correct the marked entries above or remove them.",
                "ऊपर लिखी एंट्री सुधारें या × से हटाएँ।",
              )}
            </small>
          ) : (
            ready && <strong className="batchTotal">{summary}</strong>
          )}
          {!!done && (
            <strong className="batchTotal">
              {l("Saved", "सेव हुआ")} ✓ · {done} {l("entries", "एंट्री")}
            </strong>
          )}
        </div>
        {!!rows.length && (
          <button
            type="button"
            className="btn primary"
            disabled={frozen || !ready}
            onClick={async () => {
              if (
                !ready ||
                frozen ||
                !confirm(
                  p.name +
                    " · " +
                    entries.length +
                    l(" entries\n", " एंट्री\n") +
                    summary +
                    "\n" +
                    l("Save for today?", "आज की एंट्री सेव करें?"),
                )
              )
                return;
              if (
                await save({
                  projectId: p.id,
                  action: "voiceBatch",
                  data: { entries },
                })
              ) {
                set("");
                show(entries.length);
              }
            }}
          >
            {recording
              ? l("Stop the mic to review", "पहले माइक रोकें")
              : l("Check and save all", "जाँचकर सभी सेव करें")}
          </button>
        )}
      </div>
    </details>
  );
}
export function CrewNeed({ p }: Props) {
  const [qty, set] = useState(0),
    [days, plan] = useState(7),
    [rate, edit] = useState(0);
  return (
    <details className="timeAdvice transferBox mt">
      <summary>टीम का काम और कितनी लेबर चाहिए</summary>
      <div className="buildStack">
        {productivity(p).map((g) => (
          <div key={g.group}>
            <b>
              {g.group} · {g.days} दिहाड़ी
            </b>
            {g.rate > 0 && (
              <button className="btn" onClick={() => edit(g.rate)}>
                प्रति दिहाड़ी {g.rate.toFixed(2)} यूनिट लें
              </button>
            )}
          </div>
        ))}
        <small>
          एक ही माप और काम वाली टीम का रेट लें। अलग काम मिलें तो अपनी दर भरें।
        </small>
        <label className="field">
          बचा काम (यूनिट)
          <input type="number" min="0" onChange={(e) => set(+e.target.value)} />
        </label>
        <label className="field">
          एक आदमी का रोज़ का काम
          <input
            type="number"
            min="0"
            value={rate || ""}
            onChange={(e) => edit(+e.target.value)}
          />
        </label>
        <label className="field">
          कितने दिन में?
          <input
            type="number"
            min="1"
            defaultValue={7}
            onChange={(e) => plan(+e.target.value)}
          />
        </label>
        {qty > 0 && rate > 0 && days > 0 && (
          <b>लगभग {Math.ceil(qty / rate / days)} लोग रोज़ चाहिए</b>
        )}
      </div>
    </details>
  );
}
export function Books({ p }: Props) {
  const [raw, set] = useState("");
  const book = ledger(p);
  return (
    <details className="timeAdvice transferBox mt">
      <summary>रोज़ की बही, GST और बैंक मिलान</summary>
      <div className="buildStack">
        <b>साइट पर पैसे आए और गए · बाकी {rs(book.at(-1)?.balance ?? 0)}</b>
        {book.map((r, i) => (
          <small key={i}>
            {r.date} · {r.label} · {rs(r.value)} · शेष {rs(r.balance)}
          </small>
        ))}
        <details>
          <summary>डेबिट और क्रेडिट की बही</summary>
          {journal(p).map((r, i) => (
            <p key={i}>
              {r.date} · डेबिट {r.debit} · क्रेडिट {r.credit} · {rs(r.amount)}
            </p>
          ))}
        </details>
        <b>बिक्री के बिल में शामिल GST</b>
        {of(p, "invoice").map((r) => {
          const x = gst(r.amount, r.gst ?? 0, r.interstate);
          return (
            <small key={r.id}>
              {r.date} · {r.name} ·{" "}
              {r.gst === undefined
                ? "दर नहीं भरी"
                : r.gst +
                  "% · मूल " +
                  rs(x.base) +
                  " · CGST " +
                  rs(x.cgst) +
                  " · SGST " +
                  rs(x.sgst) +
                  " · IGST " +
                  rs(x.igst)}
            </small>
          );
        })}
        <small>
          यह टैक्स रिटर्न नहीं है। बैंक की तारीख, रकम और चाहें तो रेफरेंस लिखें। भुगतान के लिए
          माइनस लगाएँ। नकद एंट्री भी मिल सकती है।
        </small>
        <label className="field">
          बैंक की लाइनें
          <textarea
            maxLength={20000}
            placeholder={today() + ",1500,UPI123"}
            value={raw}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {reconcile(p, raw).map((x, i) => (
          <small key={i}>
            {i + 1} · {x}
          </small>
        ))}
      </div>
    </details>
  );
}
export function Handover({ p }: Props) {
  const { save, busy } = useApp(),
    h = of(p, "handover").find((x) => x.recipient === p.clientId);
  return (
    <details className="timeAdvice transferBox mt">
      <summary>ग्राहक को मकान सौंपें</summary>
      <form
        className="buildStack"
        key={h?.id}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (confirm("यह जानकारी इस साइट के ग्राहक को दिखेगी। भेजें?"))
            await save({
              projectId: p.id,
              action: "save",
              kind: "handover",
              data: {
                date: today(),
                active: true,
                name: f.get("name"),
                notes: f.get("notes"),
              },
            });
        }}
      >
        <label className="field">
          क्या सौंपा?
          <input name="name" required maxLength={150} defaultValue={h?.name} />
        </label>
        <label className="field">
          चाबी, गारंटी, मीटर, बाकी काम और संपर्क
          <textarea
            name="notes"
            required
            maxLength={1900}
            defaultValue={h?.notes}
          />
        </label>
        <small>ग्राहक लॉगिन पर दिखेगा। कागज़ ग्राहक की शेयर सेटिंग में अलग चुनें।</small>
        <button className="btn primary" disabled={busy}>
          ग्राहक को दिखाएँ
        </button>
        {h?.active && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              save({
                projectId: p.id,
                action: "save",
                kind: "handover",
                data: { ...h, active: false },
              })
            }
          >
            ग्राहक से छिपाएँ
          </button>
        )}
      </form>
    </details>
  );
}
