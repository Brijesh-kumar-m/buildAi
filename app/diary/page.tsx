"use client";
import { useState, useEffect } from "react";
import { LockKeyhole, ArrowLeft, NotebookPen } from "lucide-react";
import { DiaryProvider, DiaryForm } from "../../components/Diary";
import { type Access, unlock } from "../../domain/diary";
import { today } from "../../domain/model";
export default function DiaryPage() {
  const [hi, H] = useState(true),
    [a, set] = useState<Access>(),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [pid, P] = useState(""),
    [when, date] = useState(today());
  const l = (en: string, h: string) => (hi ? h : en);
  const site = pid ? a?.sites.find((x) => x.id === pid) : a?.sites[0];
  useEffect(() => {
    H(localStorage.getItem("buildai.lang") !== "en");
    const lock = () => {
      set(undefined);
      E("");
    };
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  return (
    <main className="offlineDiary" data-offline-diary="1">
      <header>
        <div className="logo">
          <img width="32" height="32" alt="" src="/icon.svg" />
          <span>
            Build<span>AI</span>
          </span>
        </div>
        <button className="btn" onClick={() => H(!hi)}>
          {hi ? "English" : "हिंदी"}
        </button>
        {a && (
          <button className="btn" onClick={() => set(undefined)}>
            <LockKeyhole size={15} />
            {l("Lock", "लॉक")}
          </button>
        )}
      </header>
      {!a ? (
        <form
          className="panel diaryUnlock"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              pin = String(new FormData(form).get("code"));
            B(true);
            E("");
            try {
              const access = await unlock(pin);
              if (!access.sites.length) throw Error("SETUP");
              P(location.hash.slice(1));
              set(access);
            } catch (e) {
              E(
                (e as Error).message === "SETUP"
                  ? l(
                      "Set up the PIN from Site book first.",
                      "पहले साइट डायरी में PIN सेट करें।",
                    )
                  : l(
                      "Check your PIN and try again.",
                      "PIN जाँचकर फिर कोशिश करें।",
                    ),
              );
            } finally {
              B(false);
              form.reset();
            }
          }}
        >
          <NotebookPen size={31} />
          <h1>{l("Offline diary", "ऑफलाइन डायरी")}</h1>
          <p>
            {l(
              "Use the PIN set on this device in Site book. Reopen this page when connected to send saved notes.",
              "इस फ़ोन की साइट डायरी में बनाया PIN डालें। बची एंट्री भेजने के लिए इंटरनेट आने पर डायरी खोलें।",
            )}
          </p>
          <label className="field">
            PIN
            <input
              type="password"
              required
              name="code"
              pattern="[0-9]{6,12}"
              maxLength={12}
              inputMode="numeric"
              autoComplete="off"
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy} className="btn primary">
            {l("Open diary", "डायरी खोलें")}
          </button>
        </form>
      ) : !site ? (
        <section className="panel diaryUnlock">
          <p>
            {l(
              "This site isn't saved for offline use. Update your PIN online or select a saved site.",
              "यह साइट ऑफलाइन सूची में नहीं है। इंटरनेट से जुड़कर PIN फिर सेट करें या सेव की हुई साइट चुनें।",
            )}
          </p>
          {a.sites.map((s) => (
            <button
              key={s.id}
              className="btn"
              onClick={() => {
                P(s.id);
                window.history.replaceState(null, "", "#" + s.id);
              }}
            >
              {s.name}
            </button>
          ))}
        </section>
      ) : (
        <DiaryProvider user={a.user} local={a}>
          <label className="field diarySite">
            {l("Site", "साइट")}
            <select
              value={site.id}
              onChange={(e) => {
                P(e.target.value);
                window.history.replaceState(null, "", "#" + e.target.value);
              }}
            >
              {a.sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <DiaryForm
            key={site.id}
            site={site}
            local
            hi={hi}
            when={when}
            date={date}
          />
        </DiaryProvider>
      )}
      <a className="textlink" href={"/#site" + (site ? "/" + site.id : "")}>
        <ArrowLeft size={16} />
        {l(
          "Main site book · internet required",
          "साइट डायरी पर जाएँ · इंटरनेट ज़रूरी",
        )}
      </a>
    </main>
  );
}
