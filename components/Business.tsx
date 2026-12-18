import {ManageWork} from "./Portfolio"
import ShareQR from "./ShareQR";
import { useEffect, useState } from "react";
import {
  Phone,
  Share2,
  Copy,
  ChevronRight,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { customerAPI as api, type Inbox, type Lead } from "../domain/customer";
import { Modal, useApp } from "./ui";
export function ShareCard({
  name,
  link,
  hi,
  owner = false,
}: {
  name: string;
  link: string;
  hi: boolean;
  owner?: boolean;
}) {
  const [copied, copy] = useState(false);
  const url = location.origin + "/recommend#" + link;
  const text = hi
    ? name +
      " से घर बनवाने की बात करनी हो तो यहाँ इनका काम देखें और बात करने के लिए अपना नंबर छोड़ें।"
    : "Planning a home? See " + name + "'s work and request a call.";
  return (
    <div className="shareBuilder">
      <strong>
        {owner
          ? hi
            ? "आपका परिचय लिंक"
            : "Your business link"
          : hi
            ? "किसी परिचित को घर बनवाना है?"
            : "Know someone building a home?"}
      </strong>
      <p>
        {hi
          ? name +
            " का परिचय भेजें। इसमें ग्राहक का नाम, घर का नक्शा और हिसाब नहीं जाएगा।"
          : "Share " + name + "'s card. Customer information stays private."}
      </p>
      <div className="actions">
        <a
          className="btn shareGreen"
          target="_blank"
          rel="noopener noreferrer"
          href={"https://wa.me/?text=" + encodeURIComponent(text + " " + url)}
        >
          <MessageCircle size={17} />
          WhatsApp
        </a>
        <button
          className="btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              copy(true);
            } catch {
              prompt(hi ? "लिंक कॉपी करें" : "Copy link", url);
            }
          }}
        >
          <Copy size={15} />
          {copied
            ? hi
              ? "कॉपी हुआ"
              : "Copied"
            : hi
              ? "लिंक कॉपी करें"
              : "Copy link"}
        </button>
        <a
          className="textlink"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {hi ? "पहले देखें" : "Preview"}
        </a>
      </div>
      <ShareQR url={url} name={name} hi={hi} />
    </div>
  );
}
export default function Business() {
  const { hi, l, state, save } = useApp(),
    [open, show] = useState(false),
    [data, set] = useState<Inbox>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [edit, change] = useState(false);
  async function run(body: object) {
    wait(true);
    fail("");
    try {
      const result = await api<Inbox>("business", body);
      set(result);
      change(false);
    } catch (e) {
      fail(
        (e as Error).message === "FILE"
          ? l(
              "Choose a smaller JPEG, PNG or WebP.",
              "सही JPG, PNG या WebP फ़ोटो चुनें। पोर्टफोलियो में MP4 भी डाल सकते हैं।",
            )
          : l("Check the fields and try again.", "जानकारी जाँचकर फिर कोशिश करें।"),
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run({ op: "read" });
  }, []);
  const card = data?.card,
    leads = data?.leads || [],
    count = leads.filter((x) => x.status === "new").length;
  const status = {
    new: l("New", "नई पूछताछ"),
    called: l("Contacted", "बात हुई"),
    won: l("Won", "काम मिला"),
    closed: l("Closed", "बात खत्म"),
  };
  async function add(x: Lead) {
    if (
      !confirm(
        l("Add this person to Clients?", "इनका नाम और नंबर ग्राहकों में जोड़ें?"),
      )
    )
      return;
    await save({
      action: "client",
      data: { name: x.name, phone: x.phone, address: x.area, notes: x.work },
    });
  }
  return (
    <>
      <button
        className="manageHome businessStrip"
        onClick={() => {
          show(true);
          run({ op: "read" });
        }}
      >
        <Share2 size={19} />
        <span>
          <strong>{l("Referrals & new enquiries", "नए काम की पूछताछ")}</strong>
          <small>
            {card?.link
              ? l("See requests and share your card", "फ़ोन नंबर देखें या परिचय भेजें")
              : l(
                  "Make a business card your customers can share",
                  "अपना परिचय बनाएँ जिसे ग्राहक आगे भेज सकें",
                )}
          </small>
        </span>
        {count > 0 && (
          <b>
            {count} {l("new", "नई")}
          </b>
        )}
        <ChevronRight size={17} />
      </button>
      {open && (
        <Modal
          wide
          title={l("Referrals & new enquiries", "नए काम की पूछताछ")}
          dismiss={() => {
            if (!busy) show(false);
          }}
        >
          <div className="homeForm">
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {card &&
              (!card.link || edit ? (
                <form
                  className="homeForm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const file = f.get("photo") as File;
                    if (file?.size > 2900000) {
                      fail(
                        l(
                          "Photo must be below 2.9 MB",
                          "2.9 MB से छोटी फ़ोटो लें।",
                        ),
                      );
                      return;
                    }
                    const photo = file?.size
                      ? await new Promise<string>((resolve) => {
                          const reader = new FileReader();
                          reader.onload = () =>
                            resolve(String(reader.result).split(",")[1]);
                          reader.readAsDataURL(file);
                        })
                      : undefined;
                    await run({
                      op: "publish",
                      info: Object.fromEntries(
                        ["name", "phone", "area", "work"].map((k) => [
                          k,
                          f.get(k),
                        ]),
                      ),
                      consent: f.has("consent"),
                      photo,
                      remove: f.has("remove"),
                    });
                  }}
                >
                  <p>
                    {l(
                      "Anyone who can open this link can see the following information. A private preview requires access to this host.",
                      "लिंक खोलने वाले ये बातें देखेंगे। अभी यह निजी डेमो है। बाहर के लोगों को भी साइट खोलने की अनुमति चाहिए।",
                    )}
                  </p>
                  <label className="field">
                    {l("Name to display", "किस नाम से काम करते हैं")}
                    <input
                      required
                      name="name"
                      minLength={2}
                      maxLength={90}
                      defaultValue={
                        hi && card.name === "Manohar Babu"
                          ? "मनोहर बाबू"
                          : card.name
                      }
                    />
                  </label>
                  <label className="field">
                    {l("Where you work", "कहाँ-कहाँ काम लेते हैं")}
                    <input
                      required
                      name="area"
                      minLength={2}
                      maxLength={100}
                      defaultValue={card.area}
                      placeholder={l("Town or district", "शहर, कस्बा या ज़िला")}
                    />
                  </label>
                  <label className="field">
                    {l("Work you take on", "कौन-कौन से काम करते हैं")}
                    <textarea
                      required
                      name="work"
                      minLength={2}
                      maxLength={450}
                      defaultValue={card.work}
                      placeholder={l(
                        "Tell people about your work",
                        "जैसे, नींव से छत तक घर बनाना या पुराना घर ठीक करना",
                      )}
                    />
                  </label>
                  <label className="field">
                    {l(
                      "Optional public phone, 10 digits",
                      "फ़ोन दिखाना चाहें तो 10 अंक लिखें",
                    )}
                    <input
                      type="tel"
                      name="phone"
                      pattern="[6-9][0-9]{9}"
                      defaultValue={card.phone}
                    />
                  </label>
                  <label className="field">
                    {l(
                      "Photo of your work · optional",
                      "अपने काम की फ़ोटो · चाहें तो डालें",
                    )}
                    <input
                      name="photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                    />
                  </label>
                  {card.photo && (
                    <label className="checkbox">
                      <input type="checkbox" name="remove" />
                      {l("Remove old photo", "पुरानी फ़ोटो हटाएँ")}
                    </label>
                  )}
                  <label className="checkbox">
                    <input type="checkbox" required name="consent" />
                    {l(
                      "I have permission to show this information and photo on my card.",
                      "मैंने जानकारी जाँच ली है। इसे और फ़ोटो को दिखाने की अनुमति है।",
                    )}
                  </label>
                  <div className="actions">
                    <button className="btn primary" disabled={busy}>
                      {edit
                        ? l("Save changes", "बदलाव सेव करें")
                        : l("Enable sharing", "परिचय का लिंक चालू करें")}
                    </button>
                    {edit && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => change(false)}
                      >
                        {l("Cancel", "वापस")}
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <>
                  <ShareCard name={card.name} link={card.link} hi={hi} owner />
                  {data&&<ManageWork l={l} data={data} run={run} busy={busy}/>}
                  <div className="actions">
                    <button className="btn" onClick={() => change(true)}>
                      {l("Edit card", "परिचय बदलें")}
                    </button>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            l(
                              "Disable all links, delete portfolio media and hide reviews?",
                              "सभी परिचय लिंक बंद करें? परिचय की फ़ोटो और वीडियो हट जाएँगे और रिव्यू छिप जाएँगे।",
                            ),
                          )
                        )
                          run({ op: "hide" });
                      }}
                    >
                      {l("Disable link", "परिचय लिंक बंद करें")}
                    </button>
                  </div>
                </>
              ))}
            <div className="between">
              <strong>
                {l("Requests for a call", "इनसे बात करें")} · {leads.length}
              </strong>
              <button className="textlink" onClick={() => run({ op: "read" })}>
                <RefreshCw size={16} />
                {l("Refresh", "दोबारा देखें")}
              </button>
            </div>
            {leads.length > 0 && (
              <div className="leadCounts">
                {(Object.keys(status) as Lead["status"][]).map((k) => (
                  <div key={k}>
                    <b>{leads.filter((x) => x.status === k).length}</b>
                    {status[k]}
                  </div>
                ))}
              </div>
            )}
            {!leads.length && (
              <p>{l("No requests yet", "अभी किसी ने नंबर नहीं छोड़ा है।")}</p>
            )}
            {leads.map((x) => (
              <div className="homeNotice" key={x.id}>
                <strong>
                  {x.name} · {x.area}
                </strong>
                <p>{x.work}</p>
                <small>
                  {new Date(x.at).toLocaleDateString(hi ? "hi-IN" : "en-IN")}
                </small>
                <div className="actions">
                  <a className="btn" href={"tel:+91" + x.phone}>
                    <Phone size={15} />
                    {x.phone}
                  </a>
                  <select
                    aria-label={l("Enquiry status", "बात कहाँ तक पहुँची")}
                    disabled={busy}
                    value={x.status}
                    onChange={(e) =>
                      run({ op: "update", id: x.id, status: e.target.value })
                    }
                  >
                    {Object.entries(status).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {!state.clients.some((c) => c.phone === x.phone) && (
                    <button className="textlink" onClick={() => add(x)}>
                      {l("Add to clients", "ग्राहक में जोड़ें")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
