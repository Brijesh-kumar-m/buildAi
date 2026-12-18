import { useState, useEffect } from "react";
import { KeyRound, Copy, ChevronRight, RefreshCw } from "lucide-react";
import { prayerConflict } from "../domain/plan";
import { type Project } from "../domain/model";
import {
  customerAPI,
  type OwnerView,
  type Sharing,
  type Note,
} from "../domain/customer";
import { useApp, Modal } from "./ui";
export function Thread({
  notes,
  hi,
  owner = false,
}: {
  notes: Note[];
  hi: boolean;
  owner?: boolean;
}) {
  return (
    <div className="customerNotes">
      {notes.map((n) => (
        <div
          key={n.id}
          className={owner === (n.author === "owner") ? "mine" : ""}
        >
          <small>
            {owner === (n.author === "owner")
              ? hi
                ? "आप"
                : "You"
              : owner
                ? hi
                  ? "ग्राहक"
                  : "Customer"
                : hi
                  ? "ठेकेदार"
                  : "Contractor"}{" "}
            ·{" "}
            {new Date(n.at).toLocaleString(hi ? "hi-IN" : "en-IN", {
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}
          </small>
          {n.decision && (
            <strong>
              {n.label} ·{" "}
              {n.decision === "Approved"
                ? hi
                  ? "मंज़ूर"
                  : "Approved"
                : hi
                  ? "बदलाव चाहिए"
                  : "Changes requested"}
            </strong>
          )}
          {n.text && <p>{n.text}</p>}
        </div>
      ))}
    </div>
  );
}
export default function CustomerAccess({
  p,
  preset,
}: {
  p: Project;
  preset?: string[];
}) {
  const { hi, l, state } = useApp();
  const [open, show] = useState(false),
    [data, set] = useState<OwnerView>(),
    [settings, change] = useState<Sharing>({
      drawing: "",
      money: false,
      files: [],
    }),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [note, write] = useState(""),
    [link, saveLink] = useState("");
  const client = state.clients.find((c) => c.id === p.clientId)!;
  const drawings = p.rows.filter(
    (r) => r.kind === "design" || r.kind === "plan",
  );
  const files = p.rows.flatMap((r) =>
    (r.kind === "document" || r.kind === "progress") && r.file
      ? [
          {
            id: r.file.id,
            name: r.kind === "document" ? r.name : r.stage,
            date: r.date,
          },
        ]
      : [],
  );
  function read() {
    return customerAPI<OwnerView>("manage", { op: "read", project: p.id });
  }
  useEffect(() => {
    let live = true;
    read()
      .then((x) => {
        if (live) {
          set(x);
          change(x.settings);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [p.id]);
  const changed = JSON.stringify(settings) !== JSON.stringify(data?.settings);
  async function act(op: string) {
    if (busy) return;
    if (
      (op === "close" || (op === "issue" && data?.login)) &&
      !confirm(
        l(
          "Sign out the previous customer and disable their access?",
          "पुराने ग्राहक का लॉगिन और लिंक बंद कर दें?",
        ),
      )
    )
      return;
    wait(true);
    say("");
    try {
      const x = await customerAPI<OwnerView>("manage", {
        op,
        project: p.id,
        revision: data?.revision,
        settings,
        text: note,
      });
      set(x);
      if (op === "read" && preset)
        change({ ...x.settings, drawing: preset[0], others: preset.slice(1) });
      else if (op !== "message") change(x.settings);
      if (op === "message") write("");
      if (x.code)
        saveLink(location.origin + "/customer#" + x.login + "." + x.code);
      else if (op === "close" || x.activated || x.login !== data?.login)
        saveLink("");
      if (op !== "read")
        say(
          op === "issue"
            ? l("Link ready. Share privately.", "लिंक तैयार है। सिर्फ़ ग्राहक को दें।")
            : l("Saved", "सेव हो गया"),
        );
    } catch (e) {
      say(
        (e as Error).message === "CONFLICT"
          ? l(
              "Access changed. Refresh before continuing.",
              "जानकारी बदल गई है। ऊपर दोबारा देखें दबाएँ।",
            )
          : l("Could not save. Refresh the page.", "काम नहीं हुआ। पेज फिर खोलें।"),
      );
    } finally {
      wait(false);
    }
  }
  const latest = data?.notes[0];
  const other = settings.others ?? [];
  const selected = [settings.drawing, ...other].filter(Boolean);
  const chosen = drawings.find((d) => d.id === p.approvedId);

  return (
    <>
      <button
        className="manageHome"
        onClick={() => {
          show(true);
          act("read");
        }}
      >
        <KeyRound size={19} />
        <span>
          <strong>
            {preset
              ? l("Choose plans to share", "ग्राहक को नक्शे दिखाएँ")
              : l("Customer login", "ग्राहक का लॉगिन")}
          </strong>
          {chosen && (
            <small>
              ✓ {l("Approved", "मंज़ूर")} · {chosen.name}
            </small>
          )}
          <small>
            {latest && latest.author === "customer"
              ? latest.decision === "Approved"
                ? l("Approved", "मंज़ूर")
                : latest.decision === "Changes"
                  ? l("Changes requested", "बदलाव चाहिए")
                  : latest.text.slice(0, 70)
              : l("Choose what to share with ", "क्या दिखाना है चुनें · ") +
                client.name}
          </small>
        </span>
        <ChevronRight size={18} />
      </button>
      {open && (
        <Modal
          wide
          title={l("Customer login", "ग्राहक का लॉगिन")}
          dismiss={() => {
            if (!busy) show(false);
          }}
        >
          <div className="homeForm">
            <div className="between">
              <strong>
                {client.name} · {p.name}
              </strong>
              <button
                className="textlink"
                onClick={() => act("read")}
                disabled={busy}
              >
                <RefreshCw size={15} /> {l("Refresh", "दोबारा देखें")}
              </button>
            </div>
            {data && (
              <>
                <div className="homeNotice">
                  {data.login ? (
                    <b>
                      {l("Customer ID", "ग्राहक नंबर")} · {data.login} ·{" "}
                      {data.activated
                        ? l("Active", "चालू")
                        : data.expires < Date.now()
                          ? l("Link expired", "लिंक की मियाद खत्म")
                          : l("Waiting for password", "पासवर्ड बनाना बाकी है")}
                    </b>
                  ) : (
                    <b>
                      {l(
                        "No customer account yet",
                        "अभी ग्राहक का खाता नहीं बना है",
                      )}
                    </b>
                  )}
                  <p>
                    {l(
                      "They can see the project and contractor names, progress and messages. Labour costs, profit and private notes stay hidden.",
                      "घर का नाम, ठेकेदार का नाम, कितना काम हुआ और आपस के संदेश दिखेंगे। मज़दूरी, मुनाफ़ा और निजी नोट छिपे रहेंगे।",
                    )}
                  </p>
                </div>
                <label className="field">
                  {l("Drawing to show in 2D and 3D", "विकल्प A · पहला नक्शा चुनें")}
                </label>
                <select
                  aria-label={l("Shared drawing", "ग्राहक का नक्शा")}
                  disabled={busy}
                  value={settings.drawing}
                  onChange={(e) =>
                    change({
                      ...settings,
                      drawing: e.target.value,
                      others: e.target.value
                        ? other.filter((x) => x !== e.target.value)
                        : [],
                    })
                  }
                >
                  <option value="">{l("No drawing", "कोई नक्शा नहीं")}</option>
                  {drawings.map((r) => (
                    <option
                      key={r.id}
                      value={r.id}
                      disabled={prayerConflict(r.model)}
                    >
                      {r.name}
                      {prayerConflict(r.model)
                        ? l(" · Check pooja room", " · पूजा घर जाँचें")
                        : ""}
                      {r.kind === "design" ? " · v" + r.revision : ""}
                    </option>
                  ))}
                </select>
                {!!settings.drawing && drawings.length > 1 && (
                  <div className="pickOptions">
                    <label className="field">
                      {l("Option B · optional", "विकल्प B · दूसरा नक्शा चुनें")}
                      <select
                        disabled={busy}
                        value={other[0] ?? ""}
                        onChange={(e) =>
                          change({
                            ...settings,
                            others: e.target.value ? [e.target.value] : [],
                          })
                        }
                      >
                        <option value="">
                          {l("Only option A", "सिर्फ़ पहला नक्शा")}
                        </option>
                        {drawings
                          .filter((d) => d.id !== settings.drawing)
                          .map((d) => (
                            <option
                              key={d.id}
                              value={d.id}
                              disabled={prayerConflict(d.model)}
                            >
                              {d.name}
                              {prayerConflict(d.model)
                                ? l(" · Check pooja room", " · पूजा घर जाँचें")
                                : ""}
                              {d.kind === "design" ? " · v" + d.revision : ""}
                            </option>
                          ))}
                      </select>
                    </label>
                    <small>
                      {chosen && selected.includes(chosen.id)
                        ? l(
                            "Already approved. Remove the approved version to request a new decision.",
                            "इनमें एक नक्शा मंज़ूर हो चुका है। नया फ़ैसला लेने के लिए उसे इस सूची से हटाएँ।",
                          )
                        : l(
                            "The customer can compare all selected options and approve one. Save to share.",
                            "ग्राहक सभी चुने हुए नक्शे देख सकेंगे और एक मंज़ूर करेंगे। लॉगिन लिंक बनाएँ या सेटिंग सेव करें।",
                          )}
                    </small>
                  </div>
                )}
                {!drawings.length && (
                  <small>
                    {l(
                      "Save a plan or design first to share it.",
                      "नक्शा दिखाने के लिए पहले 2D नक्शे या डिज़ाइन को सेव करें।",
                    )}
                  </small>
                )}
                <label className="checkbox">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={settings.money}
                    onChange={(e) =>
                      change({ ...settings, money: e.target.checked })
                    }
                  />
                  {l(
                    "Share contract amount, receipts, balance and selected design estimate",
                    "ठेके की रकम, मिली किश्तें, बकाया और सभी चुने डिज़ाइन का अनुमान दिखाएँ",
                  )}
                </label>
                <details>
                  <summary>
                    {l("Photos and documents", "फ़ोटो और कागज़")} ·{" "}
                    {settings.files.length}/{files.length}
                  </summary>
                  {!files.length && (
                    <p>
                      {l(
                        "Upload these under Progress or Documents.",
                        "पहले ‘साइट प्रोग्रेस’ या ‘फ़ाइलें और फ़ोटो’ में फ़ाइल जोड़ें।",
                      )}
                    </p>
                  )}
                  {files.map((f) => (
                    <label key={f.id} className="checkbox">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={settings.files.includes(f.id)}
                        onChange={(e) =>
                          change({
                            ...settings,
                            files: e.target.checked
                              ? [...settings.files, f.id]
                              : settings.files.filter((i) => i !== f.id),
                          })
                        }
                      />
                      {f.name} · {f.date}{" "}
                      <a
                        href={"/api/file/" + f.id}
                        target="_blank"
                        rel="noopener"
                      >
                        {l("Check", "देखें")}
                      </a>
                    </label>
                  ))}
                </details>
                <div className="actions">
                  {data.login && (
                    <button
                      className="btn primary"
                      disabled={busy || !changed}
                      onClick={() => act("edit")}
                    >
                      {l("Save sharing", "दिखाने की सेटिंग सेव करें")}
                    </button>
                  )}
                  <button
                    className={data.login ? "btn" : "btn primary"}
                    disabled={busy}
                    onClick={() => act("issue")}
                  >
                    {data.login
                      ? l("Reset login", "नया लॉगिन दें")
                      : l("Create login link", "लॉगिन लिंक बनाएँ")}
                  </button>
                  {data.login && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => act("close")}
                    >
                      {l("Revoke access", "लॉगिन बंद करें")}
                    </button>
                  )}
                </div>
                {link && (
                  <div className="homeNotice">
                    <p>
                      {l(
                        "One use within 24 hours. The first person to open it and set a password controls this account. Send only to your customer. This private preview also requires host access.",
                        "यह लिंक 24 घंटे में एक बार चलेगा। पहले पासवर्ड बनाने वाला व्यक्ति खाता खोल पाएगा। सिर्फ़ सही ग्राहक को दें। इस निजी डेमो में साइट खोलने की अनुमति भी चाहिए।",
                      )}
                    </p>
                    <input
                      aria-label={l("Login link", "लॉगिन लिंक")}
                      readOnly
                      value={link}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <button
                      className="btn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          say(l("Copied", "कॉपी हो गया"));
                        } catch {
                          say(
                            l("Select and copy the link", "लिंक चुनकर कॉपी करें"),
                          );
                        }
                      }}
                    >
                      <Copy size={16} />
                      {l("Copy login link", "लिंक कॉपी करें")}
                    </button>
                  </div>
                )}
                {data.login && (
                  <a
                    href="/customer"
                    target="_blank"
                    rel="noopener"
                    className="textlink"
                  >
                    {l("Open customer sign-in", "ग्राहक का लॉगिन पेज देखें")}
                  </a>
                )}
              </>
            )}
            {msg && <p role="status">{msg}</p>}
            {data?.login && (
              <form
                className="homeSend"
                onSubmit={(e) => {
                  e.preventDefault();
                  act("message");
                }}
              >
                <input
                  placeholder={l("Message to customer", "ग्राहक को संदेश लिखें")}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => write(e.target.value)}
                />
                <button className="btn" disabled={busy || !note.trim()}>
                  {l("Send", "भेजें")}
                </button>
              </form>
            )}
            {data && <Thread owner notes={data.notes} hi={hi} />}
          </div>
        </Modal>
      )}
    </>
  );
}
