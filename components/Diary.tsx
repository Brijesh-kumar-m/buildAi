"use client";
import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useContext,
  createContext,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Camera,
  CloudCheck,
  CloudOff,
  LockKeyhole,
  RefreshCw,
  Plus,
  NotebookPen,
} from "lucide-react";
import { VoiceEntry } from "./VoiceEntry";
import { PocketBook } from "./PocketBook";
import { FieldPad, describeTask } from "./FieldPads";
import type { Task, Note } from "../domain/diary";
import { today } from "../domain/model";
import { toFile } from "../domain/photo";
import {
  type Access,
  type Pending,
  queue,
  pending,
  remove,
  post,
  enabled,
  disable,
  prepare,
} from "../domain/diary";

type L = (en: string, hi: string) => string;
export const topics = [
  ["work", "Work", "काम"],
  ["issue", "Issue", "दिक्कत"],
  ["safety", "Safety", "सुरक्षा"],
  ["delivery", "Material arrived", "सामान आया"],
];
export const skies = [
  ["", "Skip", "छोड़ें"],
  ["sun", "Sunny", "धूप"],
  ["cloud", "Cloudy", "बादल"],
  ["rain", "Rain", "बारिश"],
  ["heat", "Hot", "तेज़ गर्मी"],
];
type Site = Access["sites"][number];

