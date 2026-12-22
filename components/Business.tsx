import { ManageWork, mediaData } from "./Portfolio";
import { introduction } from "../domain/portfolio";
import WhatsAppIcon from "./WhatsAppIcon";
import ShareQR from "./ShareQR";
import { useEffect, useState } from "react";
import {
  Phone,
  Share2,
  Copy,
  ChevronRight,
  RefreshCw,
  ArrowUpRight,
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
  const url =
    location.origin +
    (link === "portfolio" ? "/portfolio" : "/recommend#" + link);
  const text = hi
    ? name +
      " से घर बनवाने या मरम्मत के बारे में बात करें। डिज़ाइन देखने और फ़ोन का समय बताने के लिए लिंक खोलें।"
    : "Planning home improvements or a new house? See " + name + "'s work and request a call.";
  return (
    <div className="shareBuilder">
      <strong>
        {owner
          ? hi
            ? "आपका परिचय लिंक"
            : "Your business link"
          : hi
            ? "किसी परिचित को घर का काम करवाना है?"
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
          <WhatsAppIcon />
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
    [summary, setSummary] = useState<{ published: boolean; count: number }>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [edit, change] = useState(false),
    [filter, filterBy] = useState("all");
  async function run(body: object) {
    wait(true);
    fail("");
    try {
      const result = await api<Inbox>("business", body);
      set(result);
      change(false);
      return true;
    } catch (e) {
      fail(
        (e as Error).message === "FILE"
          ? l(
              "Choose a smaller JPEG, PNG or WebP.",
              "सही JPG, PNG या WebP फ़ोटो चुनें। पोर्टफोलियो में MP4 भी डाल सकते हैं।",
            )
          : l("Check the fields and try again.", "जानकारी जाँचकर फिर कोशिश करें।"),
      );
      return false;
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let active = true;
    api<{ published: boolean; count: number }>("business", { op: "summary" })
      .then(info => { if (active) setSummary(info); })
      .catch(() => {}); // Opening the inbox always fetches the latest details.
    return () => { active = false; };
  }, []);
  const card = data?.card,
    leads = data?.leads || [],
    count = data ? leads.filter((x) => x.status === "new").length : summary?.count ?? 0;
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
  const intro = introduction(hi);
  const defaults = data?.portfolio && !card?.link && !card?.work ? intro : card;
  const freshURL = data?.portfolio && !data?.paused && !card?.link;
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
          <strong>
            {l("Portfolio & enquiries", "पोर्टफोलियो और नए काम की पूछताछ")}
          </strong>
          <small>
            {(card ? card.link : summary?.published)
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
          title={l("Portfolio & enquiries", "पोर्टफोलियो और नए काम की पूछताछ")}
          dismiss={() => {
            if (!busy) show(false);
          }}
        >
          <div className="homeForm">
            {busy && !data && <div className="loader" role="status" aria-label={l("Loading", "खुल रहा है")} />}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {!!leads.length && (
              <button
                type="button"
                className="btn primary"
                onClick={() =>
                  document
                    .getElementById("pfInbox")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                <Phone size={17} />
                {l("Go to enquiries", "पूछताछ देखें")} · {leads.length}
              </button>
            )}
            {data?.portfolio && !data.paused && (
              <div className="homeNotice">
                <strong>{l("Public portfolio", "ग्राहकों का पोर्टफोलियो")}</strong>
                <a
                  className="textlink"
                  target="_blank"
                  rel="noopener noreferrer"
                  href="/portfolio"
                >
                  {l("View website", "ग्राहक का पेज देखें")}{" "}
                  <ArrowUpRight size={16} />
                </a>
                <div>
                  <a className="textlink" target="_blank" rel="noopener noreferrer" href="/portfolio#card">
                    {l("Get visiting card (PNG or PDF)", "विज़िटिंग कार्ड सेव करें (PNG या PDF)")} <ArrowUpRight size={16}/>
                  </a>
                </div>
                <p>
                  {card?.listed
                    ? l(
                        "Your published card, gallery and selected reviews are on this page.",
                        "आपका परिचय, काम और चुने हुए रिव्यू इस पेज पर दिखते हैं।",
                      )
                    : l(
                        "This page uses the Manohar Babu introduction and design examples. Call requests appear below.",
                        "इस पेज पर मनोहर बाबू का परिचय और डिज़ाइन के नमूने हैं। फ़ोन करने की रिक्वेस्ट नीचे मिलेगी।",
                      )}
                </p>
              </div>
            )}
            {freshURL && (
              <details>
                <summary>
                  {l("Share or pause the website", "लिंक भेजें या पेज बंद करें")}
                </summary>
                <ShareCard name={intro.name} link="portfolio" hi={hi} owner />
                <button
                  className="textlink"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        l(
                          "Stop website enquiries and hide the page?",
                          "पोर्टफोलियो और नई पूछताछ बंद करें?",
                        ),
                      )
                    )
                      run({ op: "hide" });
                  }}
                >
                  {l("Pause website", "पेज बंद करें")}
                </button>
              </details>
            )}
            {card &&
              (!card.link || edit ? (
                <form
                  className="homeForm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const file = f.get("photo") as File;
                    let photo;
                    if (file?.size) {
                      wait(true);
                      try {
                        photo = await mediaData(file, false);
                      } catch {
                        wait(false);
                        fail(
                          l(
                            "Choose a JPG, PNG or WebP up to 12 MB.",
                            "12 MB तक की JPG, PNG या WebP फ़ोटो चुनें।",
                          ),
                        );
                        return;
                      }
                    }
                    await run({
                      op: "publish",
                      info: {
                        listed: !!data?.portfolio && f.has("listed"),
                        ...Object.fromEntries(
                          ["name", "phone", "area", "work"].map((k) => [
                            k,
                            f.get(k),
                          ]),
                        ),
                      },
                      consent: f.has("consent"),
                      photo,
                      remove: f.has("remove"),
                    });
                  }}
                >
                  <p>
                    {l(
                      "Only add information that may appear on the public link.",
                      "सिर्फ़ वही जानकारी भरें जिसे आप परिचय का लिंक खोलने वाले लोगों को दिखाना चाहते हैं।",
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
                        hi && defaults?.name === "Manohar Babu"
                          ? "मनोहर बाबू"
                          : defaults?.name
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
                      defaultValue={defaults?.area}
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
                      defaultValue={defaults?.work}
                      placeholder={l(
                        "Tell people about your work",
                        "जैसे, नींव से छत तक घर बनाना या पुराना घर ठीक करना",
                      )}
                    />
                  </label>
                  <label className="field">
                    {l(
                      "Public phone and WhatsApp, optional",
                      "फ़ोन और WhatsApp दिखाना चाहें तो 10 अंक लिखें",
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
                  {data?.portfolio && (
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        name="listed"
                        defaultChecked={!!card.listed}
                      />
                      {l(
                        "Also show this information, selected reviews and portfolio media on the public website.",
                        "ये जानकारी, चुने रिव्यू और काम की तस्वीरें व वीडियो मुख्य पोर्टफोलियो पेज पर भी दिखाएँ।",
                      )}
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
                  <ShareCard
                    name={card.name}
                    link={
                      data?.portfolio && card.listed ? "portfolio" : card.link
                    }
                    hi={hi}
                    owner
                  />
                  {data && (
                    <ManageWork l={l} data={data} run={run} busy={busy} />
                  )}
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
            <div
              id="pfInbox"
              className="between"
              style={{ scrollMarginTop: 80 }}
            >
              <strong>
                {l("Requests for a call", "इनसे बात करें")} · {leads.length}
              </strong>
              <button className="textlink" onClick={() => run({ op: "read" })}>
                <RefreshCw size={16} />
                {l("Refresh", "दोबारा देखें")}
              </button>
            </div>
            {leads.length > 0 && (
              <label className="field">
                {l("Show requests", "पूछताछ छाँटें")}
                <select
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
                >
                  <option value="all">
                    {l("All", "सभी")} · {leads.length}
                  </option>
                  {Object.entries(status).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v} · {leads.filter((x) => x.status === k).length}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
            {filter !== "all" && !leads.some((x) => x.status === filter) && (
              <p>
                {l(
                  "No enquiries at this stage.",
                  "इस स्थिति में अभी कोई पूछताछ नहीं है।",
                )}
              </p>
            )}
            {leads
              .filter((x) => filter === "all" || x.status === filter)
              .map((x) => (
                <div className="homeNotice" key={x.id}>
                  <strong>
                    {x.name} · {x.area}
                  </strong>
                  <p style={{ whiteSpace: "pre-line" }}>{x.work}</p>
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
