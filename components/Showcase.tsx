"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle,
  ClipboardList,
  Download,
  FileText,
  QrCode,
  HardHat,
  House,
  Images,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  UserRound,
  Expand,
  X,
  FileCheck2,
} from "lucide-react";
import { customerAPI, type Card } from "../domain/customer";
import { introduction } from "../domain/portfolio";
import { PublicWork } from "./Portfolio";
import "../app/portfolio/portfolio.css";

type L = (en: string, hi: string) => string;
type Photo = { src: string; title: string; note: string; example: boolean };
function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}
export default function Showcase({ website = false }: { website?: boolean }) {
  const [hi, language] = useState(true),
    [reload, retry] = useState(0);
  const [page, load] = useState<
    { card: Card; key: string } | null | undefined
  >();
  const l: L = (e, h) => (hi ? h : e);
  useEffect(() => {
    let revision = 0;
    const fetchCard = () => {
      const link = website ? "portfolio" : location.hash.slice(1);
      const id = ++revision;
      load(undefined);
      customerAPI<Card>("visit", { link })
        .then((card) => {
          if (id === revision) load({ card, key: link });
        })
        .catch(() => {
          if (id === revision) load(null);
        });
    };
    fetchCard();
    if (!website) window.addEventListener("hashchange", fetchCard);
    return () => {
      revision++;
      window.removeEventListener("hashchange", fetchCard);
    };
  }, [website, reload]);
  return (
    <div role="main" className="pf" lang={hi ? "hi" : "en"}>
      {page ? (
        <Site
          key={page.key}
          card={
            page.card.link === "portfolio"
              ? { ...introduction(hi), link: "portfolio" }
              : page.card
          }
          route={page.key}
          hi={hi}
          l={l}
          toggle={() => language(!hi)}
        />
      ) : (
        <div className="pfWait" role="status">
          <House size={42} />
          {page === null ? (
            <>
              <h2>
                {l("Portfolio unavailable", "पोर्टफोलियो अभी नहीं खुल रहा है")}
              </h2>
              <p>
                {l(
                  "Try again or ask for a fresh link.",
                  "दोबारा कोशिश करें या नया लिंक माँगें।",
                )}
              </p>
              <button className="pfCta" onClick={() => retry((n) => n + 1)}>
                {l("Try again", "फिर कोशिश करें")}
              </button>
            </>
          ) : (
            <p>{l("Opening portfolio…", "पोर्टफोलियो खुल रहा है…")}</p>
          )}
        </div>
      )}
    </div>
  );
}
function Site({
  card,
  route,
  hi,
  l,
  toggle,
}: {
  card: Card;
  route: string;
  hi: boolean;
  l: L;
  toggle: () => void;
}) {
  const [slide, setSlide] = useState(0),
    [selected, pick] = useState<number>(),
    [zoom, focus] = useState<Photo>(),
    [copied, copy] = useState(false);
  const lightbox = useRef<HTMLDialogElement>(null);
  const built: Photo[] = card.photo
    ? [
        {
          src: "/api/customer/picture/" + card.link,
          title: card.name,
          note: card.area,
          example: false,
        },
      ]
    : [];
  for (const row of card.gallery ?? [])
    if (row.mime.startsWith("image/"))
      built.push({
        src: "/api/customer/sample/" + card.link + "/" + row.id,
        title: row.title,
        note: card.area,
        example: false,
      });
  const ideas: Photo[] = [
    {
      src: "/verandah.webp",
      title: l("A home with a verandah", "बरामदे वाला घर"),
      note: l(
        "A shaded entrance, an open courtyard and a single level.",
        "एक मंज़िल, छायादार बैठक और खुला आँगन।",
      ),
      example: true,
    },
    {
      src: "/finished-example.webp",
      title: l("Three-storey home", "तीन मंज़िल का घर"),
      note: l(
        "Covered parking and open balconies for the family.",
        "नीचे गाड़ी की जगह और ऊपर खुली बालकनी।",
      ),
      example: true,
    },
    {
      src: "/demo-ai.png",
      title: l("A quiet bedroom", "बेडरूम की सजावट"),
      note: l(
        "A window by the bed, soft light and wood finishes.",
        "खिड़की के पास बिस्तर, हल्की रोशनी और लकड़ी की सजावट।",
      ),
      example: true,
    },
  ];
  const photos = [...built, ...ideas],
    current = photos[slide];
  const url =
    location.origin +
    (route === "portfolio" ? "/portfolio" : "/recommend#" + route);
  const text =
    l(
      "Planning a home? See the designs and contact ",
      "घर बनवाना है? डिज़ाइन देखें और बात करें · ",
    ) +
    card.name +
    " · " +
    card.area;
  const whatsapp =
    "https://wa.me/?text=" + encodeURIComponent(text + " " + url);
  const contact =
    "https://wa.me/91" +
    card.phone +
    "?text=" +
    encodeURIComponent(
      l(
        "Hello, I would like to discuss building a home.",
        "नमस्ते, मुझे घर बनवाने के बारे में बात करनी है।",
      ) + (selected === undefined ? "" : " " + ideas[selected].title),
    );
  const call = () => jump("callback");
  const select = (i: number) => {
    pick(i);
    call();
  };
  const open = (photo: Photo) => {
    focus(photo);
    lightbox.current?.showModal();
  };
  const label = l("AI design example", "AI डिज़ाइन का नमूना");
  useEffect(() => {
    document.title = card.name + " · " + card.area;
  }, [card.name, card.area]);
  // The printed card points only to the stable public website, never a referral.
  const publicSite = route === "portfolio";
  useEffect(() => {
    if (publicSite && location.hash === "#card")
      document.getElementById("card")?.scrollIntoView({ block: "center" });
  }, [publicSite]);
  async function share() {
    if (navigator.share)
      try {
        await navigator.share({ title: card.name, text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    try {
      await navigator.clipboard.writeText(url);
      copy(true);
    } catch {
      prompt(l("Copy link", "लिंक कॉपी करें"), url);
    }
  }
  return (
    <>
      <div role="banner" className="pfWrap pfHeader">
        <div className="pfMark">
          <svg viewBox="0 0 52 52" width="47" height="47" aria-hidden="true">
            <path
              d="M3 46V20L25 4l23 16v26H35V27l-10-7-9 7v19Z"
              fill="#153f38"
            />
            <path d="M21 46V30l4-3 5 3v16Z" fill="#b85a31" />
          </svg>
          <div>
            <b>{card.name}</b>
            <small>{l("Home construction", "भवन निर्माण ठेकेदार")}</small>
          </div>
        </div>
        <div role="navigation" className="pfNav">
          <button onClick={() => jump("pfIdeas")}>
            {l("Designs", "डिज़ाइन")}
          </button>
          <button onClick={() => jump("pfSteps")}>
            {l("How we work", "काम का तरीका")}
          </button>
          {publicSite && (
            <a href="#card">
              <QrCode size={16} />
              {l("QR card", "QR कार्ड")}
            </a>
          )}
          <a href="/customer">
            <UserRound size={16} />
            {l("Customer login", "ग्राहक लॉगिन")}
          </a>
        </div>
        <div className="pfTools">
          <button onClick={toggle}>{hi ? "English" : "हिंदी"}</button>
          <button
            className="pfOutline"
            onClick={share}
            aria-label={l("Share portfolio", "पोर्टफोलियो शेयर करें")}
          >
            {copied ? <Check size={17} /> : <Share2 size={17} />}
            <span>
              {copied ? l("Copied", "कॉपी हुआ") : l("Share", "शेयर करें")}
            </span>
          </button>
        </div>
      </div>
      <section className="pfWrap pfHero">
        <div className="pfCopy">
          <span className="pfKicker">
            <MapPin size={17} />
            {card.area}
          </span>
          <h1>
            {l("Your home,", "आपका घर,")}
            <br />
            <em>{l("your way.", "आपके हिसाब से।")}</em>
          </h1>
          <p>{card.work}</p>
          <div className="pfButtons">
            <button className="pfCta" onClick={call}>
              <Phone size={18} />
              {l("Discuss your home", "घर की बात करें")}
            </button>
            <button
              className="pfLink"
              onClick={() => jump(card.gallery?.length ? "pfWork" : "pfIdeas")}
            >
              {card.gallery?.length
                ? l("See our work", "काम देखें")
                : l("See designs", "डिज़ाइन देखें")}{" "}
              <ArrowDown size={17} />
            </button>
          </div>
          {card.phone && (
            <div className="pfNumbers">
              <a href={"tel:+91" + card.phone}>
                <Phone size={16} />
                {card.phone}
              </a>
              <a href={contact} target="_blank" rel="noreferrer">
                <MessageCircle size={17} /> WhatsApp
              </a>
            </div>
          )}
        </div>
        <div className="pfHeroArt">
          <button
            type="button"
            className="pfImage"
            onClick={() => open(current)}
            aria-label={l("Enlarge image", "तस्वीर बड़ी करें")}
          >
            <img
              key={current.src}
              src={current.src}
              alt={current.title}
              fetchPriority="high"
            />
            <span>
              <Expand size={18} />
            </span>
          </button>
          <span className="pfBadge">
            {current.example ? label : l("Our work", "हमारा काम")}
          </span>
          <div className="pfSlide">
            <div aria-live="polite">
              <small>
                {String(slide + 1).padStart(2, "0")} /{" "}
                {String(photos.length).padStart(2, "0")}
              </small>
              <strong>{current.title}</strong>
            </div>
            <div>
              <button
                aria-label={l("Previous photo", "पिछली तस्वीर")}
                onClick={() =>
                  setSlide((slide + photos.length - 1) % photos.length)
                }
              >
                <ArrowLeft />
              </button>
              <button
                aria-label={l("Next photo", "अगली तस्वीर")}
                onClick={() => setSlide((slide + 1) % photos.length)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      {(!!card.gallery?.length || !!card.reviews?.length) && (
        <div id="pfWork" className="pfWrap pfWork">
          <PublicWork card={card} l={l} />
        </div>
      )}
      <section className="pfBand" id="pfSteps">
        <div className="pfWrap">
          <h2>{l("How we work", "काम कैसे होगा")}</h2>
          {(
            [
              [
                ClipboardList,
                l("Plan together", "ज़रूरत और नक्शा"),
                l(
                  "Discuss rooms, plot size and layout options.",
                  "प्लॉट का माप, कमरे और नक्शे के विकल्प देखें।",
                ),
              ],
              [
                FileCheck2,
                l("Review the cost", "खर्च की जानकारी"),
                l(
                  "Check materials and rates before agreeing.",
                  "मटेरियल और लेबर का रेट देखकर काम तय करें।",
                ),
              ],
              [
                HardHat,
                l("Follow construction", "साइट की खबर"),
                l(
                  "See shared photos and updates in your login.",
                  "अपने लॉगिन में साइट की फ़ोटो और काम की जानकारी देखें।",
                ),
              ],
            ] as const
          ).map(([Icon, title, note]) => (
            <div key={String(title)}>
              <Icon size={26} />
              <div>
                <h3>{String(title)}</h3>
                <p>{String(note)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section id="pfIdeas" className="pfWrap pfIdeas">
        <span className="pfKicker">
          <Images size={17} />
          {l("Design inspiration", "डिज़ाइन के नमूने")}
        </span>
        <h2>{l("Which style feels like home?", "आपको कैसा घर पसंद है?")}</h2>
        <p>
          {l(
            "These AI images are examples. Your plan and estimate depend on site measurements.",
            "ये AI से बने नमूने हैं। आपका नक्शा और खर्च साइट की माप के बाद तय होगा।",
          )}
        </p>
        <div className="pfCards">
          {ideas.map((idea, i) => (
            <article key={idea.src}>
              <button
                className="pfImage"
                aria-label={idea.title}
                onClick={() => open(idea)}
              >
                <img loading="lazy" src={idea.src} alt={idea.title} />
                <span>
                  <Expand size={17} />
                </span>
              </button>
              <h3>{idea.title}</h3>
              <p>{idea.note}</p>
              <button className="pfLink" onClick={() => select(i)}>
                {selected === i ? <Check size={17} /> : null}
                {l("Ask about this style", "ऐसा काम चाहिए")}{" "}
                <ArrowUpRight size={17} />
              </button>
            </article>
          ))}
        </div>
      </section>
      <section className="pfWrap pfEnquiry" id="callback">
        <div>
          <span className="pfKicker">
            <Phone size={17} />
            {card.name}
          </span>
          <h2>{l("Let’s talk about your plot", "अपने घर की बात करें")}</h2>
          <p>
            {l(
              "Leave your number to request a call. A neighbourhood or village name is enough. Please skip your full address.",
              "फ़ोन पर बात करने के लिए अपना नंबर छोड़ें। सिर्फ़ गाँव या मोहल्ला लिखें। पूरा पता देने की ज़रूरत नहीं है।",
            )}
          </p>
          {card.phone && (
            <a
              className="pfCta"
              href={contact}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={19} />
              {l("Chat on WhatsApp", "WhatsApp पर बात करें")}
            </a>
          )}
        </div>
        <Enquiry
          l={l}
          name={card.name}
          route={route}
          idea={selected === undefined ? "" : ideas[selected].title}
          clear={() => pick(undefined)}
        />
      </section>
      {publicSite && (
        <section
          id="card"
          className="pfWrap pfVisiting"
          aria-labelledby="card-title"
        >
          <img
            src="/manohar-babu-card.png"
            alt={l(
              "Manohar Babu, home construction in Mirzapur. Scan to open the portfolio.",
              "मनोहर बाबू, भवन निर्माण ठेकेदार, मिर्ज़ापुर। पोर्टफोलियो खोलने के लिए QR स्कैन करें।",
            )}
            width={2100}
            height={1200}
            loading="lazy"
          />
          <div>
            <h2 id="card-title">
              {l("Digital visiting card", "डिजिटल विज़िटिंग कार्ड")}
            </h2>
            <p>
              {l(
                "Scan to open the portfolio. Save the image for WhatsApp or print the PDF.",
                "QR स्कैन करने पर पोर्टफोलियो खुलेगा। WhatsApp के लिए तस्वीर और प्रिंट के लिए PDF सेव करें।",
              )}
            </p>
            <div className="pfButtons">
              <a
                className="pfCta"
                href="/manohar-babu-card.png"
                download="Manohar-Babu.png"
              >
                <Download size={18} />
                {l("Save image (PNG)", "तस्वीर सेव करें (PNG)")}
              </a>
              <a
                className="pfOutline"
                href="/manohar-babu-card.pdf"
                download="Manohar-Babu.pdf"
              >
                <FileText size={18} />
                {l("Print PDF", "प्रिंट के लिए PDF")}
              </a>
            </div>
          </div>
        </section>
      )}
      <div role="contentinfo" className="pfWrap pfFooter">
        <div>
          <strong>
            {l("Know someone planning a home?", "किसी परिचित को घर बनवाना है?")}
          </strong>
          <p>
            {l(
              "Share this public page with them.",
              "उनके साथ यह पोर्टफोलियो शेयर करें।",
            )}
          </p>
        </div>
        <div className="pfButtons">
          <a href={whatsapp} target="_blank" rel="noreferrer" className="pfCta">
            <MessageCircle size={17} /> WhatsApp
          </a>
          <button className="pfOutline" onClick={share}>
            <Share2 size={16} />
            {copied ? l("Copied", "कॉपी हुआ") : l("Share", "शेयर करें")}
          </button>
          <a href="/customer" className="pfLink">
            <UserRound size={16} />
            {l("Customer login", "ग्राहक लॉगिन")}
          </a>
        </div>
      </div>
      <dialog
        className="pfZoom"
        ref={lightbox}
        onClose={() => focus(undefined)}
      >
        {zoom && (
          <>
            <img src={zoom.src} alt={zoom.title} />
            <div>
              <b>
                {zoom.title} ·{" "}
                {zoom.example ? label : l("Our work", "हमारा काम")}
              </b>
              <button
                aria-label={l("Close", "बंद करें")}
                onClick={() => lightbox.current?.close()}
              >
                <X />
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

function Enquiry({
  l,
  name,
  route,
  idea,
  clear,
}: {
  l: L;
  name: string;
  route: string;
  idea: string;
  clear: () => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [sent, done] = useState(false);
  const prefix = idea ? l("Design", "डिज़ाइन") + " · " + idea + "\n" : "";
  const [work, write] = useState("");
  if (sent)
    return (
      <div className="pfSuccess" role="status">
        <CheckCircle size={34} />
        <h3>{l("Request received", "आपका नंबर पहुँच गया है")}</h3>
        <p>
          {name}
          {l(" has received your request.", " को आपकी जानकारी मिल गई है।")}
        </p>
        <button
          type="button"
          className="pfLink"
          onClick={() => {
            write("");
            clear();
            done(false);
          }}
        >
          {l("Make another enquiry", "दूसरी पूछताछ करें")} <ArrowRight size={16} />
        </button>
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        wait(true);
        fail("");
        try {
          await customerAPI("visit", {
            link: route,
            lead: {
              name: data.get("name"),
              phone: data.get("phone"),
              area: data.get("area"),
              work: prefix + work.trim(),
              consent: data.has("consent"),
            },
          });
          done(true);
        } catch (e) {
          fail((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <div className="pfFields">
        <label>
          {l("Name", "आपका नाम")}
          <input
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={90}
          />
        </label>
        <label>
          {l("Mobile", "मोबाइल नंबर")}
          <input
            type="tel"
            name="phone"
            autoComplete="tel-national"
            inputMode="numeric"
            required
            maxLength={10}
            pattern="[6-9][0-9]{9}"
            placeholder={l("10 digits", "10 अंक")}
          />
        </label>
      </div>
      <label>
        {l("Locality or village", "मोहल्ला या गाँव")}
        <input name="area" required minLength={2} maxLength={100} />
      </label>
      {idea && (
        <button className="pfChoice" type="button" onClick={clear}>
          {idea}
          <X size={16} />
        </button>
      )}
      <label>
        {l("What would you like built?", "क्या काम करवाना है?")}
        {idea ? l(" (optional)", " (चाहें तो)") : ""}
        <textarea
          name="work"
          value={work}
          onChange={(e) => write(e.target.value)}
          maxLength={400}
          minLength={2}
          required={!idea}
          placeholder={l(
            "Plot size, rooms or good time to call",
            "जैसे 20 × 50 में दो कमरे बनवाने हैं। शाम को फ़ोन करें।",
          )}
        />
      </label>
      <label className="pfConsent">
        <input name="consent" type="checkbox" required />
        <span>
          {l(
            "Share these details and allow a call from ",
            "मैं अपनी जानकारी साझा करने और फ़ोन पर बात करने की अनुमति देता हूँ · ",
          )}
          {name}
        </span>
      </label>
      {error && (
        <p role="alert">
          {error === "WAIT"
            ? l("Please try again later.", "कुछ देर बाद फिर कोशिश करें।")
            : error === "MISSING"
              ? l("This page is no longer available.", "यह लिंक अब बंद है।")
              : l(
                  "Could not send. Check your details and connection.",
                  "जानकारी नहीं पहुँची। नंबर और इंटरनेट जाँचकर फिर कोशिश करें।",
                )}
        </p>
      )}
      <button className="pfCta" disabled={busy}>
        {busy
          ? l("Sending…", "भेज रहे हैं…")
          : l("Request a call", "फ़ोन करने के लिए कहें")}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
