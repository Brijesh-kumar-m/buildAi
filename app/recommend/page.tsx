"use client";
import {PublicWork} from "../../components/Portfolio"
import { useState, useEffect } from "react";
import { Phone, MapPin, CheckCircle, HardHat } from "lucide-react";
import { customerAPI as api, type Card } from "../../domain/customer";
import { Architecture } from "../../components/Artwork";
import { Logo } from "../../components/ui";
export default function Intro() {
  const [info, show] = useState<Card>(),
    [error, fail] = useState(false),
    [sent, done] = useState(false),
    [busy, wait] = useState(false),
    [hi, lang] = useState(true);
  const l = (en: string, h: string) => (hi ? h : en);
  useEffect(() => {
    const load = () => {
      const link = location.hash.slice(1);
      show(undefined);
      fail(false);
      done(false);
      api<Card>("visit", { link })
        .then((d) => {
          if (location.hash.slice(1) === link) show(d);
        })
        .catch(() => fail(true));
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  return (
    <div className="customerPage referral">
      <div className="between">
        <Logo />
        <button className="btn" onClick={() => lang(!hi)}>
          {hi ? "English" : "हिंदी"}
        </button>
      </div>
      {!info ? (
        <p className="homeNotice">
          {error
            ? l(
                "This card is unavailable. Request an updated link.",
                "यह लिंक नहीं खुल रहा। नया लिंक माँगें।",
              )
            : "…"}
        </p>
      ) : (
        <>
          <div className="builderCard panel">
            <div className="builderArt">
              {info.photo ? (
                <img
                  alt={l("Contractor's work", "ठेकेदार का काम")}
                  src={"/api/customer/picture/" + info.link}
                />
              ) : (
                <Architecture />
              )}
            </div>
            <div className="builderProfile">
              <span>
                <HardHat size={18} />
                {l("Building contractor", "मकान बनाने के ठेकेदार")}
              </span>
              <h1>{info.name}</h1>
              <b>
                <MapPin size={16} />
                {info.area}
              </b>
              <p>{info.work}</p>
              {!sent&&<a className="btn primary" href="#callback" onClick={e=>{e.preventDefault();document.getElementById("callback")?.scrollIntoView({behavior:"smooth"})}}>{l("Discuss your project","अपने घर की बात करें")}</a>}
              {info.phone && (
                <a href={"tel:+91" + info.phone} className="btn shareGreen">
                  <Phone size={16} />
                  {l("Call", "फ़ोन करें")} · {info.phone}
                </a>
              )}
            </div>
          </div>
          <PublicWork card={info} l={l}/>
          {sent ? (
            <div className="homeNotice" role="status">
              <CheckCircle />
              <strong>{l("Request received", "आपका नंबर पहुँच गया है")}</strong>
              {l("Your details were sent to ", "आपकी जानकारी इनको मिली है · ")}
              {info.name}
            </div>
          ) : (
            <form id="callback"
              className="customerSection panel"
              onSubmit={async (e) => {
                e.preventDefault();
                wait(true);
                fail(false);
                const f = new FormData(e.currentTarget);
                try {
                  await api("visit", {
                    link: info.link,
                    lead: {
                      name: f.get("name"),
                      phone: f.get("phone"),
                      work: f.get("work"),
                      area: f.get("area"),
                      consent: f.has("consent"),
                    },
                  });
                  done(true);
                } catch {
                  fail(true);
                } finally {
                  wait(false);
                }
              }}
            >
              <h2>{l("Discuss your home", "अपने घर की बात करें")}</h2>
              <div className="fields">
                <label className="field">
                  {l("Your name", "आपका नाम")}
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={90}
                  />
                </label>
                <label className="field">
                  {l("Mobile number", "मोबाइल नंबर")}
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel-national"
                    required
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    placeholder={l("10 digits", "10 अंक")}
                  />
                </label>
              </div>
              <label className="field">
                {l("Location", "कहाँ बनवाना है")}
                <input
                  name="area"
                  minLength={2}
                  required
                  maxLength={100}
                  placeholder={l("Locality or village", "मोहल्ला या गाँव")}
                />
              </label>
              <label className="field">
                {l("What would you like built?", "क्या काम करवाना है?")}
                <textarea
                  name="work"
                  minLength={2}
                  maxLength={450}
                  required
                  placeholder={l(
                    "Share your needs and a good time to call",
                    "जैसे, 20 × 50 में दो कमरे बनवाने हैं। शाम को फ़ोन करें।",
                  )}
                />
              </label>
              <label className="checkbox">
                <input type="checkbox" name="consent" required />
                {l(
                  "I agree to share these details and receive a call from ",
                  "मेरी जानकारी साझा करें। मुझे इनका फ़ोन आ सकता है · ",
                )}
                {info.name}
              </label>
              {error && (
                <p role="alert">
                  {l(
                    "Check the details and retry later.",
                    "नंबर और जानकारी जाँचकर फिर कोशिश करें।",
                  )}
                </p>
              )}
              <button className="btn primary" disabled={busy}>
                {l("Request a call", "फ़ोन करने के लिए कहें")}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
