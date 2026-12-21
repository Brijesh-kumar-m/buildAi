"use client";
import { useEffect, useState, useRef } from "react";
import {
  Menu,
  Globe2,
  PhoneCall,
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
  MapPin,
  Phone,
  Share2,
  UserRound,
  Expand,
  X,
  FileCheck2,
} from "lucide-react";
import { customerAPI, type Card } from "../domain/customer";
import { introduction, houseMark } from "../domain/portfolio";
import { PublicWork } from "./Portfolio";
import "../app/portfolio/portfolio.css";

type L = (en: string, hi: string) => string;
function services(l: L) {
  return [
    [
      l("New home", "नया घर"),
      l("From foundations to finishing", "नींव से फ़िनिशिंग तक"),
    ],
    [
      l("Add a room", "कमरा जोड़ना"),
      l("Bedroom, kitchen or bath", "बेडरूम, रसोई या बाथरूम"),
    ],
    [
      l("Add a floor", "एक और मंज़िल"),
      l("Plan an upper storey", "ऊपर की मंज़िल का काम"),
    ],
    [
      l("Renovation", "मरम्मत और सजावट"),
      l("Repairs, tiles or paint", "पुराना घर, टाइल्स या पुताई"),
    ],
  ];
}
// WhatsApp glyph from Simple Icons 13.21 (CC0), bundled without a third-party request.
function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function Mark() {
  return (
    <svg
      width="58"
      height="56"
      viewBox="0 0 64 60"
      aria-hidden="true"
      fill="currentColor"
    >
      <circle cx="44" cy="15" r="11" fill="#f88725" />
      <path d={houseMark.roof} />
      <path d={houseMark.walls} />
      <path fill="white" d={houseMark.window} />
    </svg>
  );
}
function WorkIcon({ index }: { index: number }) {
  return (
    <svg
      className="pfCraft"
      viewBox="0 0 64 60"
      width="62"
      height="58"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {
        [
          <g key="home">
            <path fill="#fff" d="M9 51V28L30 9l21 19v23z" />
            <path
              fill="#ffaf52"
              d="M3 29 30 5l12 11V9h7v13l9 8-4 4L30 13 7 34Z"
            />
            <path d="M16 51V34h10v17m7-17h11v9H33zM38.5 34v9M4 52h55" />
            <circle cx="30" cy="24" r="3" />
          </g>,
          <g key="add">
            <path fill="#fff" d="M7 18 32 6l24 11v25L31 55 7 43z" />
            <path fill="#ffbc6b" d="M7 18 31 30v25L7 43Z" />
            <path d="m7 18 24 12 25-13M31 30v25m-17-9V31l9 5v15M43 10v19M34 19h18" />
            <circle cx="45" cy="18" r="12" fill="white" />
            <path d="M45 12v12m-6-6h12" stroke="#dc5a10" strokeWidth="3" />
          </g>,
          <g key="floor">
            <path fill="#fff" d="M10 53V29h44v24zm3-25V10h34v18" />
            <path d="M5 53h54M17 53V38h10v15m8-15h12v9H35zm-15-11V16h17v11m-9-11v11M9 9h41" />
            <path fill="#ffb760" d="M6 26h51v6H6z" />
            <path d="M54 5v16M49 10l5-5 5 5" stroke="#dc5a10" strokeWidth="3" />
          </g>,
          <g key="roller" transform="rotate(-25 32 31)">
            <rect x="9" y="8" width="39" height="15" rx="3" fill="#ffb45a" />
            <path d="M48 15h6v14H30v8m-13-23h20" />
            <rect x="26" y="36" width="8" height="20" rx="3" fill="white" />
            <path d="M10 30q-6 8 0 8t0-8Z" fill="#ffb45a" />
          </g>,
        ][index]
      }
    </svg>
  );
}
type Photo = {
  src: string;
  mobile?: string;
  title: string;
  note: string;
  example: boolean;
};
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
          {website ? <Mark /> : <House size={42} />}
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
            <div className="pfLoading">
              <p>{l("Opening portfolio…", "पोर्टफोलियो खुल रहा है…")}</p>
              <span aria-hidden="true" />
            </div>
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
    [job, setJob] = useState(""),
    [menu, setMenu] = useState(false),
    [sent, done] = useState(false),
    [zoom, focus] = useState<Photo>(),
    [copied, copy] = useState(false);
  const lightbox = useRef<HTMLDialogElement>(null);
  const jobs = services(l);
  const jobName = job ? jobs[Number(job)][0] : "";
  const navTo = (id: string) => {
    setMenu(false);
    jump(id);
  };
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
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
      mobile: "/verandah-mobile.webp",
      title: l("A home with a verandah", "बरामदे वाला घर"),
      note: l(
        "A shaded entrance, an open courtyard and a single level.",
        "एक मंज़िल, छायादार बैठक और खुला आँगन।",
      ),
      example: true,
    },
    {
      src: "/finished-example.webp",
      mobile: "/storeys-mobile.webp",
      title: l("Three-storey home", "तीन मंज़िल का घर"),
      note: l(
        "Covered parking and open balconies for the family.",
        "नीचे गाड़ी की जगह और ऊपर खुली बालकनी।",
      ),
      example: true,
    },
    {
      src: "/demo-ai.png",
      mobile: "/room-mobile.webp",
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
      "Planning a repair or a new home? Explore designs and talk to ",
      "मरम्मत से लेकर नए घर तक। डिज़ाइन देखें और बात करें · ",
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
      [
        l(
          "Hello, I would like to discuss some building work.",
          "नमस्ते, मुझे घर के काम के बारे में बात करनी है।",
        ),
        jobName,
        selected === undefined ? "" : ideas[selected].title,
      ]
        .filter(Boolean)
        .join(" "),
    );
  const call = () => {
    setMenu(false);
    done(false);
    requestAnimationFrame(() => jump("callback"));
  };
  const select = (i: number) => {
    pick(i);
    call();
  };
  const chooseJob = (i: number) => {
    setJob(String(i));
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
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => copy(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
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
      <div role="banner" className="pfHeader">
        <div className="pfWrap pfBar">
          <div className="pfMark">
            <Mark />
            <div>
              <b>{card.name}</b>
              <small>{l("Home construction", "भवन निर्माण ठेकेदार")}</small>
            </div>
          </div>
          <div
            role="navigation"
            id="builder-menu"
            className={"pfNav" + (menu ? " isOpen" : "")}
          >
            <button onClick={() => navTo("services")}>
              {l("Services", "हमारी सेवाएँ")}
            </button>
            {!!card.gallery?.length && (
              <button onClick={() => navTo("pfWork")}>
                {l("Our work", "हमारे काम")}
              </button>
            )}
            <button onClick={() => navTo("pfIdeas")}>
              {l("Home designs", "घर के डिज़ाइन")}
            </button>
            <button onClick={() => navTo("pfSteps")}>
              {l("How we work", "काम का तरीका")}
            </button>
            {publicSite && (
              <button onClick={() => navTo("card")}>
                <QrCode size={17} />
                {l("QR card", "विज़िटिंग कार्ड")}
              </button>
            )}
            <a className="pfCompactLogin" href="/customer">
              <UserRound size={17} />
              {l("Customer login", "ग्राहक लॉगिन")}
            </a>
          </div>
          <div className="pfTools">
            <button onClick={toggle} className="pfLang">
              <Globe2 size={17} />
              {hi ? "English" : "हिंदी"}
            </button>
            <button
              className="pfShare"
              aria-label={l("Share portfolio", "पोर्टफोलियो शेयर करें")}
              title={l("Share portfolio", "पोर्टफोलियो शेयर करें")}
              onClick={share}
            >
              {copied ? <Check size={19} /> : <Share2 size={19} />}
            </button>
            {copied && (
              <span role="status" className="pfCopied">
                {l("Link copied", "लिंक कॉपी हो गया")}
              </span>
            )}
            <a className="pfLogin" href="/customer">
              <UserRound size={17} />
              {l("Customer login", "ग्राहक लॉगिन")}
            </a>
            <button
              className="pfMenu"
              aria-controls="builder-menu"
              aria-expanded={menu}
              aria-label={l("Menu", "मेन्यू")}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </div>
      <section className="pfHero" onClick={() => setMenu(false)}>
        <div className="pfHeroArt">
          <button
            className="pfImage"
            onClick={() => open(current)}
            aria-label={l("Enlarge image", "तस्वीर बड़ी करें")}
          >
            <picture key={current.src}>
              {current.mobile && (
                <source media="(max-width: 760px)" srcSet={current.mobile} />
              )}
              <img src={current.src} alt={current.title} fetchPriority="high" />
            </picture>
            <span>
              <Expand size={18} />
            </span>
          </button>
          <div className="pfSlide">
            <div aria-live="polite" className="pfCaption">
              <strong>{current.title}</strong>
              <small>
                {current.example ? label : l("Our work", "हमारा काम")}
              </small>
            </div>
            <div className="pfControls">
              <button
                aria-label={l("Previous photo", "पिछली तस्वीर")}
                onClick={() =>
                  setSlide((slide + photos.length - 1) % photos.length)
                }
              >
                <ArrowLeft size={19} />
              </button>
              <span>
                {slide + 1} / {photos.length}
              </span>
              <button
                aria-label={l("Next photo", "अगली तस्वीर")}
                onClick={() => setSlide((slide + 1) % photos.length)}
              >
                <ArrowRight size={19} />
              </button>
            </div>
          </div>
        </div>
        <div className="pfWrap pfLead">
          <div className="pfCopy">
            <span className="pfKicker">
              <MapPin size={18} />
              {card.area}
            </span>
            <h1>
              {l("From one room", "एक कमरे से लेकर")}
              <br />
              <em>
                {l("to a whole home.", "पूरे घर तक।")}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 310 16"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M1 13 Q133 -9 308 10 Q126 5 11 16Z"
                    fill="currentColor"
                  />
                </svg>
              </em>
            </h1>
            <p>{card.work}</p>
            <div className="pfButtons">
              <button className="pfCta" onClick={call}>
                <PhoneCall size={19} />
                {l("Request a call", "काम की बात करें")}
              </button>
              <button
                className="pfOutline"
                onClick={() =>
                  jump(card.gallery?.length ? "pfWork" : "pfIdeas")
                }
              >
                {card.gallery?.length
                  ? l("Our work", "काम देखें")
                  : l("See designs", "डिज़ाइन देखें")}
                <ArrowRight size={18} />
              </button>
            </div>
            {card.phone && (
              <div className="pfNumbers">
                <a href={"tel:+91" + card.phone}>
                  <Phone size={16} />
                  {card.phone}
                </a>
                <a
                  className="pfWhatsApp"
                  href={contact}
                  target="_blank"
                  rel="noreferrer"
                >
                  <WhatsAppIcon /> WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="pfWrap pfServices" id="services">
        <div className="pfTitle">
          <h2>{l("What do you need?", "क्या काम करवाना है?")}</h2>
          <span>
            {l(
              "Select a service to request a call",
              "काम चुनें और बात करने का समय बताएँ",
            )}
          </span>
        </div>
        <div className="pfOptions">
          {jobs.map(([title, note], i) => (
            <button
              key={i}
              type="button"
              aria-pressed={job === String(i)}
              onClick={() => chooseJob(i)}
            >
              <WorkIcon index={i} />
              <span>
                <b>{title}</b>
                <small>{note}</small>
              </span>
              <ArrowUpRight size={20} />
            </button>
          ))}
        </div>
      </section>
      {(!!card.gallery?.length || !!card.reviews?.length) && (
        <div id="pfWork" className="pfWrap pfWork">
          <PublicWork card={card} l={l} />
        </div>
      )}
      <section id="pfIdeas" className="pfWrap pfIdeas">
        <div className="pfTitle">
          <h2>{l("Explore home designs", "घर के डिज़ाइन देखें")}</h2>
          <span>
            {l(
              "AI examples. Final plans depend on your site.",
              "ये AI से बने नमूने हैं। आपका नक्शा साइट के माप से बनेगा।",
            )}
          </span>
        </div>
        <div className="pfCards">
          {ideas.map((idea, i) => (
            <article key={idea.src}>
              <button
                className="pfImage"
                aria-label={idea.title}
                onClick={() => open(idea)}
              >
                <picture>
                  <source media="(max-width: 760px)" srcSet={idea.mobile} />
                  <img
                    loading="lazy"
                    fetchPriority="low"
                    src={idea.src}
                    alt={idea.title}
                  />
                </picture>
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
      <section className="pfWrap pfEnquiry" id="callback">
        <div>
          <span className="pfKicker">
            <Phone size={17} />
            {card.name}
          </span>
          <h2>{l("Tell us about your project", "अपने काम की बात करें")}</h2>
          <p>
            {l(
              "Leave your number to request a call. A neighbourhood or village name is enough. Please skip your full address.",
              "फ़ोन पर बात करने के लिए अपना नंबर छोड़ें। सिर्फ़ गाँव या मोहल्ला लिखें। पूरा पता देने की ज़रूरत नहीं है।",
            )}
          </p>
          {card.phone && (
            <a
              className="pfCta pfWhatsApp"
              href={contact}
              target="_blank"
              rel="noreferrer"
            >
              <WhatsAppIcon />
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
          job={job}
          setJob={setJob}
          sent={sent}
          done={done}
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
            fetchPriority="low"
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
      <div className="pfEnd">
        <div role="contentinfo" className="pfWrap pfFooter">
          <div>
            <strong>
              {l(
                "Know someone planning a project?",
                "किसी परिचित को घर का काम करवाना है?",
              )}
            </strong>
            <p>
              {l(
                "Share this public page with them.",
                "उनके साथ यह पोर्टफोलियो शेयर करें।",
              )}
            </p>
          </div>
          <div className="pfButtons">
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="pfCta pfWhatsApp"
              aria-label={l("Share on WhatsApp", "WhatsApp पर शेयर करें")}
            >
              <WhatsAppIcon /> WhatsApp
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
  job,
  setJob,
  sent,
  done,
}: {
  l: L;
  name: string;
  route: string;
  idea: string;
  clear: () => void;
  job: string;
  setJob: (v: string) => void;
  sent: boolean;
  done: (v: boolean) => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [when, chooseTime] = useState("");
  const jobs = services(l);
  const times = [
    l("Morning", "सुबह"),
    l("Afternoon", "दोपहर"),
    l("Evening", "शाम"),
  ];
  const category = job ? jobs[Number(job)][0] : "";
  const prefix = [
    category,
    idea ? l("Design", "डिज़ाइन") + " · " + idea : "",
    when
      ? l("Preferred call time · ", "फ़ोन का समय · ") + times[Number(when)]
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  const detailLimit = 450 - prefix.length - 1;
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
        if (
          work.length > detailLimit ||
          (!category && !idea && work.trim().length < 2)
        ) {
          fail("WORK");
          return;
        }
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
              work: [prefix, work.trim()].filter(Boolean).join("\n"),
              consent: data.has("consent"),
            },
          });
          clear();
          setJob("");
          chooseTime("");
          write("");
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
      <div className="pfFields">
        <label>
          {l("Type of work", "काम चुनें")}
          <select
            value={job}
            name="service"
            onChange={(e) => setJob(e.target.value)}
          >
            <option value="">
              {l("Other or undecided", "कुछ और या अभी तय नहीं")}
            </option>
            {jobs.map(([title], i) => (
              <option key={i} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {l("When can we call?", "कब फ़ोन करें?")}
          <select
            value={when}
            name="callTime"
            onChange={(e) => chooseTime(e.target.value)}
          >
            <option value="">{l("Any time", "कभी भी")}</option>
            {times.map((title, i) => (
              <option key={i} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {idea && (
        <button className="pfChoice" type="button" onClick={clear}>
          {idea}
          <X size={16} />
        </button>
      )}
      <label>
        {l("What would you like built?", "क्या काम करवाना है?")}
        {idea || category ? l(" (optional)", " (चाहें तो)") : ""}
        <textarea
          name="work"
          value={work}
          onChange={(e) => write(e.target.value)}
          maxLength={Math.min(400, detailLimit)}
          minLength={2}
          required={!idea && !category}
          placeholder={l(
            "For example, two rooms on a 20 × 50 ft plot",
            "जैसे 20 × 50 फ़ुट के प्लॉट पर दो कमरे बनवाने हैं।",
          )}
        />
      </label>
      <label className="pfConsent">
        <input name="consent" type="checkbox" required />
        <span>
          {l(
            `I agree to share these details with ${name} and receive a call about this work.`,
            `मेरी सहमति है कि ${name} को यह जानकारी मिले और वे इस काम के लिए मुझे फ़ोन करें।`,
          )}
        </span>
      </label>
      {error && (
        <p role="alert">
          {error === "WORK"
            ? work.length > detailLimit
              ? l("Shorten the description.", "काम का विवरण थोड़ा छोटा करें।")
              : l(
                  "Choose a service or describe the work.",
                  "काम चुनें या दो शब्दों में बता दें।",
                )
            : error === "WAIT"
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
