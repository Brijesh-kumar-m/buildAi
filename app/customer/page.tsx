"use client";
import { hindiLevel } from "../../domain/plan";
import { useState, useEffect, useRef } from "react";
import { House, LogOut, RefreshCw, Files, KeyRound } from "lucide-react";
import { Logo } from "../../components/ui";
import { roomKey } from "../../domain/scope";
import { PrayerNote } from "../../components/PrayerNote";
import { prayerConflict, roomName } from "../../domain/plan";
import { rupees as rs } from "../../domain/model";
import { customerAPI as api, type CustomerView } from "../../domain/customer";
import dynamic from "next/dynamic";
import { modelLoader } from "../../components/ModelLoader";
const loading = () => (
  <div className="loader" role="status" aria-label="खुल रहा है" />
);
const PlanOptions = dynamic(
  () => import("../../components/PlanOptions").then((m) => m.PlanOptions),
  { loading },
);
const ShareCard = dynamic(
  () => import("../../components/Business").then((m) => m.ShareCard),
  { loading },
);
const Thread = dynamic(
  () => import("../../components/CustomerAccess").then((m) => m.Thread),
  { loading },
);
const { Model: Customer3D, start: start3D } = modelLoader(
  () => import("../../components/Customer3D"),
);
const PlanDrawing = dynamic(() => import("../../components/PlanDrawing"), {
  loading,
});
const RateWork = dynamic(
  () => import("../../components/Portfolio").then((m) => m.RateWork),
  { loading },
);
const Facade = dynamic(
  () => import("../../components/Facades").then((m) => m.Facade),
  { loading },
);
const Interior = dynamic(
  () => import("../../components/Facades").then((m) => m.Interior),
  { loading },
);
export default function Customer() {
  const [hi, lang] = useState(true),
    [id, setID] = useState(""),
    [code, setCode] = useState(""),
    [data, set] = useState<CustomerView>(),
    [busy, wait] = useState(true),
    [error, fail] = useState(""),
    [text, write] = useState(""),
    [floor, level] = useState(0),
    [room, select] = useState(0),
    [zoom, scale] = useState(1),
    [tab, choose] = useState(0),
    [choice, pick] = useState("");
  const l = (en: string, h: string) => (hi ? h : en);
  function received(d: CustomerView) {
    if (d.login !== data?.login) write("");
    set(d);
    pick(d.drawing?.id ?? "");
    setCode("");
    setID(d.login);
    level(0);
    select(0);
    choose(0);
  }
  async function refresh() {
    wait(true);
    fail("");
    try {
      received(await api<CustomerView>("home"));
    } catch (e) {
      set(undefined);
      if ((e as Error).message !== "AUTH") fail("SERVER");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!data || busy) return;
    let live = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const next = await api<CustomerView>("home");
        if (live && next.login === data.login) set(next);
      } catch (e) {
        if (live && (e as Error).message === "AUTH") set(undefined);
      }
    }, 30000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [data, busy]);
  const started = useRef(false);
  useEffect(() => {
    const init = () => {
      const match = location.hash.match(/^#([A-F0-9]{10})\.([a-f0-9]{64})$/);
      if (match) {
        set(undefined);
        write("");
        fail("");
        setID(match[1]);
        setCode(match[2]);
        wait(false);
        history.replaceState(null, "", location.pathname);
      } else void refresh();
    };
    if (!started.current) {
      started.current = true;
      init();
    }
    window.addEventListener("hashchange", init);
    return () => window.removeEventListener("hashchange", init);
  }, []);
  async function reply(decision?: "Changes" | "Approved") {
    if (
      decision &&
      !confirm(
        l(
          decision === "Approved"
            ? "Approve " + d?.name + " as the selected 2D and 3D plan?"
            : "Request changes to " + d?.name + "?",
          decision === "Approved"
            ? "विकल्प " +
                letter +
                " · " +
                d?.name +
                " को 2D और 3D दोनों में मंज़ूर करें? फिर दूसरा विकल्प नहीं चुन सकेंगे।"
            : "विकल्प " + letter + " में बदलाव माँगें?",
        ),
      )
    )
      return;
    wait(true);
    fail("");
    try {
      set(
        await api<CustomerView>("reply", {
          text,
          login: data?.login,
          decision,
          drawing: decision ? d?.id : undefined,
          revision: data?.revision,
        }),
      );
      write("");
    } catch (e) {
      const m = (e as Error).message;
      if (m === "AUTH") set(undefined);
      fail(m);
    } finally {
      wait(false);
    }
  }
  const d = data?.options?.find((x) => x.id === choice) ?? data?.drawing,
    letter = "AB"[data?.options?.findIndex((x) => x.id === d?.id) ?? 0],
    m = data?.money,
    rooms = d?.model.floors[floor],
    r = rooms?.[room];
  const errorLine = error && (
    <div className="error" role="alert">
      {error === "LOGIN"
        ? l(
            "Check your ID and password, or request a new setup link.",
            "ग्राहक नंबर और पासवर्ड जाँचें। पहली बार के लिए नया लिंक माँग सकते हैं।",
          )
        : error === "WAIT"
          ? l("Try again in a minute.", "एक मिनट बाद कोशिश करें।")
          : error === "CONFLICT"
            ? l(
                "The drawing or decision changed. Refresh.",
                "नक्शा या जवाब बदल गया है। दोबारा देखें।",
              )
            : l("Please reload and try again.", "पेज फिर खोलकर कोशिश करें।")}
    </div>
  );
  return (
    <div className="customerPage delivery">
      <div className="between">
        <Logo />
        <div className="actions">
          <button className="btn" onClick={() => lang(!hi)}>
            {hi ? "English" : "हिंदी"}
          </button>
          {data && (
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                try {
                  await api("logout", {});
                  set(undefined);
                  write("");
                  fail("");
                } catch {
                  fail("SERVER");
                }
              }}
            >
              <LogOut size={16} />
              {l("Sign out", "बाहर निकलें")}
            </button>
          )}
        </div>
      </div>
      {!data ? (
        <form
          className="customerSign panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget),
              password = String(values.get("password"));
            if (code && password !== values.get("repeat")) return fail("MATCH");
            wait(true);
            fail("");
            try {
              await api(code ? "activate" : "login", {
                login: id.trim().toUpperCase(),
                password,
                code: code || undefined,
              });
              await refresh();
            } catch (e) {
              fail((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <span className="homeMark">
            <KeyRound size={24} />
          </span>
          <h1>
            {code
              ? l("Set up your account", "अपना पासवर्ड बनाएँ")
              : l("Customer sign-in", "ग्राहक लॉगिन")}
          </h1>
          <p>
            {code
              ? l(
                  "Keep this customer ID. Use it with your password next time.",
                  "ग्राहक नंबर लिखकर रख लें। आगे इसी नंबर और पासवर्ड से घर का काम देखेंगे।",
                )
              : l(
                  "See your home, progress and shared paperwork. Open your contractor’s setup link the first time.",
                  "अपने घर का नक्शा, काम और कागज़ देखें। पहली बार ठेकेदार का भेजा लिंक खोलें।",
                )}
          </p>
          <label className="field">
            {l("Customer ID", "ग्राहक नंबर")}
            <input
              autoComplete="username"
              required
              readOnly={!!code}
              value={id}
              maxLength={10}
              onChange={(e) => setID(e.target.value.toUpperCase())}
            />
          </label>
          <label className="field">
            {l("Password", "पासवर्ड")}
            {code && l(" · 8 or more characters", " · कम से कम 8 अक्षर")}
            <input
              name="password"
              type="password"
              autoComplete={code ? "new-password" : "current-password"}
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          {code && (
            <label className="field">
              {l("Repeat password", "फिर से वही पासवर्ड लिखें")}
              <input
                name="repeat"
                type="password"
                autoComplete="new-password"
                required
              />
            </label>
          )}
          {error === "MATCH" ? (
            <p role="alert">
              {l("Passwords do not match", "दोनों पासवर्ड अलग हैं।")}
            </p>
          ) : (
            errorLine
          )}
          <button className="btn primary" disabled={busy}>
            {code
              ? l("Set password", "पासवर्ड बनाएँ")
              : l("Sign in", "घर का काम देखें")}
          </button>
          {code ? (
            <button
              type="button"
              className="textlink"
              onClick={() => {
                setCode("");
                fail("");
              }}
            >
              {l("Already set up? Sign in", "पासवर्ड बना लिया है? लॉगिन करें")}
            </button>
          ) : (
            <small>
              {l(
                "Forgot your password? Ask your contractor for a new setup link.",
                "पासवर्ड भूल गए? ठेकेदार से नया लॉगिन लिंक माँगें।",
              )}
            </small>
          )}
        </form>
      ) : (
        <>
          <section className="homeWelcome">
            <div className="between">
              <span>
                <House size={17} /> {l("Hello", "नमस्ते")}, {data.client}
              </span>
              <button disabled={busy} onClick={refresh}>
                <RefreshCw size={15} /> {l("Refresh", "दोबारा देखें")}
              </button>
            </div>
            <h1>{data.project}</h1>
            <p>
              {l("Contractor", "ठेकेदार")} ·{" "}
              {hi && data.builder === "Manohar Babu"
                ? "मनोहर बाबू"
                : data.builder}
              　 {l("Customer ID", "ग्राहक नंबर")} · {data.login}
            </p>
            <div className="between">
              <b>{l("Work completed", "काम पूरा हुआ")}</b>
              <strong>{data.progress}%</strong>
            </div>
            <progress value={data.progress} max="100" />
            <small>
              {l(
                "This page refreshes every 30 seconds.",
                "यह पेज हर 30 सेकंड में अपने आप अपडेट होता है।",
              )}
            </small>
            {data.handover && (
              <article className="buildStack">
                <h2>मकान की सुपुर्दगी · {data.handover.date}</h2>
                <b>{data.handover.name}</b>
                <p style={{ whiteSpace: "pre-wrap" }}>{data.handover.notes}</p>
                <button
                  className="btn"
                  onClick={() => {
                    const url = URL.createObjectURL(
                      new Blob(
                        [
                          [
                            data.project,
                            data.builder,
                            data.client,
                            data.handover?.date,
                            data.handover?.name,
                            data.handover?.notes,
                            ...data.files.map((x) => x.name),
                          ].join("\n"),
                        ],
                        { type: "text/plain;charset=utf-8" },
                      ),
                    );
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "handover.txt";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  सुपुर्दगी की कॉपी लें
                </button>
              </article>
            )}
          </section>
          {data.referral && <ShareCard {...data.referral} hi={hi} />}
          {m && (
            <section className="panel customerSection">
              <h2>{l("Payments", "पैसे का हिसाब")}</h2>
              <div className="homeMoney">
                {[
                  l("Contract", "तय रकम"),
                  l("Paid", "दिया"),
                  l("Balance", "बाकी"),
                ].map((x, i) => (
                  <div key={i}>
                    {x}
                    <b>
                      {i !== 1 && !m.contract
                        ? "—"
                        : rs([m.contract, m.paid, m.pending][i])}
                    </b>
                  </div>
                ))}
              </div>
              {m.receipts.length > 0 && (
                <details>
                  <summary>{l("Payment history", "कब कितना दिया")}</summary>
                  {m.receipts.map((x, i) => (
                    <div className="between" key={i}>
                      {x.date}
                      <b>{rs(x.amount)}</b>
                    </div>
                  ))}
                </details>
              )}
            </section>
          )}
          {data.options && data.options.length > 1 && (
            <section className="panel customerSection">
              <h2>{l("Compare plans", "अपना नक्शा चुनें")}</h2>
              <p>
                {l(
                  "Pick a card, then see it in 2D or 3D below. Approval is separate.",
                  "नक्शा दबाएँ और नीचे 2D या 3D में देखें। मंज़ूरी देने के लिए नीचे अलग बटन है।",
                )}
              </p>
              <PlanOptions
                hi={hi}
                options={data.options}
                approved={data.approvedId}
                selected={d?.id ?? ""}
                disabled={busy}
                pick={(id) => {
                  pick(id);
                  level(0);
                  select(0);
                  fail("");
                }}
              />
            </section>
          )}
          {d && (
            <section
              className="panel customerSection"
              key={d.id}
              data-drawing={d.id}
            >
              <h2>
                {letter} · {d.name}{" "}
                {d.id === data.approvedId ? "✓ " + l("Approved", "मंज़ूर") : ""}
              </h2>
              <PrayerNote model={d.model} hi={hi} />
              {d.estimate !== undefined && (
                <p>
                  {l("Initial design estimate", "डिज़ाइन का शुरुआती अंदाज़ा")} ·{" "}
                  {rs(d.estimate)}
                </p>
              )}
              {data.options && data.options.length > 1 && (
                <div className="switchChoice">
                  {data.options.map((x, i) => (
                    <button
                      key={x.id}
                      type="button"
                      disabled={busy}
                      aria-label={l("Open ", "नक्शा खोलें ") + "AB"[i]}
                      aria-pressed={x.id === d.id}
                      onClick={() => {
                        pick(x.id);
                        level(0);
                        select(0);
                        fail("");
                      }}
                    >
                      {"AB"[i]}
                      {x.id === data.approvedId ? " ✓" : ""}
                    </button>
                  ))}
                </div>
              )}
              <div className="buildMini">
                {[
                  "2D",
                  "3D",
                  l("Exterior", "बाहर से"),
                  l("Interior", "अंदर से"),
                ].map((x, i) => (
                  <button
                    key={i}
                    aria-pressed={tab === i}
                    onPointerDown={i === 1 ? start3D : undefined}
                    onClick={() => {
                      if (i === 1) start3D();
                      choose(i);
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
              {tab !== 2 && (
                <select
                  aria-label={l("Floor", "मंज़िल")}
                  value={floor}
                  onChange={(e) => {
                    level(+e.target.value);
                    select(0);
                  }}
                >
                  {d.model.floors.map((_, i) => (
                    <option key={i} value={i}>
                      {i
                        ? l("Floor " + i, hindiLevel(i))
                        : l("Ground floor", "नीचे की मंज़िल")}
                    </option>
                  ))}
                </select>
              )}
              {tab === 0 ? (
                <div>
                  <div className="actions cadZoom">
                    <small>{l("′ feet · ″ inches", "′ फुट · ″ इंच")}</small>
                    {[1, 2, 3].map((z) => (
                      <button
                        type="button"
                        key={z}
                        className="btn"
                        aria-pressed={zoom === z}
                        onClick={() => scale(z)}
                      >
                        {z}×
                      </button>
                    ))}
                  </div>
                  <div
                    className="clientPlan cadViewport"
                    key={zoom + ":" + floor + ":" + choice}
                  >
                    <div
                      style={{
                        width: zoom * 100 + "%",
                        height: zoom * 65 + "dvh",
                      }}
                    >
                      <PlanDrawing model={d.model} floor={floor} hi={hi} />
                    </div>
                  </div>
                </div>
              ) : tab === 1 ? (
                <Customer3D
                  preview={<PlanDrawing model={d.model} floor={floor} hi={hi} miniature />}
                  key={d.id}
                  d={d}
                  f={floor}
                  level={(f) => {
                    level(f);
                    select(0);
                  }}
                  hi={hi}
                />
              ) : tab === 2 ? (
                <Facade model={d.model} style={d.finish} />
              ) : (
                rooms &&
                r && (
                  <>
                    <select
                      aria-label={l("Room", "कमरा")}
                      value={room}
                      onChange={(e) => select(+e.target.value)}
                    >
                      {rooms.map((q, i) => (
                        <option key={q.id} value={i}>
                          {i + 1}. {roomName(q, hi)}
                        </option>
                      ))}
                    </select>
                    <Interior
                      r={r}
                      style={d.rooms[roomKey(floor, r.id)] ?? d.finish}
                    />
                  </>
                )
              )}
              <p>
                {l(
                  "This is a design proposal. Construction requires professional review.",
                  "यह शुरुआती नक्शा है। बनाने से पहले इंजीनियर की जाँच ज़रूरी है।",
                )}
              </p>
            </section>
          )}
          {!!data.files.length && (
            <section className="panel customerSection">
              <h2>{l("Shared photos & documents", "फ़ोटो और कागज़")}</h2>
              <div className="sharedGrid">
                {data.files.map((f) => (
                  <a
                    key={f.id}
                    target="_blank"
                    rel="noopener"
                    href={"/api/customer/file/" + f.id}
                  >
                    {f.photo ? (
                      <img loading="lazy" decoding="async" alt="" src={"/api/customer/file/" + f.id} />
                    ) : (
                      <Files />
                    )}
                    <b>{f.name}</b>
                    <small>{f.date}</small>
                  </a>
                ))}
              </div>
            </section>
          )}
          <section className="panel customerSection">
            <h2>{l("Talk to the contractor", "ठेकेदार से बात")}</h2>
            {d && (
              <strong>
                {letter} · {d.name} ·{" "}
                {data.approvedId && data.approvedId !== d.id
                  ? l("Another option approved", "दूसरा विकल्प मंज़ूर है")
                  : d.status === "Waiting"
                    ? l("Review the drawing above", "ऊपर का नक्शा देखकर राय दें")
                    : d.status === "Approved"
                      ? l("Drawing approved", "नक्शा मंज़ूर किया")
                      : l("Changes requested", "बदलाव के लिए कह दिया है")}
              </strong>
            )}
            <textarea
              aria-label={l("Message", "संदेश")}
              value={text}
              maxLength={1000}
              onChange={(e) => write(e.target.value)}
              placeholder={l(
                "Write a message or describe a change",
                "संदेश लिखें या बताएं क्या बदलना है",
              )}
            />
            {errorLine}
            <div className="actions">
              <button
                className="btn"
                disabled={!text.trim() || busy}
                onClick={() => reply()}
              >
                {l("Send message", "संदेश भेजें")}
              </button>
              {!data.approvedId && d?.status === "Waiting" && (
                <>
                  <button
                    className="btn"
                    disabled={!text.trim() || busy}
                    onClick={() => reply("Changes")}
                  >
                    {l("Request changes", "बदलाव चाहिए")}
                  </button>
                  <button
                    className="btn primary"
                    disabled={busy || prayerConflict(d.model)}
                    onClick={() => reply("Approved")}
                  >
                    {l("Approve drawing", "नक्शा मंज़ूर")}
                  </button>
                </>
              )}
            </div>
            <Thread notes={data.notes} hi={hi} />
          </section>
          <RateWork
            key={data.login}
            data={data}
            l={l}
            update={(next) => {
              if (next.revision === data.revision) set(next);
              else received(next);
            }}
          />
        </>
      )}
    </div>
  );
}
