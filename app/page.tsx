"use client";
import { customerAPI } from "../domain/customer";
import { DiaryProvider, DiaryCount, FieldNotice } from "../components/Diary";
import PlainHelp from "../components/PlainHelp";
import { useEffect, useState, useRef } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronsUpDown,
  Globe2,
  Languages,
  Search,
  Sparkles,
  X,
  ArrowRight,
  Ellipsis,
  Settings,
  House,
  FolderKanban,
  ListChecks,
  Menu,
  Plus,
} from "lucide-react";
import {
  Context,
  errors,
  groups,
  Logo,
  modules,
  pages,
  tr,
  type Page,
  type Popup,
  type VM,
  useApp,
} from "../components/ui";
import { Dashboard, Projects, alerts, Activity } from "../components/Dashboard";
import { Details } from "../components/Project";
import { api, Account, Dialogs, AuthForm } from "../components/Dialogs";
import { of, openTask, today, type State } from "../domain/model";
// Vercel test instances may lose a temporary demo. Check the cookie before
// displaying data. Never replace a real account or replay an uncertain write.
async function startDemo() {
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await api("demo", {});
    for (const delay of [0, 550]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const current = await api("state");
      if (current.state) return current;
      if (!current.demo || !result.state?.user.demo) throw Error("AUTH");
    }
  }
  throw Error("DEMO_LOST");
}
function Sidebar() {
  const { state, go, open, l, title, page } = useApp(),
    u = state.user;
  const count = state.projects
    .filter((p) => !p.archived)
    .flatMap((x) => of(x, "task"))
    .filter((t) => t.due === today() && openTask(t)).length;
  return (
    <aside>
      <button className="brand" onClick={() => go("home")}>
        <Logo />
      </button>
      <nav>
        {groups.map((group, i) => (
          <section key={i}>
            <h4>
              {
                [
                  l("Workspace", "वर्कस्पेस"),
                  l("Site management", "साइट का काम"),
                  l("Finance & files", "हिसाब और फ़ाइलें"),
                ][i]
              }
            </h4>
            {group.map((k) => {
              const Icon = pages[k][2];
              return (
                <button
                  key={k}
                  onClick={() => go(k)}
                  className={
                    page === k || (k === "projects" && page === "overview")
                      ? "active"
                      : ""
                  }
                >
                  <Icon size={19} />
                  {title(k)}
                  {k === "site" && <DiaryCount />}
                  {k === "tasks" && count > 0 && (
                    <span className="badge">{count}</span>
                  )}
                </button>
              );
            })}
          </section>
        ))}
      </nav>
      <div className="asidefoot">
        <button
          className={"setting " + (page === "settings" ? "active" : "")}
          onClick={() => go("settings")}
        >
          <Settings size={19} />
          {title("settings")}
        </button>
        <button className="org" onClick={() => open({ type: "account" })}>
          <span className="orgicon">
            <Building2 size={19} />
          </span>
          <div>
            <strong>{u.org}</strong>
            <small>
              {u.demo
                ? l("Demo account", "डेमो खाता")
                : l("Contractor", "ठेकेदार")}
            </small>
          </div>
          <ChevronsUpDown size={15} />
        </button>
      </div>
    </aside>
  );
}
function Shell() {
  const { l, hi, state, page, go, open, title } = useApp();
  const initials = state.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  return (
    <>
      <Sidebar />
      <header>
        <button className="mobilebrand" onClick={() => go("home")}>
          <Logo />
        </button>
        <button
          className="search"
          onClick={() => open({ type: "search" })}
          aria-label={l("Search", "खोजें")}
        >
          <Search size={18} />
          <span>
            {l("Search projects, clients, tasks…", "प्रोजेक्ट, ग्राहक, काम खोजें…")}
          </span>
          <kbd>⌘ K</kbd>
        </button>
        <div className="headright">
          {hi && <PlainHelp />}
          <button
            className="assistantbtn"
            onClick={() => open({ type: "ask" })}
          >
            <Sparkles size={17} />
            {l("Ask BuildAI", "BuildAI से पूछें")}
          </button>
          <span className="divider" />
          <button className="lang" onClick={() => open({ type: "language" })}>
            <Languages size={19} />
            {hi ? "हिंदी" : "EN"}
            <ChevronDown size={14} />
          </button>
          <button
            className="bell iconbtn"
            onClick={() => open({ type: "notifications" })}
            aria-label={l("Notifications", "सूचनाएँ")}
          >
            <Bell size={21} />
            {alerts(state.projects, l).length > 0 && <i />}
          </button>
          <button
            className="avatar"
            aria-label={l("My account", "मेरा खाता")}
            onClick={() => open({ type: "account" })}
          >
            <b>{initials}</b>
            <ChevronDown size={15} />
          </button>
        </div>
      </header>
      <main>
        <div className="container">
          {page !== "site" && <FieldNotice hi={hi} />}
          {page === "home" ? (
            <Dashboard />
          ) : page === "projects" || page === "clients" ? (
            <Projects key={page} clients={page === "clients"} />
          ) : page === "settings" ? (
            <>
              <div className="pagetitle">
                <h1>{title("settings")}</h1>
              </div>
              <div className="columns">
                <div className="panel pad">
                  <Account />
                </div>
                <div className="panel pad">
                  <h2>{l("Recent activity", "हाल की गतिविधि")}</h2>
                  <Activity />
                </div>
              </div>
            </>
          ) : (
            <Details />
          )}
        </div>
      </main>
      <footer>
        {(
          [
            [House, l("Home", "होम"), "home"],
            [FolderKanban, title("projects"), "projects"],
            [Sparkles, "BuildAI", "ask"],
            [ListChecks, title("tasks"), "tasks"],
            [Menu, l("More", "और"), "menu"],
          ] as const
        ).map(([I, name, key]) => (
          <button
            key={key}
            onClick={() =>
              key === "menu" || key === "ask" ? open({ type: key }) : go(key)
            }
            className={
              key === page || (key === "projects" && page === "overview")
                ? "selected"
                : ""
            }
          >
            <I size={21} />
            {name}
          </button>
        ))}
      </footer>
      <Dialogs />
    </>
  );
}
export default function App() {
  const [hi, H] = useState(true),
    [state, S] = useState<State>(),
    [loading, W] = useState(true),
    [modal, M] = useState<Popup | null>(null),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [hash, R] = useState(""),
    [demo, D] = useState(false),
    [needsSetup, setNeedsSetup] = useState(false),
    [canRegister, enableRegistration] = useState(false),
    [toast, T] = useState("");
  const lock = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const l = (a: string, b: string) => (hi ? b : a);
  function open(m: Popup | null) {
    E("");
    M(m);
  }
  function language(h: boolean) {
    H(h);
    localStorage.setItem("buildai.lang", h ? "hi" : "en");
    open(null);
  }
  useEffect(() => {
    document.documentElement.lang = hi ? "hi" : "en";
  }, [hi]);
  function navigate() {
    R(location.hash.slice(1));
    open(null);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    H(localStorage.getItem("buildai.lang") !== "en");
    navigate();
    let ignore = false;
    api("state")
      .then(async (res) => {
        if (ignore) return;
        enableRegistration(!!res.registration);
        setNeedsSetup(!!res.setup);
        if (res.state) {
          S(res.state);
          D(res.state.user.demo);
        } else if (res.demo && !localStorage.getItem("buildai.signedOut")) {
          D(true);
          const user = await startDemo();
          S(user.state);
        } else D(!!res.demo);
      })
      .catch((e) => E(errors(e.message, hi)))
      .finally(() => W(false));
    window.addEventListener("hashchange", navigate);
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog")) open({ type: "search" });
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      ignore = true;
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const [route, pid] = hash.split("/");

  const page: Page = Object.hasOwn(pages, route) ? (route as Page) : "home";
  const p = modules.includes(page)
    ? state?.projects.find((x) => x.id === pid) ||
      state?.projects.find((x) => !x.archived)
    : undefined;
  // Listen only for the selected project. Avoid replacing an open form or an in-flight save.
  useEffect(() => {
    if (
      !p ||
      p.archived ||
      !["overview", "design", "plan", "3d"].includes(page)
    )
      return;
    let live = true,
      busy = false;
    const refresh = async () => {
      if (
        busy ||
        document.hidden ||
        lock.current ||
        document.querySelector("dialog")
      )
        return;
      busy = true;
      try {
        const choice = await customerAPI<{ approvedId?: string }>(
          "choice/" + p.id,
        );
        if (live && choice.approvedId !== p.approvedId) {
          const { state: next } = await api("state");
          if (
            live &&
            next &&
            !lock.current &&
            !document.querySelector("dialog")
          )
            S((prev) =>
              prev &&
              prev.user.id === next.user.id &&
              next.version >= prev.version
                ? next
                : prev,
            );
        }
      } catch {
      } finally {
        busy = false;
      }
    };
    void refresh();
    const timer = setInterval(refresh, 7500);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [p?.id, p?.approvedId, p?.archived, page]);
  function go(k: Page, id?: string) {
    const target =
      k +
      (modules.includes(k)
        ? "/" +
          (id || p?.id || state?.projects.find((x) => !x.archived)?.id || "")
        : "");
    if (location.hash === "#" + target) navigate();
    else location.hash = target;
    open(null);
  }
  async function auth(action: string, data: object = {}) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    try {
      const r = action === "demo" ? await startDemo() : await api(action, data);
      S(r.state);
      D(!!r.demo);
      enableRegistration(!!r.registration);
      setNeedsSetup(!!r.setup);
      if (hash !== "source" || action === "logout") {
        window.history.replaceState(null, "", location.pathname);
        R("");
      }
      open(r.code ? { type: "recoveryCode", code: r.code } : null);
      if (action === "logout") {
        localStorage.setItem("buildai.signedOut", "1");
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith("buildai.draft."))
          .forEach((k) => sessionStorage.removeItem(k));
      } else localStorage.removeItem("buildai.signedOut");
    } catch (e) {
      E(errors((e as Error).message, hi));
    } finally {
      B(false);
      lock.current = false;
    }
  }
  const save: VM["save"] = async (change, to) => {
    if (lock.current || !state) return;
    lock.current = true;
    B(true);
    E("");
    try {
      const body = { ...change, version: state.version, actor: state.user.id };
      const r = await api("change", body).catch(async (err) => {
        if (!state.user.demo || err.message !== "AUTH") throw err;
        // AUTH is returned before any write. Retry only the same demo session.
        const next = await api("state");
        if (next.state?.user.id !== state.user.id) throw Error("DEMO_LOST");
        return api("change", body);
      });
      S(r.state);
      if(change.action!=="assistantBatch"&&!(change.action==="saveSet"&&modal?.type==="ask")) open(null);
      if (to) go(to, r.id);
      T(l("Saved", "सेव हो गया"));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => T(""), 1900);
      return r.id;
    } catch (e) {
      const code = (e as Error).message;
      if (code === "AUTH" || code === "DEMO_LOST") S(undefined);
      E(errors(code, hi));
    } finally {
      B(false);
      lock.current = false;
    }
  };
  const day = (d: string, year = false) =>
    d
      ? new Date(d + "T12:00:00").toLocaleDateString(hi ? "hi-IN" : "en-IN", {
          day: "numeric",
          month: "short",
          year: year ? "numeric" : undefined,
        })
      : "";
  if (loading)
    return (
      <div className="splash">
        <Logo />
        <div className="loader" />
      </div>
    );
  return (
    <Context.Provider
      value={{
        state: state!,
        canRegister,
        needsSetup,
        hi,
        l,
        v: (s) => tr(s, hi),
        title: (k) => pages[k][hi ? 1 : 0],
        day,
        page,
        p,
        go,
        open,
        modal,
        busy,
        error,
        language,
        save,
        auth,
      }}
    >
      {state && state.source && hash === "source" ? (
        <main className="splash">
          <section className="panel pad loginbox sourceBox">
            <Logo />
            <h1>{l("Project source code", "प्रोजेक्ट का सोर्स कोड")}</h1>
            <p>
              {l(
                "Includes the app, 2D and 3D plans, server, tests and setup guide.",
                "ऐप, 2D और 3D नक्शों का कोड, सर्वर, टेस्ट और चलाने की गाइड।",
              )}
            </p>
            <a className="btn primary" download href="/api/source?hostinger=1">
              <FolderKanban size={18} />
              {l("Download Hostinger ZIP", "Hostinger के लिए ZIP डाउनलोड करें")}
            </a>
            <small>
              {l(
                "For hPanel use Node.js 24 and the setup in HOSTINGER.md. This archive requires a private data folder and setup code.",
                "hPanel में Node.js 24 चुनें। पहले ZIP की HOSTINGER.md पढ़ें। निजी डेटा फ़ोल्डर और सेटअप कोड ज़रूरी हैं।",
              )}
            </small>
            <a className="btn" download href="/api/source">
              <FolderKanban size={18} />
              {l("Download source code (ZIP)", "सोर्स कोड डाउनलोड करें (ZIP)")}
            </a>
            <small>
              {l(
                "Extract the ZIP and open README.md. Customer records, passwords and AI model weights are excluded.",
                "ZIP खोलकर README.md पढ़ें। ग्राहक रिकॉर्ड, पासवर्ड और AI मॉडल की बड़ी फ़ाइलें अलग रखी गई हैं।",
              )}
            </small>
            <button className="textlink" onClick={() => go("home")}>
              {l("Go to dashboard", "डैशबोर्ड खोलें")} <ArrowRight size={16} />
            </button>
          </section>
        </main>
      ) : state ? (
        <DiaryProvider
          key={state.user.id}
          user={state.user.id}
          done={async () => {
            try {
              const { state: next } = await api("state");
              if (next)
                S((prev) =>
                  prev &&
                  prev.user.id === next.user.id &&
                  prev.version <= next.version
                    ? next
                    : prev,
                );
            } catch {}
          }}
        >
          <Shell />
        </DiaryProvider>
      ) : (
        <div className="splash">
          <div className="panel pad loginbox">
            <button
              className="textlink"
              onClick={() => {
                H(!hi);
                localStorage.setItem("buildai.lang", hi ? "en" : "hi");
              }}
            >
              {hi ? "English" : "हिंदी"}
            </button>
            <AuthForm demo={demo} />
            <div className="loginLinks"><a className="textlink" href="/portfolio">{l("See the builder’s portfolio","मनोहर बाबू का पोर्टफोलियो देखें")}</a>
            <a className="btn" href="/team">{l("Engineer, staff and supervisor login","इंजीनियर, स्टाफ और सुपरवाइजर लॉगिन")}</a></div>
            {error && <p className="error">{error}</p>}
          </div>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {state && error && !modal && (
        <button className="toast error" onClick={() => E("")}>
          {error} <X size={16} />
        </button>
      )}
    </Context.Provider>
  );
}
