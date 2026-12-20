"use client";
import { hindiLevel } from "../../domain/plan";
import { useState, useEffect, type FormEvent } from "react";
import { finalChecks } from "../../domain/release";
import { riseAt } from "../../domain/walls";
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
    if (op === "release") {
      if (
        !file ||
        file.size > 3 * 1024 * 1024 ||
        !file.name.toLowerCase().endsWith(".pdf")
      )
        return show("3 MB तक की हस्ताक्षर वाली PDF चुनें।");
      if (
        !confirm(
          s?.site +
            " · " +
            d.get("drawingRef") +
            " · इसी वर्ज़न को निर्माण की अंतिम मंज़ूरी दें? पहले वाली अंतिम मंज़ूरी की जगह यह रिकॉर्ड लागू होगा।",
        )
      )
        return;
    }
    if (
      op === "review" &&
      d.get("decision") === "Changes" &&
      d.get("drawing") === s?.currentRelease &&
      !confirm("इस नक्शे की निर्माण मंज़ूरी वापस लें?")
    )
      return;
    wait(true);
    const body = {
      op,
      siteId,
      id,
      ...Object.fromEntries(d),
      revision: Number(d.get("revision")),
      quantity: Number(d.get("quantity")),
      units: Number(d.get("units")),
      day: s?.day,
      version: s?.version,
      upload: file?.size ? await toFile(file).catch(() => null) : undefined,
    };
    if (body.upload === null) {
      wait(false);
      return show("फ़ाइल नहीं खुली। फिर चुनें।");
    }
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
        show(
          op === "release" ? "इंजीनियर की अंतिम मंज़ूरी दर्ज हुई ✓" : "सेव हो गया ✓",
        );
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
      <div className="crewBrand">
        <HardHat size={32} /> BuildAI · साइट टीम
      </div>
      {!s ? (
        <form className="panel crewFields" onSubmit={(e) => submit("login", e)}>
          <h1>स्टाफ, सुपरवाइजर और इंजीनियर लॉगिन</h1>
          <p className="crewHelp">ठेकेदार से मिला लॉगिन नंबर और पासवर्ड डालें। पहली बार 24 घंटे के अंदर अपना पासवर्ड बनाएँ।</p>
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
          <a href="/">ठेकेदार का डैशबोर्ड</a>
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
              <section className="panel crewFields">
                <h2>{s.samplePlan ? "नमूना नक्शा · सिर्फ़ देखने के लिए" : "नक्शा अभी सेव नहीं हुआ है"}</h2>
                {s.samplePlan && (
                  <strong>डेमो · {s.samplePlan.brief.width} × {s.samplePlan.brief.depth} फुट · इस पर मंज़ूरी नहीं दे सकते।</strong>
                )}
                <p>ठेकेदार से कहें कि डैशबोर्ड में “{s.site}” खोलें और 2D नक्शा → सेव करें → नक्शा सेव करें दबाएँ। फिर यहाँ ताज़ा करें।</p>
                <button className="btn primary" disabled={busy} onClick={() => submit("view")}>
                  {busy ? "देख रहे हैं…" : "सेव किया नक्शा देखें"}
                </button>
                {s.samplePlan?.floors.map((_, i) => (
                  <div key={i}>
                    <b>नमूना · {hindiLevel(i)}</b>
                    <PlanDrawing model={s.samplePlan!} floor={i} hi />
                  </div>
                ))}
              </section>
            ) : (
              s.drawings.map((d) => {
                const checks = finalChecks(d.model);
                const released = s.currentRelease === d.id;
                return (
                  <section className="panel crewFields" key={d.id}>
                    <form
                      className="crewFields"
                      onSubmit={(e) => submit("review", e)}
                    >
                      <h2>
                        {d.name}
                        {d.kind === "design" ? " · v" + d.revision : ""}
                        {d.chosen && " · ग्राहक की पसंद"}
                        {released && (
                          <p className="releaseState">
                            {s.demo ? "डेमो · " : ""}निर्माण की अंतिम मंज़ूरी दर्ज है
                          </p>
                        )}
                      </h2>
                      {d.model.floors.map((_, i) => (
                        <div key={i}>
                          <b>
                            {hindiLevel(i)} ·{" "}
                            {riseAt(d.model, i)} फुट
                          </b>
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
                        शुरुआती राय
                        <select name="decision">
                          <option value="Changes">
                            {released
                              ? "मंज़ूरी वापस लें और बदलाव माँगें"
                              : "बदलाव चाहिए"}
                          </option>
                          {!released && (
                            <option value="Approved">प्रस्ताव ठीक है</option>
                          )}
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
                        {released ? "मंज़ूरी वापस लें" : "राय दर्ज करें"}
                      </button>
                    </form>
                    {!released && (
                      <details className="finalReview">
                        <summary>निर्माण की अंतिम मंज़ूरी</summary>
                        {s.demo && (
                          <p>डेमो में केवल नमूना जानकारी और नमूना PDF डालें।</p>
                        )}
                        {checks.blocked.length ? (
                          <>
                            <b>पहले ये बदलाव करवाएँ</b>
                            <ul>
                              {checks.blocked.map((x) => (
                                <li key={x}>{x}</li>
                              ))}
                            </ul>
                          </>
                        ) : (
                          <form
                            className="crewFields"
                            key={s.version}
                            onSubmit={(e) => submit("release", e)}
                          >
                            <input type="hidden" name="drawing" value={d.id} />
                            <input
                              type="hidden"
                              name="revision"
                              value={d.revision}
                            />
                            <input
                              type="hidden"
                              name="decision"
                              value="Approved"
                            />
                            <p>
                              {d.model.brief.site?.rules.authority} ·{" "}
                              {d.model.brief.site?.rules.source} ·{" "}
                              {d.model.brief.site?.rules.date}
                            </p>
                            {checks.pending.length > 0 && (
                              <strong>
                                इनकी जाँच ऐप में नहीं हुई है। हस्ताक्षर वाली रिपोर्ट में
                                पुष्टि करें या लागू न होने का कारण दें।{" "}
                                {checks.pending.join(" · ")}
                              </strong>
                            )}
                            <label>
                              इंजीनियर का पंजीकरण नंबर
                              <input
                                required
                                minLength={3}
                                maxLength={90}
                                name="registration"
                              />
                            </label>
                            <label>
                              हस्ताक्षर वाली ड्रॉइंग का नंबर और वर्ज़न
                              <input
                                required
                                minLength={3}
                                maxLength={120}
                                name="drawingRef"
                              />
                            </label>
                            <label>
                              स्थानीय अनुमति का नंबर या छूट का आधार
                              <input
                                required
                                minLength={3}
                                maxLength={160}
                                name="permit"
                              />
                            </label>
                            <label>
                              जाँच की रिपोर्ट और शर्तें
                              <textarea
                                required
                                name="notes"
                                minLength={3}
                                maxLength={450}
                              />
                            </label>
                            <label>
                              हस्ताक्षर वाली ड्रॉइंग और रिपोर्ट · एक PDF, 3 MB तक
                              <input
                                name="photo"
                                type="file"
                                required
                                accept="application/pdf"
                              />
                            </label>
                            {Object.entries({
                              measured: "साइट के माप, सीमा और ऊँचाई मिलाई।",
                              structure: "नींव, ढाँचा, सीढ़ी और छत की ड्रॉइंग जाँची।",
                              services: "पानी, निकासी और बिजली की योजना जाँची।",
                              local:
                                "स्थानीय नियम, अनुमति और बाकी जाँचों की पुष्टि की।",
                              signed:
                                "मैं नियुक्त इंजीनियर हूँ। मैंने इसी वर्ज़न के कागज़ पर हस्ताक्षर किए हैं।",
                            }).map(([name, label]) => (
                              <label key={name} className="attest">
                                <input
                                  required
                                  type="checkbox"
                                  name={name}
                                  value="yes"
                                />
                                {label}
                              </label>
                            ))}
                            <small>
                              ऐप पूरी जाँच और हस्ताक्षर का रिकॉर्ड रखता है। पंजीकरण,
                              अनुमति या हस्ताक्षर की असलियत की जाँच अलग से करें।
                            </small>
                            <button className="btn primary" disabled={busy}>
                              अंतिम मंज़ूरी दर्ज करें
                            </button>
                          </form>
                        )}
                      </details>
                    )}
                  </section>
                );
              })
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
