import { ReminderPractice, SetupGuide } from "./ReminderPractice";
import { useState, useEffect } from "react";
import { Users, MessageCircleCheck } from "lucide-react";
import { activeRelease } from "../domain/release";
import { useApp } from "./ui";
import { teamRequest, teamMessage } from "../domain/team";
import { rupees, of } from "../domain/model";
type Team = {
  members: {
    id: string;
    name: string;
    login: string;
    role: string;
    initial: number;
    project: string;
    sites: string[];
  }[];
  pass?: string;
  login?: string;
};
type Alerts = {
  enabled: boolean;
  ready: boolean;
  phone: string;
  amount: number;
  cycle: string;
  held: boolean;
  history: { status: string; amount: number; day: string }[];
};
export function OfficeTools() {
  const { state, l, go } = useApp(),
    sites = state.projects.filter(
      (p) => !p.archived && p.status !== "Cancelled",
    );
  const [tab, set] = useState(""),
    [site, pick] = useState(""),
    [team, show] = useState<Team>(),
    [busy, wait] = useState(false),
    [err, fail] = useState("");
  const current = sites.find((p) => p.id === site) ?? sites[0];
  async function update(q: object) {
    wait(true);
    fail("");
    try {
      show(await teamRequest<Team>("team-admin", q));
    } catch (e) {
      fail(teamMessage(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel crewOffice">
      <div className="crewButtons">
        {["team", "alert"].map((k, i) => (
          <button
            key={k}
            disabled={busy}
            aria-expanded={tab === k}
            onClick={() => {
              const next = tab === k ? "" : k;
              set(next);
              fail("");
              show(undefined);
              if (next === "team") void update({ op: "list" });
            }}
          >
            {i ? <MessageCircleCheck /> : <Users />}
            {i
              ? l("WhatsApp reminders", "WhatsApp रिमाइंडर")
              : l("My team", "मेरी टीम")}
          </button>
        ))}
      </div>
      {state.user.demo && (
        <div className="demoSafety">
          <span>
            {l(
              "Temporary demo · Use sample data only.",
              "डेमो का डेटा मिट सकता है। असली जानकारी न डालें।",
            )}
          </span>
          <a className="textlink" download href="/api/export">
            {l("Save records ZIP", "हिसाब की ZIP रखें")}
          </a>
        </div>
      )}
      {tab && (
        <div className="crewFields">
          {current ? (
            <label>
              साइट
              <select
                value={current.id}
                onChange={(e) => {
                  pick(e.target.value);
                  fail("");
                  if (team) show({ members: team.members });
                }}
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>पहले साइट बनाएँ।</p>
          )}
          {tab === "team" && (
            <>
              <a className="textlink" href="/team">
                इंजीनियर, स्टाफ और सुपरवाइजर लॉगिन खोलें ↗
              </a>
              {current && (
                <div className="crewHelp">
                  <strong>इंजीनियर को नक्शा कैसे दिखाएँ?</strong>
                  <p>नीचे नाम भरें, ज़िम्मेदारी में इंजीनियर चुनें और लॉगिन बनाएँ। पहले नंबर और पासवर्ड लिख लें। फिर इसी साइट का 2D नक्शा सेव करें।</p>
                  <button className="btn" type="button" onClick={() => go("plan", current.id)}>
                    {current.name} · 2D नक्शा खोलें
                  </button>
                </div>
              )}
              <small>
                स्टाफ को अपने नाम और बिना नाम वाले काम दिखेंगे। काम देते समय यही नाम
                लिखें। सुपरवाइजर सभी काम, हाज़िरी और सामान भी देखेंगे। दोनों फ़ोटो और
                दिक्कत दर्ज कर सकते हैं।
              </small>
              {current && (
                <form
                  className="crewFields"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    void update({
                      op: "create",
                      project: current.id,
                      ...Object.fromEntries(new FormData(form)),
                    });
                  }}
                >
                  <label>
                    पूरा नाम
                    <input name="name" required minLength={2} maxLength={70} />
                  </label>
                  <label>
                    ज़िम्मेदारी
                    <select name="role">
                      <option value="engineer">इंजीनियर</option>
                      <option value="staff">स्टाफ</option>
                      <option value="supervisor">सुपरवाइजर</option>
                    </select>
                  </label>
                  <button className="btn primary" disabled={busy}>
                    लॉगिन बनाएँ
                  </button>
                </form>
              )}
              {team?.pass && (
                <div role="status" className="crewTicket">
                  सिर्फ़ इस सदस्य को निजी तौर पर दें।
                  <br />
                  {location.origin}/team
                  <br />
                  लॉगिन नंबर <b>{team.login}</b>
                  <br />
                  पहला पासवर्ड <b>{team.pass}</b>
                  <br />
                  24 घंटे के अंदर अपना पासवर्ड बनाएँ। बंद करने से पहले लिख लें।
                </div>
              )}
              {current &&
                of(current, "technical").map((t) => (
                  <article key={t.id}>
                    <b>
                      {
                        [...of(current, "design"), ...of(current, "plan")].find(
                          (d) => d.id === t.drawing,
                        )?.name
                      }{" "}
                      ·{" "}
                      {t.release
                        ? (t.release.demo ? "डेमो · " : "") +
                          (activeRelease(current)?.id === t.id
                            ? "निर्माण की अंतिम मंज़ूरी"
                            : "पुरानी निर्माण मंज़ूरी")
                        : t.decision === "Approved"
                          ? "शुरुआती राय · ठीक है"
                          : "बदलाव चाहिए"}
                    </b>
                    <p>
                      {t.name} · {t.date} · {t.notes}
                    </p>
                    {t.release && (
                      <p>
                        पंजीकरण {t.release.registration} · ड्रॉइंग{" "}
                        {t.release.drawingRef} · अनुमति या छूट {t.release.permit}{" "}
                        ·{" "}
                        <a
                          href={"/api/file/" + t.file?.id}
                          target="_blank"
                          rel="noreferrer"
                        >
                          PDF देखें
                        </a>
                      </p>
                    )}
                  </article>
                ))}
              {team?.members.map((m) => (
                <article key={m.id}>
                  <b>
                    {m.name} ·{" "}
                    {m.role === "engineer"
                      ? "इंजीनियर"
                      : m.role === "staff"
                        ? "स्टाफ"
                        : "सुपरवाइजर"}
                  </b>
                  <p>
                    {state.projects.find((s) => s.id === m.project)?.name} ·{" "}
                    {m.login} · {m.initial ? "पहला लॉगिन बाकी" : "चालू"}
                  </p>
                  {m.role === "supervisor" && (
                    <details>
                      <summary>साइट चुनें ({m.sites.length})</summary>
                      <form
                        key={m.sites.join()}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const sites = new FormData(e.currentTarget).getAll(
                            "sites",
                          );
                          if (!sites.length) return fail("एक साइट चुनें");
                          void update({ op: "assign", id: m.id, sites });
                        }}
                      >
                        {sites.map((s) => (
                          <label className="supplyCheck" key={s.id}>
                            <input
                              type="checkbox"
                              name="sites"
                              defaultChecked={m.sites.includes(s.id)}
                              value={s.id}
                            />
                            {s.name}
                          </label>
                        ))}
                        <button disabled={busy} className="btn">
                          साइट सेव करें
                        </button>
                      </form>
                    </details>
                  )}
                  <div className="crewButtons">
                    {["reset", "revoke"].map((k) => (
                      <button
                        key={k}
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              m.name +
                                (k === "reset"
                                  ? " का पुराना पासवर्ड बदलें?"
                                  : " का लॉगिन बंद करें?"),
                            )
                          )
                            void update({ op: k, id: m.id });
                        }}
                      >
                        {k === "reset" ? "नया पासवर्ड" : "पहुँच बंद करें"}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </>
          )}
          {tab === "alert" && current && (
            <Reminders
              key={current.id + state.version}
              project={current.id}
              client={current.clientId}
            />
          )}
          {err && <p role="alert">{err}</p>}
        </div>
      )}
    </section>
  );
}
function Reminders({ project, client }: { project: string; client: string }) {
  const { state } = useApp();
  const [data, set] = useState<Alerts>(),
    [err, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let ok = true;
    teamRequest<Alerts>("reminders", { project })
      .then((x) => {
        if (ok) set(x);
      })
      .catch((e) => fail(teamMessage(e)));
    return () => {
      ok = false;
    };
  }, [project]);
  const labels: Record<string, string> = {
    accepted: "WhatsApp ने स्वीकार किया",
    failed: "नहीं भेजा गया",
    checking: "स्थिति जाँचें",
    unknown: "स्थिति जाँचें",
  };
  return (
    <>
      {data && (
        <form
          className="crewFields"
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            fail("");
            try {
              set(
                await teamRequest<Alerts>("reminders", {
                  project,
                  client,
                  phone: data.phone,
                  enabled: !data.enabled,
                  consent: !data.enabled,
                }),
              );
            } catch (e) {
              fail(teamMessage(e));
            } finally {
              wait(false);
            }
          }}
        >
          <strong>
            {data.phone
              ? "+" + data.phone
              : state.user.demo
                ? "डेमो"
                : "ग्राहक का सही मोबाइल नंबर जोड़ें"}{" "}
            · {data.enabled && data.ready ? "चालू" : "बंद"}
          </strong>
          <div className="crewTicket">
            आज तक के बिलों में बाकी <b>{rupees(data.amount)}</b>
            <br />
            मिली रकम और एडवांस घटाकर।
          </div>
          <small>
            बिल की आखिरी तारीख आने पर सुबह 10 से शाम 6 के बीच रिमाइंडर जाएगा। एक
            तारीख के लिए एक बार, दो संदेशों में कम से कम 7 दिन का अंतर। भुगतान मिलते ही
            हिसाब दर्ज करें।
          </small>
          {!data.ready && (
            <p>
              अभी संदेश नहीं जाएँगे।{" "}
              {state.user.demo
                ? "यहाँ केवल अभ्यास कर सकते हैं।"
                : "पहले WhatsApp Business सेटअप पूरा करें।"}
            </p>
          )}
          {!data.enabled && data.ready && data.phone && (
            <label className="crewCheck">
              <input type="checkbox" required />
              ग्राहक ने इस नंबर पर WhatsApp पेमेंट रिमाइंडर की अनुमति दी है।
            </label>
          )}
          {(data.enabled || (data.ready && data.phone)) && (
            <button className="btn primary" disabled={busy}>
              {data.enabled ? "रिमाइंडर बंद करें" : "रिमाइंडर चालू करें"}
            </button>
          )}
          {data.history.map((h) => (
            <small key={h.day}>
              {h.day} · {rupees(h.amount)} · {labels[h.status]}
            </small>
          ))}
        </form>
      )}
      {data && state.user.demo && <ReminderPractice {...data} />}
      {data && <SetupGuide />}
      {err && <p role="alert">{err}</p>}
    </>
  );
}
