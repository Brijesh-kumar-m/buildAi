import { journal } from "../domain/office";
import { useState } from "react";
import { of, rupees as rs, today, type Project } from "../domain/model";
import {
  commands,
  productivity,
  ledger,
  reconcile,
  gst,
} from "../domain/office";
import { VoiceEntry } from "./VoiceEntry";
import { useApp } from "./ui";

type Props = { p: Project };
export function Speak({ p }: Props) {
  const { save, busy, hi, v } = useApp(),
    [text, set] = useState(""),
    [done, show] = useState(false);
  const entries = commands(p, text);
  const update = (s: string) => {
    set(s);
    show(false);
    return !!commands(p, s).length;
  };
  return (
    <details className="timeAdvice transferBox mt">
      <summary>बोलकर कई एंट्री करें</summary>
      <div className="buildStack">
        <small>आज की नकद रकम और दिहाड़ी की हाज़िरी। हर काम के बीच ‘और’ बोलें।</small>
        <VoiceEntry hi={hi} example="500 खर्च और 2000 मिले" apply={update} />
        <label className="field">
          बोलें या लिखें
          <textarea
            value={text}
            maxLength={500}
            placeholder="500 खर्च और 2000 मिले"
            onChange={(e) => update(e.target.value)}
          />
        </label>
        {entries.map((x, i) => (
          <b key={i}>
            {x.label} · {x.status ? v(x.status) : rs(x.amount!)}
          </b>
        ))}
        {text && !entries.length && (
          <small>हर काम की रकम या नाम साफ़ लिखें। अभी कुछ सेव नहीं हुआ।</small>
        )}
        {done && <b>सेव हुआ ✓</b>}
        <button
          className="btn primary"
          disabled={busy || !entries.length}
          onClick={async () => {
            if (
              confirm(p.name + " · " + entries.length + " एंट्री जाँच लीं?") &&
              (await save({
                projectId: p.id,
                action: "voiceBatch",
                data: { entries },
              }))
            ) {
              set("");
              show(true);
            }
          }}
        >
          जाँचकर सभी सेव करें
        </button>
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
