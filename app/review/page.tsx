"use client";
import { hindiLevel } from "../../domain/plan";
import { useState, useEffect } from "react";
import { type ReviewData, themes, roomKey } from "../../domain/scope";
import { rupees as rs } from "../../domain/model";
import { roomName } from "../../domain/plan";
import dynamic from "next/dynamic";
import { Logo } from "../../components/ui";
const loading = () => <div className="loader" role="status" aria-label="खुल रहा है" />;
const PlanDrawing = dynamic(() => import("../../components/PlanDrawing"), { loading });
const Client3D = dynamic(() => import("../../components/Customer3D"), { loading });
const Facade = dynamic(() => import("../../components/Facades").then(m => m.Facade), { loading });
async function request(reply?: object): Promise<ReviewData> {
  const res = await fetch("/api/review", {
    method: "POST",
    credentials: "omit",
    headers: { "content-type": "application/json", "x-buildai": "1" },
    body: JSON.stringify({ key: location.hash.slice(1), reply }),
  });
  if (!res.ok) throw Error();
  return res.json();
}
export default function Review() {
  const [d, set] = useState<ReviewData>(),
    [error, fail] = useState(false),
    [hi, lang] = useState(true),
    [floor, F] = useState(0),
    [mode, tab] = useState(0),
    [busy, wait] = useState(false);
  const l = (en: string, h: string) => (hi ? h : en);
  useEffect(() => {
    if (!/^#[a-f0-9]{64}$/.test(location.hash)) fail(true);
    else request()
      .then(set)
      .catch(() => fail(true));
    const reset = () => location.reload();
    window.addEventListener("hashchange", reset);
    return () => window.removeEventListener("hashchange", reset);
  }, []);
  return (
    <div className="delivery clientPage">
      <div className="buildRow">
        <Logo />
        <button className="btn" onClick={() => lang(!hi)}>
          {hi ? "English" : "हिंदी"}
        </button>
      </div>
      {error ? (
        <p role="alert">
          {l(
            "The link is unavailable, expired, or was updated. Reload or request a fresh link.",
            "लिंक नहीं खुला, समय पूरा हुआ या जवाब दर्ज हो चुका है। पेज फिर खोलें या नया लिंक लें।",
          )}
        </p>
      ) : !d ? (
        <p>…</p>
      ) : (
        <>
          <section className="panel buildCard">
            <div className="buildRow">
              <h1>{d.name}</h1>
              <b>v{d.revision}</b>
            </div>
            <p>
              {l("Progress at sharing", "साझा करते समय प्रगति")} · {d.progress}%
            </p>
            {d.estimate !== undefined && (
              <div className="buildRow">
                <strong>
                  {l("Preliminary design cost", "शुरुआती अनुमान")} {rs(d.estimate)}
                </strong>
                <span>
                  {l("Paid", "भुगतान")} {rs(d.paid ?? 0)}
                </span>
              </div>
            )}
            <div className="buildMini">
              {["2D", "3D", l("Elevation", "बाहरी डिज़ाइन")].map((s, i) => (
                <button
                  key={i}
                  aria-pressed={mode === i}
                  onClick={() => tab(i)}
                >
                  {s}
                </button>
              ))}
            </div>
            {mode !== 2 && (
              <select
                aria-label="Floor"
                value={floor}
                onChange={(e) => F(+e.target.value)}
              >
                {d.model.floors.map((_, i) => (
                  <option key={i} value={i}>
                    {i ? l("Floor " + i, hindiLevel(i)) : l("Ground", "नीचे की मंज़िल")}
                  </option>
                ))}
              </select>
            )}
            {mode === 0 ? (
              <div className="clientPlan">
                <PlanDrawing model={d.model} floor={floor} hi={hi} />
              </div>
            ) : mode === 1 ? (
              <Client3D d={d} f={floor} level={F} hi={hi} />
            ) : (
              <Facade model={d.model} style={d.finish} />
            )}
            <details>
              <summary>{l("Room finishes", "कमरे की फ़िनिश")}</summary>
              {d.model.floors[floor].map((r) => (
                <div className="buildLine" key={r.id}>
                  {roomName(r, hi)}{" "}
                  <small>
                    {
                      themes[d.rooms[roomKey(floor, r.id)] ?? d.finish].detail[
                        hi ? 1 : 0
                      ]
                    }
                  </small>
                </div>
              ))}
            </details>
            <p>
              {l(
                "Concept for review only. Professional verification is required before construction.",
                "यह राय के लिए शुरुआती डिज़ाइन है। निर्माण से पहले विशेषज्ञ से जाँच ज़रूरी है।",
              )}
            </p>
          </section>
          {d.status === "Waiting" ? (
            <form
              className="panel buildCard"
              onSubmit={async (e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const status = (
                  (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
                )?.value;
                if (
                  !status ||
                  !confirm(
                    l(
                      "Submit your decision once for this version?",
                      "इस वर्ज़न पर एक बार ही जवाब दे सकते हैं। भेजें?",
                    ),
                  )
                )
                  return;
                wait(true);
                try {
                  set(
                    await request({
                      status,
                      signed: data.get("signed"),
                      notes: data.get("notes"),
                    }),
                  );
                } catch {
                  fail(true);
                } finally {
                  wait(false);
                }
              }}
            >
              <h2>{l("Review this version", "इस वर्ज़न पर राय दें")}</h2>
              <label className="field">
                {l("Your name", "आपका नाम")}
                <input
                  required
                  name="signed"
                  maxLength={120}
                  pattern=".*\S.*"
                />
              </label>
              <label className="field">
                {l("Comment", "टिप्पणी")}
                <textarea name="notes" maxLength={1000} />
              </label>
              <div className="actions">
                <button className="btn" disabled={busy} value="Changes">
                  {l("Request changes", "बदलाव चाहिए")}
                </button>
                <button
                  className="btn primary"
                  value="Approved"
                  disabled={busy}
                >
                  {l("Approve concept", "डिज़ाइन मंज़ूर")}
                </button>
              </div>
            </form>
          ) : (
            <section className="panel buildCard">
              <h2>
                {d.status === "Approved"
                  ? l("Concept approved", "डिज़ाइन मंज़ूर")
                  : l("Changes requested", "बदलाव का अनुरोध दर्ज")}
              </h2>
            </section>
          )}
        </>
      )}
    </div>
  );
}
