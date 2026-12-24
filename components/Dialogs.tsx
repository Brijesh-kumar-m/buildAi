import { useState, type FormEvent } from "react";
import {
  Archive,
  Camera,
  Check,
  ChevronRight,
  FileText,
  FolderKanban,
  HardHat,
  Images,
  Layers,
  ListChecks,
  LogIn,
  LogOut,
  Pencil,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShieldCheck,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  of,
  rupees as rs,
  sum,
  today,
  type Project,
} from "../domain/model";
import {
  useApp,
  Blank,
  Modal,
  Submit,
  pages,
  groups,
  useConfirm,
  type Popup,
  type Page,
} from "./ui";
import { Wizard, ClientForm, Entry, AddProject } from "./Forms";
import { AlertList, Activity } from "./Dashboard";
import { AuthForm } from "./SignIn";
function Find() {
  const { l, state, go, open } = useApp(),
    [q, set] = useState("");
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const results = state.projects
    .flatMap((p) => [
      { label: p.name, meta: p.location, act: () => go("overview", p.id) },
      ...of(p, "task").map((row) => ({
        label: row.name,
        meta: p.name,
        act: () =>
          p.archived ? go("overview", p.id) : open({ type: "task", p, row }),
      })),
    ])
    .concat(
      state.clients.map((client) => ({
        label: client.name,
        meta: client.phone || l("Client", "ग्राहक"),
        act: () => open({ type: "client", client }),
      })),
    )
    .filter((x) => match(x.label + " " + x.meta));
  return (
    <Modal title={l("Search", "खोजें")}>
      <input
        type="search"
        autoFocus
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder={l("Projects, clients, tasks…", "प्रोजेक्ट, ग्राहक, काम…")}
      />
      {results.length ? (
        results.map((x, i) => (
          <button className="listbtn" key={i} onClick={x.act}>
            <Search size={17} />
            <div>
              {x.label}
              <small>{x.meta}</small>
            </div>
            <ChevronRight size={15} />
          </button>
        ))
      ) : (
        <Blank />
      )}
    </Modal>
  );
}
export function Account() {
  const {
    state: { user, source },
    canRegister,
    l,
    open,
    auth,
    go,
    language,
    hi,
  } = useApp();
  return (
    <div>
      <div className="summary">
        <h3>{user.name}</h3>
        <p>
          {user.org} · {l("Contractor", "ठेकेदार")}
        </p>
        <p>
          {user.demo
            ? l(
                "Demo workspace · Use a personal account for real records.",
                "डेमो खाता · असली जानकारी अपने खाते में दर्ज करें।",
              )
            : user.email}
        </p>
      </div>
      {user.demo && (
        <div className="actions mt">
          {canRegister && (
            <button
              className="btn primary"
              onClick={() => open({ type: "register" })}
            >
              {l("Create account", "अपना खाता बनाएँ")}
            </button>
          )}
          <button className="btn" onClick={() => open({ type: "login" })}>
            {l("Sign in", "लॉग इन")}
          </button>
        </div>
      )}
      <button className="listbtn" onClick={() => open({ type: "profile" })}>
        <Pencil size={17} />
        {l("Edit profile", "प्रोफ़ाइल बदलें")}
      </button>
      <button className="listbtn" onClick={() => language(!hi)}>
        <Settings size={17} />
        {hi ? "Switch to English" : "हिंदी में बदलें"}
      </button>
      <a className="listbtn" download href="/api/export">
        <FileText size={17} />
        {l("Download records & files (ZIP)", "रिकॉर्ड और फ़ाइलें डाउनलोड करें (ZIP)")}
      </a>
      <a className="listbtn" href="/roadmap" target="_blank" rel="noopener">
        <ListChecks />
        {l("Feature status (Hindi)", "क्या बना है, क्या बाकी है")}
      </a>
      <a className="listbtn" href="/customer" target="_blank" rel="noopener">
        <UsersRound />
        {l("Customer sign-in", "ग्राहक लॉगिन")}
      </a>
      {source && (
        <a className="listbtn" download href="/api/source">
          <FolderKanban size={17} />
          {l("Download source code (ZIP)", "सोर्स कोड डाउनलोड करें (ZIP)")}
        </a>
      )}
      <button className="listbtn" onClick={() => auth("logout")}>
        <LogOut size={17} />
        {l("Sign out", "लॉग आउट")}
      </button>
    </div>
  );
}
export function Dialogs() {
  const {
      modal: m,
      l,
      open,
      go,
      title,
      state,
      save,
      p,
      language,
      hi,
    } = useApp(),
    confirm = useConfirm();
  if (!m) return null;
  const menu = (Icon: LucideIcon, name: string, act: () => void) => (
    <button key={name} className="listbtn" onClick={act}>
      <Icon size={19} />
      <div>{name}</div>
      <ChevronRight size={16} />
    </button>
  );
  const project = m.p;
  if (m.type === "alert" && project)
    return (
      <Modal title={project.name}>
        {!project.archived && (
          <>
            {menu(Pencil, l("Edit project", "प्रोजेक्ट बदलें"), () =>
              open({ type: "wizard", p: project }),
            )}
            {menu(Camera, l("Change cover", "कवर फोटो बदलें"), () =>
              open({ type: "photo", p: project }),
            )}
          </>
        )}
        <a
          className="listbtn"
          download
          href={"/api/report/" + project.id + "?full=1"}
        >
          <FileText size={19} />
          {l("Download project PDF", "प्रोजेक्ट PDF डाउनलोड करें")}
        </a>
        {menu(
          Archive,
          project.archived ? l("Restore", "वापस लें") : l("Archive", "संग्रह में रखें"),
          () => {
            if (
              confirm(
                project.archived
                  ? l("Restore project?", "प्रोजेक्ट वापस लें?")
                  : l(
                      "Archive project? The records will be kept.",
                      "संग्रह में रखें? रिकॉर्ड सुरक्षित रहेंगे।",
                    ),
              )
            )
              save({ action: "archive", projectId: project.id }, "projects");
          },
        )}
      </Modal>
    );
  if (m.type === "alert") {
    const costs = m.code === "rose",
      paid = m.code === "green";
    return (
      <Modal
        title={
          costs
            ? l("This month’s expenses", "इस महीने का खर्च")
            : paid
              ? l("Received", "मिली पेमेंट")
              : l("Pending", "बाकी पेमेंट")
        }
      >
        {state.projects
          .filter((x) => !x.archived && x.status !== "Cancelled")
          .map((x) => (
            <button
              className="listbtn"
              key={x.id}
              onClick={() => go(costs ? "expenses" : "payments", x.id)}
            >
              <div>{x.name}</div>
              <b>
                {rs(
                  costs
                    ? sum(
                        x.totals.costs.filter((c) =>
                          c.date.startsWith(today().slice(0, 7)),
                        ),
                        (c) => c.amount,
                      )
                    : paid
                      ? x.totals.received
                      : x.totals.pending,
                )}
              </b>
              <ChevronRight size={16} />
            </button>
          ))}
        {!state.projects.length && <AddProject />}
      </Modal>
    );
  }
  if (m.type === "menu")
    return (
      <Modal title={l("More", "और देखें")}>
        {[...groups.flat(), "settings" as Page].map((k) =>
          menu(pages[k][2], title(k), () => go(k)),
        )}
      </Modal>
    );
  if (m.type === "quick") {
    const actions: [LucideIcon, string, Popup["type"]][] = [
      [ReceiptIndianRupee, l("Add expense", "खर्च जोड़ें"), "expense"],
      [Wallet, l("Receive payment", "पेमेंट मिली"), "payment"],
      [HardHat, l("Attendance", "हाज़िरी"), "attendance"],
      [Layers, l("Stock entry", "स्टॉक एंट्री"), "movement"],
      [ListChecks, l("New task", "नया काम"), "task"],
      [Images, l("Progress & photo", "काम और फोटो"), "progress"],
      [FileText, l("Upload document", "फ़ाइल या फ़ोटो जोड़ें"), "document"],
      [UsersRound, l("Add client", "ग्राहक जोड़ें"), "client"],
    ];
    return (
      <Modal title={l("Quick add", "जल्दी जोड़ें")}>
        <div className="quickgrid">
          {actions.map(([I, label, type]) => (
            <button key={label} onClick={() => open({ type, p: m.p })}>
              <I size={22} />
              {label}
            </button>
          ))}
        </div>
        {menu(pages.plan[2], title("plan"), () => go("plan", m.p?.id))}
      </Modal>
    );
  }
  if (m.type === "search") return <Find />;
  if (m.type === "notifications")
    return (
      <Modal title={l("Notifications", "सूचनाएँ")}>
        <AlertList />
      </Modal>
    );
  if (m.type === "account")
    return (
      <Modal title={l("My account", "मेरा खाता")}>
        <Account />
      </Modal>
    );
  if (m.type === "language")
    return (
      <Modal title="Language / भाषा">
        {["हिंदी", "English"].map((x, i) => (
          <button className="listbtn" key={x} onClick={() => language(!i)}>
            {x}
            {hi === !i && <Check size={16} />}
          </button>
        ))}
      </Modal>
    );
  if (m.type === "recoveryCode")
    return (
      <Modal title={l("Save your recovery code", "अपना रिकवरी कोड सुरक्षित रखें")}>
        <p>
          {l(
            "Keep this single-use code in a safe place. You need it to reset a forgotten password.",
            "पासवर्ड भूलने पर आपको इस कोड की ज़रूरत होगी। इसे सुरक्षित जगह पर लिख लें। यह एक बार काम करेगा।",
          )}
        </p>
        <div className="summary mt">{m.code}</div>
        <button className="btn primary mt" onClick={() => open(null)}>
          {l("Done", "ठीक है")}
        </button>
      </Modal>
    );
  if (["register", "login", "recover"].includes(m.type))
    return (
      <Modal title="">
        <AuthForm />
      </Modal>
    );
  if (m.type === "client" || m.type === "profile") return <ClientForm />;
  if (m.type === "wizard") return <Wizard />;
  return <Entry />;
}