function useQueue(user: string, local?: Access, done?: () => void) {
  const [access, set] = useState(local),
    [online, network] = useState(true),
    [items, list] = useState<Pending[]>([]),
    [syncing, spin] = useState(false),
    [problem, warn] = useState(""),
    [saved, ack] = useState(0);
  const running = useRef(false),
    again = useRef(false);
  const refresh = useRef(done);
  refresh.current = done;
  useEffect(() => {
    network(navigator.onLine);
    const up = () => network(true),
      down = () => network(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  useEffect(() => {
    if (local || !online || access) return;
    let active = true;
    const init = () =>
      fetch("/api/diary", { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) return;
          const a: Access = await r.json();
          if (active && a.user === user) set(a);
        })
        .catch(() => {});
    void init();
    const retry = setInterval(() => {
      if (!access) void init();
    }, 20000);
    return () => {
      active = false;
      clearInterval(retry);
    };
  }, [user, online, local, !!access]);
  const sync = useCallback(async () => {
    if (!access) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    let count = 0;
    try {
      do {
        again.current = false;
        const rows = await pending(access);
        list(rows);
        let error = "";
        if (rows.length && navigator.onLine) {
          spin(true);
          for (const row of rows) {
            try {
              await post(row.note);
              await remove(row.note.nonce);
              count++;
            } catch (e) {
              error = (e as Error).message;
              if (
                ![
                  "STOCK",
                  "ROSTER",
                  "MARKED",
                  "RATE",
                  "LIMIT",
                  "CONFLICT",
                  "ARCHIVED",
                  "INVALID",
                  "FILE",
                  "MISSING",
                  "DUPLICATE",
                ].includes(error)
              )
                break;
            }
          }
          list(await pending(access));
        }
        warn(error);
      } while (again.current);
    } catch {
      warn("STORAGE");
    } finally {
      running.current = false;
      spin(false);
      if (count) {
        ack((n) => n + count);
        refresh.current?.();
      }
    }
  }, [access]);
  useEffect(() => {
    if (!access) return;
    const check = () => {
      if (!document.hidden) void sync();
    };
    check();
    const timer = setInterval(() => {
      if (navigator.onLine && items.length) check();
    }, 30000);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [sync, online, !!items.length]);
  async function save(item: Pending) {
    if (access) {
      try {
        await queue(access, item);
      } catch {
        if (!navigator.onLine) throw Error("STORAGE");
        await post(item.note);
        ack((n) => n + 1);
        refresh.current?.();
        return;
      }
      await sync();
    } else {
      if (!navigator.onLine) throw Error("STORAGE");
      await post(item.note);
      ack((n) => n + 1);
      refresh.current?.();
    }
  }
  return { access, items, online, syncing, problem, sync, save, saved, user };
}
const Ctx = createContext<ReturnType<typeof useQueue>>(null!);
export function DiaryProvider({
  user,
  local,
  done,
  children,
}: {
  user: string;
  local?: Access;
  done?: () => void;
  children: ReactNode;
}) {
  const status = useQueue(user, local, done);
  return <Ctx.Provider value={status}>{children}</Ctx.Provider>;
}
export function useFieldSave(hi: boolean) {
  const { save, user, items, online } = useContext(Ctx);
  const l: L = (a, b) => (hi ? b : a);
  async function store(site: Site, task: Task, upload?: Note["upload"]) {
    if (
      task.kind === "roll" &&
      items.some(
        ({ note }) =>
          note.projectId === site.id &&
          note.task?.kind === "roll" &&
          note.task.date === task.date &&
          note.task.records.some((m) =>
            task.records.some((x) => x.worker.id === m.worker.id),
          ),
      )
    )
      throw Error(
        l(
          "Already on this phone. Check pending entries.",
          "इस दिन की हाज़िरी फ़ोन पर है। पहले बची एंट्री देखें।",
        ),
      );
    if (
      task.kind === "money" &&
      items.some(
        ({ note }) =>
          note.projectId === site.id &&
          note.task?.kind === "money" &&
          JSON.stringify(note.task.money) === JSON.stringify(task.money),
      )
    )
      throw Error(
        l(
          "An identical entry is on this phone. Check pending entries.",
          "ऐसी ही एंट्री फ़ोन पर है। पहले बची हुई एंट्री देखें।",
        ),
      );
    const name =
      task.kind === "money"
        ? task.money.kind === "payment"
          ? l("Payment received", "पैसे मिले")
          : task.money.kind === "expense"
            ? l("Expense", "खर्च")
            : l("Bill raised", "ग्राहक का बिल")
        : task.kind === "roll"
          ? l("Attendance", "हाज़िरी")
          : l("Material", "मटेरियल");
    try {
      await save({
        at: Date.now(),
        site: site.name,
        note: {
          user,
          nonce: crypto.randomUUID(),
          projectId: site.id,
          clientId: site.clientId,
          task,
          upload,
          data: {
            date: task.date,
            name,
            notes: "",
            topic: "work",
            weather: "",
            owner: "",
          },
        },
      });
    } catch (e) {
      throw Error(issues((e as Error).message, l));
    }
  }
  return { store, online };
}
export function FieldNotice({ hi }: { hi: boolean }) {
  const { items, problem, syncing } = useContext(Ctx);
  if (!items.length) return null;
  const l: L = (a, b) => (hi ? b : a);
  return (
    <a
      className="fieldNotice"
      href={"#site/" + items[0].note.projectId}
      role="status"
    >
      <CloudOff size={18} />
      <span>
        {syncing
          ? l("Sending…", "भेज रहे हैं…")
          : items.length + l(" waiting on phone", " एंट्री फ़ोन पर सेव हैं")}{" "}
        · {problem ? l("Check details", "जाँचें") : l("View", "देखें")}
      </span>
    </a>
  );
}
export function DiaryCount() {
  const { items } = useContext(Ctx);
  return items.length ? <span className="badge">{items.length}</span> : null;
}
function issues(code: string, l: L) {
  switch (code) {
    case "STORAGE":
      return l(
        "Phone storage unavailable. Keep this form open and reconnect.",
        "फ़ोन में जगह नहीं मिली। फ़ॉर्म खुला रखें और इंटरनेट जोड़ें।",
      );
    case "AUTH":
      return l(
        "Sign back into the same account to send notes.",
        "भेजने के लिए उसी खाते में दोबारा लॉगिन करें।",
      );
    case "MARKED":
      return l(
        "Different attendance already exists. Review in Labour before removing this copy.",
        "उस दिन की हाज़िरी अलग है। लेबर में जाँचें, फिर फ़ोन की कॉपी हटाएँ।",
      );
    case "ROSTER":
      return l(
        "Worker, rate or material details changed. Verify the list before re-entry.",
        "नाम, रेट या माप बदल गया है। पहले सूची जाँचें और PIN फिर सेट करें।",
      );
    case "STOCK":
      return l(
        "Not enough stock on this date. Check receipts first.",
        "इस तारीख को सामान कम है। पहले आया हुआ सामान जाँचें।",
      );
    case "RATE":
    case "LIMIT":
      return l("Check rate and quantity.", "रेट और मात्रा जाँचें।");
    case "CONFLICT":
    case "ARCHIVED":
    case "MISSING":
      return l(
        "A site was closed or its customer changed. Review pending notes.",
        "साइट बंद है या ग्राहक बदल गया है। बची हुई एंट्री जाँचें।",
      );
    case "FILE":
      return l(
        "Try a smaller JPG, PNG or WebP photo.",
        "छोटी JPG, PNG या WebP फ़ोटो लगाएँ।",
      );
    case "DUPLICATE":
      return l(
        "This entry or reference may already exist. Check site records before removing the phone copy.",
        "यह एंट्री या रसीद नंबर पहले से है। फ़ोन की कॉपी हटाने से पहले साइट का हिसाब जाँचें।",
      );
    case "INVALID":
      return l(
        "Review the date and details before trying again.",
        "तारीख और विवरण जाँचें।",
      );
    default:
      return l(
        "Could not reach the server. Try again when connected.",
        "सर्वर से संपर्क नहीं हुआ। इंटरनेट आने पर फिर कोशिश करें।",
      );
  }
}
export function DiaryForm({
  site,
  hi,
  local = false,
  when,
  date,
  children,
}: {
  site: Site;
  hi: boolean;
  local?: boolean;
  when: string;
  date: (v: string) => void;
  children?: ReactNode;
}) {
  const { access, online, items, sync, syncing, save, saved, user, problem } =
    useContext(Ctx);
  const l: L = (a, b) => (hi ? b : a);
  const [pinOn, enable] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [pinBusy, preparing] = useState(false),
    [pinError, complain] = useState(""),
    [photo, preview] = useState("");
  const [mode, chooseMode] = useState<"log" | "roll" | "stock" | "money">(
    "log",
  );
  const { store } = useFieldSave(hi);
  const sending = useRef(false);
  const work = useRef<HTMLInputElement>(null);
  const extra = useRef<HTMLDetailsElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void enabled(user)
      .then(enable)
      .catch(() => {});
  }, [user]);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const form = e.currentTarget,
      d = new FormData(form),
      val = (k: string) => String(d.get(k) || "").trim();
    wait(true);
    fail("");
    try {
      if (!val("name")) throw Error("INVALID");
      const file = d.get("photo") as File;
      let upload;
      if (file?.size) {
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 24 * 1024 * 1024
        )
          throw Error("FILE");
        try {
          upload = await toFile(file);
          upload.name = "Site-" + when + ".jpg";
        } catch {
          throw Error("FILE");
        }
      }
      await save({
        at: Date.now(),
        site: site.name,
        note: {
          user,
          nonce: crypto.randomUUID(),
          projectId: site.id,
          clientId: site.clientId,
          data: {
            name: val("name"),
            date: when,
            owner: val("owner"),
            notes: val("notes"),
            weather: val("weather"),
            topic: val("topic"),
          },
          upload,
        },
      });
      form.reset();
      if (extra.current) extra.current.open = false;
      preview("");
    } catch (e) {
      fail(issues((e as Error).message, l));
    } finally {
      wait(false);
      sending.current = false;
    }
  }
  const opt = (arr: string[][]) =>
    arr.map((r) => (
      <option value={r[0]} key={r[0]}>
        {r[hi ? 2 : 1]}
      </option>
    ));
  return (
    <>
      <section
        className={
          "panel fieldSync" + (!online || items.length ? " waiting" : "")
        }
        aria-live="polite"
      >
        <div className="fieldStatus">
          {online ? <CloudCheck size={22} /> : <CloudOff size={22} />}
          <div>
            <strong>
              {!online
                ? l("No internet", "इंटरनेट नहीं है")
                : syncing
                  ? l("Sending…", "भेज रहे हैं…")
                  : items.length
                    ? l("Waiting to send", "भेजना बाकी है")
                    : saved
                      ? mode === "log"
                        ? l("Saved to site diary", "साइट डायरी में सेव हो गया")
                        : l("Saved on site", "साइट पर सेव हो गया")
                      : l("Connected", "इंटरनेट चालू है")}
            </strong>
            <small>
              {items.length
                ? items.length +
                  l(" on this device · all sites", " एंट्री फ़ोन पर · सभी साइटें")
                : !access
                  ? l(
                      "Keep internet on until ready",
                      "तैयार होने तक इंटरनेट चालू रखें",
                    )
                  : l(
                      "Notes and photos can be saved offline in this tab.",
                      "नेट बंद हो जाए तो भी यहाँ लिख सकते हैं।",
                    )}
            </small>
          </div>
          {!!items.length && (
            <button
              className="btn"
              type="button"
              disabled={syncing || !online}
              onClick={() => void sync()}
            >
              <RefreshCw size={15} /> {l("Retry", "फिर भेजें")}
            </button>
          )}
        </div>
        {!local && pinOn && (
          <a className="textlink diaryShortcut" href={"/diary#" + site.id}>
            <LockKeyhole size={14} />
            {l("Open offline diary", "ऑफलाइन डायरी खोलें")}
          </a>
        )}
        {problem && <p role="alert">{issues(problem, l)}</p>}
        {!!items.length && (
          <details className="waitingList">
            <summary>{l("Notes on this phone", "फ़ोन पर बची एंट्री देखें")}</summary>
            {items.map(({ note: n, site: name }) => (
              <article key={n.nonce}>
                <small>
                  {name} · {n.data.date}
                  {n.data.owner && " · " + n.data.owner}
                </small>
                <b>{n.data.name}</b>
                {n.task ? (
                  <p style={{ whiteSpace: "pre-line" }}>
                    {describeTask(n.task, hi)}
                  </p>
                ) : (
                  <small>
                    {topics.find((x) => x[0] === n.data.topic)?.[hi ? 2 : 1]}
                    {n.data.weather &&
                      " · " +
                        skies.find((x) => x[0] === n.data.weather)?.[
                          hi ? 2 : 1
                        ]}
                  </small>
                )}
                <p>{n.data.notes}</p>
                {n.upload &&
                  (n.upload.data.startsWith("JVBER") ? (
                    <small>PDF · {n.upload.name}</small>
                  ) : (
                    <img
                      alt={n.data.name}
                      src={"data:image/jpeg;base64," + n.upload.data}
                    />
                  ))}
                <button
                  type="button"
                  className="textlink"
                  disabled={syncing}
                  onClick={async () => {
                    if (
                      confirm(
                        l(
                          "Delete this copy from the phone? An unsent note will be lost.",
                          "फ़ोन से यह कॉपी हटाएँ? न भेजी गई एंट्री खो जाएगी।",
                        ),
                      )
                    )
                      try {
                        await remove(n.nonce);
                        await sync();
                      } catch {
                        fail(issues("STORAGE", l));
                      }
                  }}
                >
                  {l("Remove from device", "फ़ोन से हटाएँ")}
                </button>
              </article>
            ))}
          </details>
        )}
      </section>
      <div className="fieldModes">
        {(["log", "roll", "stock", "money"] as const).map((k, i) => (
          <button
            type="button"
            key={k}
            disabled={busy || syncing}
            aria-pressed={mode === k}
            onClick={() => chooseMode(k)}
          >
            {
              [
                l("Note", "डायरी लिखें"),
                l("Attendance", "हाज़िरी"),
                l("Materials", "मटेरियल"),
                l("Money", "हिसाब"),
              ][i]
            }
          </button>
        ))}
      </div>
      {mode === "money" && (
        <PocketBook
          key={site.id}
          site={site}
          hi={hi}
          online={online}
          save={store}
        />
      )}
      {(mode === "stock" || mode === "roll") && (
        <FieldPad
          key={mode}
          kind={mode}
          hi={hi}
          site={site}
          online={online}
          save={(task) => store(site, task)}
        />
      )}
      <form
        hidden={mode !== "log"}
        className="panel buildCard diaryForm"
        onSubmit={submit}
      >
        <div className="diaryHead">
          <h2>
            <NotebookPen size={19} />
            {l("Daily site diary", "रोज़ की साइट डायरी")}
          </h2>
          <button
            type="button"
            className="textlink"
            onClick={() => {
              if (extra.current) {
                extra.current.open = true;
                extra.current.querySelector("input")?.focus();
              }
            }}
          >
            {new Date(when + "T12:00:00").toLocaleDateString(
              hi ? "hi-IN" : "en-IN",
              { day: "numeric", month: "short" },
            )}
          </button>
        </div>
        <fieldset disabled={busy}>
          <label className="field diaryTitle">
            {when === today()
              ? l("What work was done today?", "आज क्या काम हुआ?")
              : l("What work was done?", "क्या काम हुआ?")}
            <input
              ref={work}
              name="name"
              maxLength={180}
              required
              placeholder={l(
                "e.g. Ground floor plaster",
                "जैसे नीचे के कमरे में प्लास्टर हुआ",
              )}
            />
          </label>
          <VoiceEntry
            hi={hi}
            example={l("Plaster completed", "आज प्लास्टर हुआ")}
            apply={(text) => {
              const el = work.current;
              if (
                !el ||
                el.value.length + text.length + (el.value ? 1 : 0) > 180
              )
                return false;
              el.value = [el.value, text].filter(Boolean).join(" ");
              return true;
            }}
          />
          <div className="workPicks">
            {[
              ["Brickwork", "चुनाई"],
              ["Plaster", "प्लास्टर"],
              ["Casting", "ढलाई"],
              ["Painting", "पेंट"],
            ].map(([en, h]) => (
              <button
                key={en}
                type="button"
                onClick={() => {
                  const el = work.current;
                  if (!el) return;
                  const tag = l(en, h);
                  if (!el.value.split(", ").includes(tag)) {
                    const val = el.value.trim()
                      ? [el.value.trim(), tag].join(", ")
                      : tag;
                    if (val.length <= 180) el.value = val;
                  }
                  el.focus();
                }}
              >
                {l(en, h)}
              </button>
            ))}
          </div>
          <div className="photoPick">
            <input
              ref={photoInput}
              hidden
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                preview(f ? URL.createObjectURL(f) : "");
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => photoInput.current?.click()}
            >
              <Camera size={18} />
              {photo
                ? l("Change photo", "फ़ोटो बदलें")
                : l("Add photo", "फ़ोटो लगाएँ")}
            </button>
            {photo ? (
              <button
                type="button"
                className="textlink"
                onClick={() => {
                  if (photoInput.current) photoInput.current.value = "";
                  preview("");
                }}
              >
                {l("Remove", "हटाएँ")}
              </button>
            ) : (
              <small>{l("Optional", "चाहें तो")}</small>
            )}
          </div>
          {photo && (
            <img
              className="siteSnapshot"
              src={photo}
              alt={l("Selected photo", "चुनी हुई फ़ोटो")}
            />
          )}
          <details className="moreDiary" ref={extra}>
            <summary>
              {l("Change date or add details", "तारीख बदलें या और जानकारी लिखें")}
            </summary>
            <div className="buildFields">
              <label className="field">
                {l("Date", "तारीख")}
                <input
                  type="date"
                  name="date"
                  required
                  value={when}
                  onChange={(e) => date(e.target.value)}
                />
              </label>
              <label className="field">
                {l("Entry type", "किस बारे में है?")}
                <select name="topic">{opt(topics)}</select>
              </label>
              <label className="field">
                {l("Responsible person", "किसने काम किया?")}
                <input name="owner" maxLength={180} />
              </label>
              <label className="field">
                {l("Weather", "मौसम")}
                <select name="weather">{opt(skies)}</select>
              </label>
            </div>
            <label className="field">
              {l("Notes", "और जानकारी")}
              <textarea name="notes" maxLength={2000} />
            </label>
            {children}
          </details>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            <Plus size={16} />
            {busy
              ? l("Saving…", "सेव हो रहा है…")
              : online
                ? l("Save note", "डायरी सेव करें")
                : l("Save on phone", "फ़ोन पर सेव करें")}
          </button>
        </fieldset>
      </form>
      {!local && (
        <details className="panel diarySetup">
          <summary>
            <LockKeyhole size={17} />
            {l("Reopen diary offline", "बिना इंटरनेट डायरी दोबारा खोलें")}
          </summary>
          <p>
            {l(
              "Use your personal phone. Set a separate 6–12 digit PIN to keep your sites, workers, rates and materials and unlock pending entries here, even after logout. Only one offline account per browser.",
              "अपने फ़ोन पर 6 से 12 अंकों का अलग PIN बनाएँ। इसे किसी को न बताएँ। खाते से निकलने के बाद भी इससे साइट, लेबर, रेट, सामान और बची एंट्री खुलेंगी। एक बार में एक ही खाते का PIN चलेगा।",
            )}
          </p>
          {pinOn && (
            <>
              <a className="btn" href={"/diary#" + site.id}>
                {l("Open and bookmark", "खोलें और बुकमार्क करें")}
              </a>
              <p>
                {l(
                  "Bookmark the diary. Set the PIN again to refresh the site list.",
                  "डायरी को बुकमार्क कर लें। साइट, लेबर, रेट या सामान बदलें तो फिर से PIN सेट करें।",
                )}
              </p>
              <button
                className="textlink"
                type="button"
                onClick={async () => {
                  try {
                    await disable(user);
                    enable(false);
                  } catch {
                    complain(issues("STORAGE", l));
                  }
                }}
              >
                {l("Remove offline PIN", "ऑफलाइन PIN हटाएँ")}
              </button>
            </>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!access) return;
              const form = e.currentTarget,
                d = new FormData(form),
                pin = String(d.get("pin"));
              if (pin !== d.get("repeat")) {
                complain(l("PINs differ.", "दोनों PIN अलग हैं।"));
                return;
              }
              preparing(true);
              complain("");
              try {
                const res = await fetch("/api/diary", { cache: "no-store" });
                const fresh = await res.json();
                if (!res.ok || fresh.user !== user) throw Error();
                await prepare(fresh, pin);
                form.reset();
                enable(true);
              } catch {
                complain(
                  l(
                    "Could not set up offline access. Check internet, HTTPS and browser storage.",
                    "डायरी तैयार नहीं हुई। इंटरनेट और फ़ोन की खाली जगह जाँचें।",
                  ),
                );
              } finally {
                preparing(false);
              }
            }}
          >
            <div className="buildFields">
              {["pin", "repeat"].map((k, i) => (
                <label key={k} className="field">
                  {i ? l("Repeat PIN", "PIN फिर लिखें") : l("New PIN", "नया PIN")}
                  <input
                    name={k}
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    pattern="[0-9]{6,12}"
                    maxLength={12}
                    required
                  />
                </label>
              ))}
            </div>
            <button disabled={pinBusy || !access || !online} className="btn">
              {pinBusy
                ? l("Preparing…", "तैयार हो रहा है…")
                : l("Set PIN", "PIN सेट करें")}
            </button>
            {pinError && <p role="alert">{pinError}</p>}
          </form>
        </details>
      )}
    </>
  );
}
