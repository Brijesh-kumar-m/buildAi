import { useState } from "react";
import type { Thread } from "./Agent";
import { DiaryProvider, DiaryCount, FieldNotice } from "./Diary";
import PlainHelp from "./PlainHelp";
import dynamic from "next/dynamic";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronsUpDown,
  Languages,
  Search,
  Sparkles,
  Settings,
  House,
  FolderKanban,
  ListChecks,
  Menu,
} from "lucide-react";
import { groups, Logo, pages, useApp, type Page } from "./ui";
import { Dashboard, Projects, alerts, Activity } from "./Dashboard";
import { of, openTask, today } from "../domain/model";
const loading = () => (
  <div className="loader" role="status" aria-label="खुल रहा है" />
);
const Dialogs = dynamic(() => import("./Dialogs").then((m) => m.Dialogs), {
  loading,
});
const Account = dynamic(() => import("./Dialogs").then((m) => m.Account), {
  loading,
});
const Details = dynamic(() => import("./Project").then((m) => m.Details), {
  loading,
});
const Agent = dynamic(() => import("./Agent"), { loading });
const Studio = dynamic(() => import("./Studio"), { loading });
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
  const [threads, setThreads] = useState<Thread[]>([]);
  const { l, hi, state, page, go, open, title, modal, p } = useApp();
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
            title={l("Ask BuildAI", "BuildAI से पूछें")}
            onClick={() => open({ type: "ask" })}
          >
            <Sparkles size={17} />
            {l("BuildAI assistant", "BuildAI साथी")}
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
          ) : p &&
            !p.archived &&
            (page === "plan" || page === "design" || page === "3d") ? (
            <Studio key={p.id + ":" + p.approvedId} p={p} />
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
      {modal?.type === "ask" ? <Agent threads={threads} update={setThreads} /> : modal && <Dialogs />}
    </>
  );
}

export default function Workspace({ done }: { done: () => void }) {
  const { state } = useApp();
  return (
    <DiaryProvider user={state.user.id} done={done}>
      <Shell key={state.user.id} />
    </DiaryProvider>
  );
}
