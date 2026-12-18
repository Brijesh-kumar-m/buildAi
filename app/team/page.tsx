"use client";
import { useState, useEffect, type FormEvent } from "react";
import PlanDrawing from "../../components/PlanDrawing";
import { HardHat, RefreshCw } from "lucide-react";
import { toFile } from "../../domain/photo";
import { teamMessage, teamRequest } from "../../domain/team";
import type { crewView } from "../../server/db";
type View = ReturnType<typeof crewView>;
const names: Record<string, string> = {
  "In progress": "चल रहा है",
  Pending: "बाकी",
  Blocked: "रुका हुआ",
  Completed: "पूरा हुआ",
  Present: "हाज़िर",
  "Half day": "आधी दिहाड़ी",
  Absent: "नहीं आए",
};
export default function Team() {
  const [s, set] = useState<View>(),
    [busy, wait] = useState(true),
    [tab, pick] = useState("काम"),
    [msg, show] = useState(""),
    [newPass, ask] = useState(false);
  useEffect(() => {
    teamRequest<View>("team", { op: "view" })
      .then(set)
      .catch(() => {})
      .finally(() => wait(false));
  }, []);
  async function submit(
    op: string,
    e?: FormEvent<HTMLFormElement>,
    id?: string,
    siteId = s?.siteId,
  ) {
    e?.preventDefault();
    if (busy) return;
    const form = e?.currentTarget;
    const d = form ? new FormData(form) : new FormData();
    const file = d.get("photo") as File | null;
    d.delete("photo");
    const body = {
      op,
      siteId,
      id,
      ...Object.fromEntries(d),
      quantity: Number(d.get("quantity")),
      units: Number(d.get("units")),
      day: s?.day,
      version: s?.version,
      upload: file?.size ? await toFile(file).catch(() => null) : undefined,
    };
    if (body.upload === null) return show("छोटी और साफ़ फ़ोटो चुनें।");
    wait(true);
    show("");
    try {
      if (op === "logout" || op === "login") {
        await teamRequest("team", body);
        ask(false);
        pick("काम");
        form?.reset();
        if (op === "logout") {
          set(undefined);
          return;
        }
      }
      set(
        await teamRequest<View>("team", op === "login" ? { op: "view" } : body),
      );
      if (!["view", "login"].includes(op)) {
        form?.reset();
        show("सेव हो गया ✓");
      }
    } catch (e) {
      if ((e as Error).message === "AUTH") set(undefined);
      if ((e as Error).message === "NEW_PASSWORD") ask(true);
      show(teamMessage(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="crewPage">
      <header>
        <HardHat size={32} /> BuildAI · साइट टीम
      </header>
      {!s ? (
        <form className="panel crewFields" onSubmit={(e) => submit("login", e)}>
          <h1>स्टाफ, सुपरवाइजर और इंजीनियर लॉगिन</h1>
          <label>
            लॉगिन नंबर
            <input
              autoComplete="username"
              name="login"
              autoCapitalize="none"
              required
            />
          </label>
          <label>
            पासवर्ड
            <input
              autoComplete="current-password"
              type="password"
              name="password"
              required
            />
          </label>
          {newPass && (
            <label>
              अपना नया पासवर्ड · कम से कम 8 अक्षर
              <input
                autoComplete="new-password"
                name="next"
                type="password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
          )}
          <button disabled={busy} className="btn primary">
            {newPass ? "पासवर्ड बनाएँ और खोलें" : "लॉगिन करें"}
          </button>
          <a href="/">मालिक का डैशबोर्ड</a>
        </form>
      ) : (
        <section key={s.siteId}>
          <div className="panel crewFields">
            <h1>{s.site}</h1>
            {s.sites.length > 1 && (
              <label>
                साइट बदलें
                <select
                  disabled={busy}
                  value={s.siteId}
                  onChange={(e) =>
                    void submit("view", undefined, undefined, e.target.value)
                  }
                >
                  {s.sites.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <strong>
              {s.name} ·{" "}
              {s.engineer ? "इंजीनियर" : s.supervisor ? "सुपरवाइजर" : "स्टाफ"} ·{" "}
              {s.day}
            </strong>
            <div className="crewButtons">
              <button disabled={busy} onClick={() => submit("view")}>
                <RefreshCw size={16} />
                ताज़ा करें
              </button>
              <button disabled={busy} onClick={() => submit("logout")}>
                लॉगआउट
              </button>
            </div>
            <div className="crewButtons">
              {(s.engineer
                ? []
                : s.supervisor
                  ? ["काम", "फ़ोटो या दिक्कत", "हाज़िरी", "सामान"]
                  : ["काम", "फ़ोटो या दिक्कत"]
              ).map((x) => (
                <button
                  key={x}
                  disabled={busy}
                  aria-pressed={tab === x}
                  onClick={() => {
                    pick(x);
                    show("");
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          {s.engineer &&
            (!s.drawings.length ? (
              <p>अभी कोई नक्शा सेव नहीं है।</p>
            ) : (
              s.drawings.map((d) => (
                <form
                  className="panel crewFields"
                  key={d.id}
                  onSubmit={(e) => submit("review", e)}
                >
                  <h2>
                    {d.name} · v{d.revision}
                  </h2>
                  {d.model.floors.map((_, i) => (
                    <div key={i}>
                      <b>मंज़िल {i + 1}</b>
                      <PlanDrawing model={d.model} floor={i} hi />
                    </div>
                  ))}
                  {d.last && (
                    <b>
                      पिछला फ़ैसला ·{" "}
                      {d.last === "Approved" ? "मंज़ूर" : "बदलाव चाहिए"}
                    </b>
                  )}
                  <input type="hidden" name="drawing" value={d.id} />
                  <label>
                    तकनीकी जाँच
                    <select name="decision">
                      <option value="Changes">बदलाव चाहिए</option>
                      <option value="Approved">मंज़ूर</option>
                    </select>
                  </label>
                  <label>
                    जाँच में क्या मिला?
                    <textarea
                      required
                      name="notes"
                      minLength={3}
                      maxLength={450}
                    />
                  </label>
                  <small>
                    यह आंतरिक राय है। सरकारी अनुमति और स्ट्रक्चर की जाँच अलग हैं।
                  </small>
                  <button className="btn primary" disabled={busy}>
                    फ़ैसला दर्ज करें
                  </button>
                </form>
              ))
            ))}
          {!s.engineer &&
            tab === "काम" &&
            (!s.tasks.length ? (
              <p>अभी कोई काम नहीं मिला।</p>
            ) : (
              s.tasks.map((t) => (
                <form
                  className="panel crewFields"
                  key={t.id + t.status}
                  onSubmit={(e) => submit("task", e, t.id)}
                >
                  <strong>{t.name}</strong>
                  <small>
                    {names[t.status]} · {t.due}
                  </small>
                  {t.status !== "Completed" && (
                    <>
                      <select
                        aria-label="काम की स्थिति"
                        name="status"
                        defaultValue={
                          t.status === "Blocked" ? t.status : "In progress"
                        }
                      >
                        {["In progress", "Blocked", "Completed"].map((x) => (
                          <option key={x} value={x}>
                            {names[x]}
                          </option>
                        ))}
                      </select>
                      <button className="btn" disabled={busy}>
                        काम अपडेट करें
                      </button>
                    </>
                  )}
                </form>
              ))
            ))}
          {tab === "फ़ोटो या दिक्कत" && (
            <form
              className="panel crewFields"
              onSubmit={(e) => submit("note", e)}
            >
              <select name="topic" aria-label="जानकारी">
                <option value="work">आज का काम</option>
                <option value="issue">दिक्कत</option>
                <option value="safety">सुरक्षा</option>
              </select>
              <label>
                क्या हुआ?
                <input name="name" required maxLength={160} />
              </label>
              <label>
                फ़ोटो जोड़ें
                <input name="photo" type="file" accept="image/*" />
              </label>
              <button className="btn primary" disabled={busy}>
                डायरी में सेव करें
              </button>
            </form>
          )}
          {tab === "हाज़िरी" &&
            s.supervisor &&
            (!s.workers.length ? (
              <p>पहले मालिक से लेबर के नाम जुड़वाएँ।</p>
            ) : (
              s.workers.map((w) => (
                <form
                  key={w.id}
                  className="panel crewFields"
                  onSubmit={(e) => submit("mark", e, w.id)}
                >
                  <b>{w.name}</b>
                  {w.mark ? (
                    names[w.mark]
                  ) : (
                    <>
                      <select name="status" aria-label="हाज़िरी">
                        {["Present", "Half day", "Absent"].map((x) => (
                          <option value={x} key={x}>
                            {names[x]}
                          </option>
                        ))}
                      </select>
                      {w.piece && (
                        <label>
                          कितना काम हुआ?
                          <input
                            type="number"
                            name="units"
                            min="0"
                            step=".001"
                          />
                        </label>
                      )}
                      <button className="btn" disabled={busy}>
                        हाज़िरी लगाएँ
                      </button>
                    </>
                  )}
                </form>
              ))
            ))}
          {tab === "सामान" &&
            s.supervisor &&
            (!s.stock.length ? (
              <p>पहले मालिक से सामान की सूची जुड़वाएँ।</p>
            ) : (
              <form
                className="panel crewFields"
                onSubmit={(e) => submit("stock", e)}
              >
                <label>
                  सामान
                  <select name="id">
                    {s.stock.map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.name} · {m.left} {m.unit} बाकी
                      </option>
                    ))}
                  </select>
                </label>
                <select name="type" aria-label="एंट्री">
                  <option value="Add stock">सामान आया</option>
                  <option value="Consumption">इस्तेमाल हुआ</option>
                </select>
                <label>
                  कितना?
                  <input
                    type="number"
                    name="quantity"
                    required
                    min=".001"
                    step=".001"
                  />
                </label>
                <small>सिर्फ़ स्टॉक बदलेगा। खरीद का खर्च मालिक अलग दर्ज करें।</small>
                <button className="btn primary" disabled={busy}>
                  स्टॉक सेव करें
                </button>
              </form>
            ))}
        </section>
      )}
      {msg && (
        <p className="crewMsg" role="status">
          {msg}
        </p>
      )}
    </main>
  );
}
