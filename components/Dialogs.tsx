import { hindiLevel } from "../domain/plan";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  Archive,
  Camera,
  Mic,
  MicOff,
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
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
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
  type State,
} from "../domain/model";
import {
  useApp,
  errors,
  Select,
  Blank,
  Modal,
  Logo,
  Submit,
  pages,
  groups,
  useConfirm,
  type Popup,
  type Page,
} from "./ui";
import { Wizard, ClientForm, Entry, AddProject } from "./Forms";
import { AlertList, Activity } from "./Dashboard";
export async function api(path: string, body?: object) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json", "X-BuildAI": "1" },
        }
      : { cache: "no-store" },
  );
  const res = await r.json();
  if (!r.ok) throw Error(res.error);
  return res as {
    state?: State;
    answer?: string;
    code?: string;
    id?: string;
    demo?: boolean;
    registration?: boolean;
    setup?: boolean;
  };
}
import {proposals} from "../domain/office";
import {candidates} from "../domain/layout";
import {fromProject,readBrief,type Building} from "../domain/plan";
import PlanDrawing from "./PlanDrawing";
import {PrayerNote} from "./PrayerNote";
function Chat() {
  const { state, p, hi, l, save,busy,error } = useApp();
  const [pid, choose] = useState(
    p?.id || state.projects.find((x) => !x.archived)?.id,
  );
  const [q, input] = useState(""),
    [log, add] = useState<[string, string][]>([]),
    [loading, wait] = useState(false);
  const [listening, listen] = useState(false),
    [voiceNote, voiceError] = useState("");
  type Speech = {
    start: () => void;
    abort: () => void;
    lang: string;
    onresult: (e: { results: { transcript: string }[][] }) => void;
    onend: () => void;
    onerror: () => void;
  };
  const speech = useRef<Speech | null>(null);
  useEffect(
    () => () => {
      speech.current?.abort();
    },
    [],
  );
  function dictate() {
    if (listening) {
      speech.current?.abort();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Engine = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    const failed = () => {
      listen(false);
      voiceError(
        l(
          "Speech input unavailable. Type or use your keyboard mic.",
          "आवाज़ उपलब्ध नहीं है। टाइप करें या कीबोर्ड का माइक इस्तेमाल करें।",
        ),
      );
    };
    if (!Engine) return failed();
    if (
      !confirm(
        l(
          "Your browser may send audio to its speech service. Start dictation? Review the text before sending.",
          "ब्राउज़र आवाज़ अपनी स्पीच सेवा को भेज सकता है। माइक चालू करें? भेजने से पहले शब्द जाँच लें।",
        ),
      )
    )
      return;
    try {
      const recognition = new Engine();
      speech.current = recognition;
      recognition.lang = hi ? "hi-IN" : "en-IN";
      recognition.onresult = (e) =>
        input(e.results[0][0].transcript.slice(0, 500));
      recognition.onend = () => listen(false);
      recognition.onerror = failed;
      listen(true);
      voiceError("");
      recognition.start();
    } catch {
      failed();
    }
  }
  const [draft,prepare]=useState<{text:string;version:number;day:string;plans:Building[]}>(),[confirmed,check]=useState<number[]>([]);
  const site=state.projects.find(x=>x.id===pid);
  const entries=site&&draft&&!draft.plans.length?proposals(site,draft.text):[];
  const count=entries.length+(draft?.plans.length??0);
  async function approve(){
    if(!site||!draft||!count||confirmed.length!==count||draft.version!==state.version||draft.day!==today()||busy)return;
    if(!confirm(site.name+" · "+count+l(" changes. Confirm and save?"," बदलाव। मंज़ूरी देकर सेव करें?")))return;
    const result=await save(draft.plans.length?{action:"saveSet",projectId:site.id,data:{models:draft.plans}}:{action:"assistantBatch",projectId:site.id,data:{text:draft.text,day:draft.day,consent:entries.map(x=>x.label)}});
    if(result){add(old=>[...old,[draft.text,site.name+" · "+count+l(" saved"," सेव हुए")]]);prepare(undefined);check([])}
  }
  async function send(question: string) {
    if (!question.trim() || loading || busy || draft) return;
    if(site&&!site.archived&&state.user.role==="contractor"){
      const plan=/^(नक्शा|नक्शे|plan|naksha)\s/i.test(question.trim());
      const rows=proposals(site,question);
      if(plan||rows.length){
        const ref=of(site,"plan")[0]?.model.brief??fromProject(site);
        const patches=readBrief(question);
        const plans=plan&&(!["Irregular","Other"].includes(site.shape)||ref.boundary)&&(!ref.boundary||(!patches.width&&!patches.depth))?candidates({...ref,...patches}).slice(0,2):[];
        if(plan&&!plans.length){add(old=>[...old,[question,l("Check requirements and corners in 2D. Nothing saved.","2D में ज़रूरतें और कोने जाँचें। कुछ सेव नहीं हुआ।")]]);return}
        prepare({text:question,version:state.version,day:today(),plans});check([]);input("");return;
      }
    }
    wait(true);
    try {
      const res = await api("ask", { projectId: pid, question, hi });
      add([...log, [question, res.answer!]]);
      input("");
    } catch {
      add([...log, [question, l("Try again.", "दोबारा कोशिश करें।")]]);
    } finally {
      wait(false);
    }
  }
  return (
    <Modal title={l("Ask BuildAI", "BuildAI से पूछें")}>
      {pid ? (
        <>
          <Select
            label={l("Project", "प्रोजेक्ट")}
            value={pid}
            options={state.projects.map((x) => [x.id, x.name])}
            onChange={(id) => {
              if (!loading) {
                choose(id);prepare(undefined);check([]);input("");speech.current?.abort();
                add([]);
              }
            }}
          />
          <p className="hint">
            {l(
              "Ask about this site or draft changes. Review each one before saving.",
              "साइट का हाल पूछें या काम लिखें। हर बदलाव आपकी मंज़ूरी से सेव होगा।",
            )}
          </p>
          <div
            className="chat"
            ref={(el) => {
              if (el) el.scrollTop = el.scrollHeight;
            }}
          >
            {log.map(([q, a], i) => (
              <div key={i}>
                <p>{q}</p>
                <article>
                  <Sparkles size={17} />
                  {a}
                </article>
              </div>
            ))}
            {loading && <p>…</p>}
          </div>
          <div className="chips">
            {[
              l("Summary", "साइट का हाल"),
              l("How much cement is left?", "सीमेंट कितना बचा है?"),
              l("Payment pending", "बाकी पेमेंट"),
              l("Labour attendance", "लेबर की हाज़िरी"),
              l("Labour dues", "लेबर का हिसाब"),
              l("Tasks", "आज के काम"),
              l("Expense summary", "खर्च"),
              l("Estimate", "अनुमान"),
              l("Site risks", "जोखिम"),
              l("Orders", "ऑर्डर"),
              l("Cash balance", "कैश बैलेंस"),
            ].map((x) => (
              <button key={x} onClick={() => send(x)}>
                {x}
              </button>
            ))}
          </div>
          {!draft&&<details><summary>{l("Try these commands","ऐसे बोलकर देखें")}</summary>{["500 खर्च और 2000 मिले","काम छत की जाँच और डायरी ईंटें आईं","स्टॉक सीमेंट 10 आया","नक्शा 30x50 3 BHK पूजा घर"].map(x=><button className="btn" key={x} onClick={()=>input(x)}>{x}</button>)}</details>}
          {draft&&site&&<div className="buildStack">
           <b>{site.name} · {draft.day} · {l("Not saved","अभी सेव नहीं हुआ")}</b><span>{draft.text}</span>
           {Array.from({length:count},(_,i)=>{const model=draft.plans[i];return <div key={i}>
           {model&&<>{model.floors.map((_,f)=><details key={f} open={f===0}><summary>{hi ? hindiLevel(f) : "L" + f} · {model.brief.width} × {model.brief.depth} ft</summary><PlanDrawing model={model} hi={hi} floor={f} miniature/></details>)}<PrayerNote model={model} hi={hi}/></>}
           <label><input type="checkbox" checked={confirmed.includes(i)} onChange={e=>check(e.target.checked?[...confirmed,i]:confirmed.filter(j=>j!==i))}/> {model?l("Save draft ","नक्शा सेव करें ")+"AB"[i]:entries[i].label}</label>
           </div>})}
           {(draft.version!==state.version||draft.day!==today())&&<b>{l("Records changed. Prepare again.","जानकारी बदली है। फिर से भरें।")}</b>}
           {error&&<span role="alert">{error}</span>}
           <div className="crewButtons"><button className="btn" disabled={busy} onClick={()=>{input(draft.text);prepare(undefined);check([])}}>{l("Edit / cancel","बदलें या रद्द करें")}</button>
           <button className="btn primary" disabled={busy||!count||confirmed.length!==count||draft.version!==state.version||draft.day!==today()} onClick={approve}>{l("Approve and save","मंज़ूरी देकर सेव करें")}</button></div></div>}
          {voiceNote && (
            <p className="hint" role="status">
              {voiceNote}
            </p>
          )}
          <form hidden={!!draft} style={draft?{display:"none"}:undefined}
            className="ask"
            onSubmit={(e) => {
              e.preventDefault();
              send(q);
            }}
          >
            <input
              value={q}
              maxLength={500}
              onChange={(e) => input(e.target.value)}
              placeholder={l("Ask about this project…", "प्रोजेक्ट का सवाल लिखें…")}
            />
            <button
              className="iconbtn"
              type="button"
              aria-label={
                listening
                  ? l("Stop dictation", "रोकें")
                  : l("Dictate question", "बोलकर पूछें")
              }
              onClick={dictate}
            >
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button
              aria-label={l("Send", "पूछें")}
              className="btn primary"
              disabled={loading}
            >
              <Send size={17} />
            </button>
          </form>
        </>
      ) : (
        <AddProject />
      )}
    </Modal>
  );
}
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
export function AuthForm({ demo = false }: { demo?: boolean }) {
  const { l, modal, open, auth, busy, canRegister, needsSetup } = useApp();
  const register = modal?.type === "register",
    recover = modal?.type === "recover";
  const action = register ? "register" : recover ? "recover" : "login";
  const title = register
    ? l("Create account", "अपना खाता बनाएँ")
    : recover
      ? l("Reset password", "पासवर्ड बदलें")
      : l("Sign in", "लॉग इन करें");
  return (
    <form
      className="login"
      onSubmit={(e) => {
        e.preventDefault();
        auth(action, Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <Logo />
      <h2>{title}</h2>
      {needsSetup && canRegister && !recover && (
        <div className="crewHelp">
          {register ? l("Use the one-time code from your hosting settings.", "अपनी होस्टिंग की सेटिंग से पहली बार का सेटअप कोड लें।") :
            <button type="button" className="textlink" onClick={() => open({ type:"register" })}>
              {l("First time? Create the contractor account", "पहली बार यहाँ से ठेकेदार का खाता बनाएँ")}
            </button>}
        </div>
      )}
      {!register && !recover && (
        <a href="/customer" className="textlink">
          {l("Customer sign-in", "अपने घर का काम देखने के लिए ग्राहक लॉगिन")}
        </a>
      )}
      {register && (
        <>
          <label className="field">
            {l("Your name", "आपका नाम")}
            <input required name="name" />
          </label>
          <label className="field">
            {l("Business name", "फर्म का नाम (कारोबार का नाम)")}
            <input name="org" required placeholder={l("Example: Manohar Babu Construction", "जैसे मनोहर बाबू कंस्ट्रक्शन")} />
          </label>
          {needsSetup && (
            <label className="field">
              {l("One-time setup code", "पहली बार का सेटअप कोड")}
              <input
                type="password"
                name="setup"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={l("Paste the setup code", "यहाँ सेटअप कोड पेस्ट करें")}
                autoComplete="off"
                required
                minLength={24}
                maxLength={512}
              />
              <small>{l("Paste the code or the full BUILDAI_SETUP_CODE=… line.", "सिर्फ़ कोड या BUILDAI_SETUP_CODE= से शुरू होने वाली पूरी लाइन डालें।")}</small>
            </label>
          )}
        </>
      )}
      <label className="field">
        {l("Email", "ईमेल")}
        <input type="email" required name="email" autoComplete="email" />
      </label>
      {recover && (
        <label className="field">
          {l("Recovery code", "रिकवरी कोड")}
          <input name="recovery" required />
        </label>
      )}
      <label className="field">
        {recover ? l("New password", "नया पासवर्ड") : l("Password", "पासवर्ड")}
        <input
          required
          type="password"
          autoComplete={
            register || recover ? "new-password" : "current-password"
          }
          name="password"
          minLength={10}
          placeholder={l("At least 10 characters", "कम से कम 10 अक्षर")}
        />
      </label>
      {register && (
        <small>
          {l(
            "Opens a clean workspace without any demo records.",
            "नया खाता खाली होगा। डेमो का डेटा इसमें नहीं आएगा।",
          )}
        </small>
      )}
      <button className="btn primary" disabled={busy}>
        {title}
      </button>
      <div className="between">
        {(canRegister || register || recover) && (
          <button
            className="textlink"
            type="button"
            onClick={() =>
              open({ type: register || recover ? "login" : "register" })
            }
          >
            {register || recover
              ? l("Sign in", "लॉग इन")
              : l("Create account", "खाता बनाएँ")}
          </button>
        )}
        {!recover && !register && (
          <button
            className="textlink"
            type="button"
            onClick={() => open({ type: "recover" })}
          >
            {l("Forgot password?", "पासवर्ड भूल गए?")}
          </button>
        )}
      </div>
      {demo && (
        <button
          className="btn"
          type="button"
          disabled={busy}
          onClick={() => auth("demo")}
        >
          {l("Explore demo", "डेमो देखें")}
        </button>
      )}
    </form>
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
  if (m.type === "ask") return <Chat />;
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
