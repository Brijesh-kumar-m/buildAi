import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Download,
  Sparkles,
  BookmarkPlus,
  Check,
  LoaderCircle,
} from "lucide-react";
import { Modal, useApp } from "./ui";
import { today } from "../domain/model";
import { labels, type Space } from "../domain/plan";

type Scene = { space: Space | "Exterior"; reference: string; evening: boolean };
type Look = "natural" | "modern" | "indian";
type Job = Omit<Scene, "reference"> & {
  id: string;
  projectId: string;
  style: Look;
  start: number;
  reference?: string;
  state: "running" | "ready" | "failed" | "cancelled";
  image?: string;
};
type Props = {
  projectId: string;
  ready: boolean;
  prepare: () => void;
  capture: () => Scene | undefined;
};
async function call(path: string, data?: object) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "content-type": "application/json", "x-buildai": "1" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
export default function PhotoStudio({
  projectId,
  ready,
  prepare,
  capture,
}: Props) {
  const { hi, l, save, busy } = useApp();
  const [shown, show] = useState(false),
    [look, pick] = useState<Look>("natural"),
    [draft, setDraft] = useState<Scene>(),
    [job, update] = useState<Job>(),
    [error, warn] = useState(""),
    [sending, send] = useState(false),
    [saved, mark] = useState(false),
    [original, compare] = useState(false),
    [elapsed, tick] = useState(0),
    [external, setExternal] = useState(false),
    [available, setAvailable] = useState<boolean>(),
    [reload, retry] = useState(0);
  const captureRef = useRef(capture);
  useEffect(() => {
    captureRef.current = capture;
  });
  const storage = "buildai-render-" + projectId;
  const running = job?.state === "running";
  const result = job?.state === "ready" && job.image;
  const styles = [
    ["natural", l("Natural", "नेचुरल"), "#ccc19a", "#849985"],
    ["modern", l("Modern", "मॉडर्न"), "#e2e2dc", "#485054"],
    ["indian", l("Indian", "भारतीय"), "#da975e", "#844739"],
  ] as const;
  useEffect(() => {
    let alive = true;
    call("render")
      .then((v) => {
        if (alive) {
          setAvailable(v.enabled);
          setExternal(!!v.external);
        }
      })
      .catch(() => {
        if (alive) warn("NETWORK");
      });
    const id = sessionStorage.getItem(storage);
    if (id)
      call("render/" + id + "?resume=1")
        .then((j: Job) => {
          if (!alive || j.projectId !== projectId) return;
          if (j.state === "running" || j.state === "ready") {
            update(j);
            pick(j.style);
            if (j.reference)
              setDraft({
                space: j.space,
                evening: j.evening,
                reference: j.reference,
              });
          }
        })
        .catch((e) => {
          if (alive && e.message === "MISSING")
            sessionStorage.removeItem(storage);
        });
    return () => {
      alive = false;
    };
  }, [storage, projectId, reload]);
  useEffect(() => {
    if (!running || !job) return;
    let active = true,
      timer: number;
    const id = job.id;
    const clock = window.setInterval(
      () => tick(Math.max(0, Math.floor((Date.now() - job.start) / 1000))),
      1000,
    );
    async function poll() {
      try {
        const next = await call("render/" + id);
        if (!active) return;
        warn("");
        if (next.state !== "running") {
          update(next);
          if (next.state !== "ready") sessionStorage.removeItem(storage);
          return;
        }
      } catch (e) {
        if (!active) return;
        if ((e as Error).message === "MISSING") {
          sessionStorage.removeItem(storage);
          update(undefined);
          warn("EXPIRED");
          return;
        }
        warn("NETWORK");
      }
      timer = window.setTimeout(poll, 2000);
    }
    timer = window.setTimeout(poll, 1200);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [job, running, storage]);
  function snapshot() {
    warn("");
    mark(false);
    compare(false);
    update(undefined);
    setDraft(undefined);
    sessionStorage.removeItem(storage);
    prepare();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        try {
          const current = captureRef.current();
          if (!current) throw Error();
          setDraft(current);
        } catch {
          warn("CAPTURE");
        }
      }),
    );
  }
  async function generate() {
    if (!draft || sending || running) return;
    if (
      external &&
      !confirm(
        l(
          "Share this 3D view and style with Google AI? Charges may apply. Continue only with the owner’s permission.",
          "यह 3D दृश्य और स्टाइल Google AI को भेजें? खर्च लग सकता है। मकान मालिक की अनुमति हो तभी आगे बढ़ें।",
        ),
      )
    )
      return;
    send(true);
    warn("");
    tick(0);
    try {
      const fresh = await call("render", {
        ...draft,
        projectId,
        style: look,
        ...(external ? { externalConsent: true } : {}),
      });
      update(fresh);
      compare(false);
      mark(false);
      if (fresh.state==='running') sessionStorage.setItem(storage, fresh.id);
      else sessionStorage.removeItem(storage);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      send(false);
    }
  }
  async function stop() {
    if (!job) return;
    send(true);
    try {
      const j = await call("render-stop", { id: job.id });
      update(j);
      if (j.state === "cancelled") sessionStorage.removeItem(storage);
    } catch {
      warn("NETWORK");
    } finally {
      send(false);
    }
  }
  const subject = job?.space ?? draft?.space;
  const name =
    subject === "Exterior"
      ? l("Exterior", "बाहरी दृश्य")
      : subject
        ? hi
          ? labels[subject]
          : subject
        : "";
  async function keep() {
    if (!result || !job || saved || busy) return;
    const id = await save({
      action: "save",
      projectId,
      kind: "document",
      data: {
        date: today(),
        name:
          "AI · " + name + " · " + styles.find((s) => s[0] === job.style)?.[1],
        category: "Drawing",
        notes: l(
          "Illustrative AI concept based on a 3D view. Verify against the plan.",
          "3D दृश्य पर आधारित AI कल्पना। असली नक्शे से मिलाएँ।",
        ),
      },
      upload: {
        name: "BuildAI-" + job.space + "-" + job.id.slice(0, 8) + ".jpg",
        data: result,
      },
    });
    if (id) mark(true);
  }
  const photosrc =
    result && !original
      ? "data:image/jpeg;base64," + result
      : draft && "data:image/png;base64," + draft.reference;
  if (available === false && !result && !running && !shown) return null;
  const working = l("Creating AI photo", "AI तस्वीर बन रही है");
  return (
    <>
      <button
        className="renderLaunch"
        disabled={!ready || sending}
        onClick={() => {
          show(true);
          if (!running && !result) snapshot();
        }}
      >
        <Sparkles size={19} />
        <span>
          {running
            ? working
            : result
              ? l("View AI photo", "AI तस्वीर देखें")
              : l("Create AI photo", "AI तस्वीर बनाएँ")}
        </span>
        {running ? (
          <LoaderCircle className="photoSpin" size={17} />
        ) : (
          <ArrowRight size={17} />
        )}
      </button>
      {shown && (
        <Modal
          wide
          title={l("AI photo studio", "AI फ़ोटो स्टूडियो")}
          dismiss={() => show(false)}
        >
          <div className="photoStudio">
            <div className="photoMeta">
              <strong>
                {name}
                {name && " · "}
                {(job?.evening ?? draft?.evening)
                  ? l("Evening", "शाम")
                  : l("Day", "दिन")}
              </strong>
              <span>
                {external ? l("Home Preview","घर की झलक") : l("Local AI", "लोकल AI")}
              </span>
            </div>
            <div className="photoFrame">
              {photosrc && (
                <img
                  alt={
                    result && !original
                      ? l("AI concept", "AI कल्पना")
                      : l("Original 3D view", "मूल 3D दृश्य")
                  }
                  src={photosrc}
                />
              )}
              {running ? (
                <div role="status" className="photoWait">
                  <LoaderCircle size={25} className="photoSpin" />
                  <b>{working}</b>
                  <span>
                    {elapsed} {l("seconds", "सेकंड")}
                  </span>
                </div>
              ) : (
                <span className="photoTag">
                  {result && !original ? "AI" : "3D"}
                </span>
              )}
            </div>
            {result ? (
              <div className="photoCompare">
                <button aria-pressed={original} onClick={() => compare(true)}>
                  {l("Original 3D", "मूल 3D")}
                </button>
                <button aria-pressed={!original} onClick={() => compare(false)}>
                  {l("AI concept", "AI तस्वीर")}
                </button>
              </div>
            ) : null}
            {!running && !result && (
              <div className="photoLooks">
                {styles.map(([key, title, a, b]) => (
                  <button
                    key={key}
                    disabled={sending}
                    aria-pressed={look === key}
                    onClick={() => pick(key)}
                  >
                    <i
                      style={{
                        background:
                          "linear-gradient(130deg," + a + " 55%," + b + " 55%)",
                      }}
                    />
                    {title}
                  </button>
                ))}
              </div>
            )}
            <p>
              {running
                ? l(
                    "This can take a few minutes. Close this panel and return in the same tab. One photo runs at a time.",
                    "कुछ मिनट लग सकते हैं। पैनल बंद करके इसी टैब में वापस आ सकते हैं। एक बार में एक तस्वीर बनती है।",
                  )
                : result
                  ? l(
                      "AI may change openings, furniture or materials. Use the original plan for measurements. Save or download within 30 minutes.",
                      "AI खिड़कियाँ, फ़र्नीचर या सामान बदल सकता है। माप के लिए मूल नक्शा देखें। 30 मिनट के अंदर तस्वीर सेव या डाउनलोड करें।",
                    )
                  : external
                    ? l(
                        "Only this 3D view and design description will go to Google AI after confirmation. Provider charges may apply.",
                        "आपकी मंज़ूरी पर सिर्फ़ यह 3D दृश्य और डिज़ाइन का विवरण Google AI को जाएगा। खर्च लग सकता है।",
                      )
                    : l(
                        "Uses this view on your BuildAI server. No external image API. The plan and estimate stay unchanged. To change the view, close and choose another room or Exterior.",
                        "तस्वीर इसी दृश्य से BuildAI सर्वर पर बनेगी। नक्शा और लागत नहीं बदलेंगे। दृश्य बदलने के लिए इसे बंद करके दूसरा कमरा या ‘बाहर से’ चुनें।",
                      )}
            </p>
            {(error || job?.state === "failed" || available === false) && (
              <div className="error" role="alert">
                {available === false || error === "NO_MODEL"
                  ? l(
                      "Image service unavailable. Check the AI image model or local installation.",
                      "इस खाते में तस्वीर की सेवा नहीं मिली। AI इमेज मॉडल की सेटिंग जाँचें।",
                    )
                  : error==="AI_TIMEOUT"?l("The image took too long. No automatic retry.","तस्वीर समय पर नहीं मिली। अनुरोध फिर से नहीं भेजा गया।")
                  : error==="AI_QUOTA"?l("AI image quota reached. Check the plan or try later.","तस्वीर बनाने की सीमा पूरी है। AI प्लान जाँचें या बाद में कोशिश करें।")
                  : error==="AI_ACCESS"?l("Check AI image access.","इस Key पर AI की तस्वीर सेवा जाँचें।")
                  : error === "WAIT"
                    ? l(
                        "The renderer is busy. Try again shortly.",
                        "अभी दूसरी तस्वीर बन रही है। थोड़ी देर बाद फिर कोशिश करें।",
                      )
                    : error === "NETWORK"
                      ? l("Connection interrupted.", "कनेक्शन में दिक्कत है।")
                      : error === "EXPIRED"
                        ? l(
                            "The temporary image expired. Capture another view.",
                            "अस्थायी तस्वीर की अवधि पूरी हुई। नया दृश्य चुनें।",
                          )
                        : l(
                            "Unable to create this photo. Try another view.",
                            "यह तस्वीर नहीं बनी। दूसरा दृश्य आज़माएँ।",
                          )}
                {error === "NETWORK" && (
                  <button
                    className="textlink"
                    onClick={() => {
                      warn("");
                      retry((x) => x + 1);
                    }}
                  >
                    {l("Reconnect", "फिर जुड़ें")}
                  </button>
                )}
              </div>
            )}
            <div className="photoActions">
              {running ? (
                <button className="btn" disabled={sending} onClick={stop}>
                  {l("Stop rendering", "रोकें")}
                </button>
              ) : result ? (
                <>
                  <button className="btn" onClick={snapshot} disabled={busy}>
                    {l("New view", "नया दृश्य")}
                  </button>
                  <a
                    className="btn"
                    href={"data:image/jpeg;base64," + result}
                    download={"BuildAI-AI-" + subject + ".jpg"}
                  >
                    <Download size={16} />
                    {l("Download AI", "AI डाउनलोड करें")}
                  </a>
                  <button
                    className="btn primary"
                    onClick={keep}
                    disabled={saved || busy}
                  >
                    {saved ? <Check size={16} /> : <BookmarkPlus size={16} />}
                    {saved
                      ? l("Saved to Documents", "दस्तावेज़ में सेव")
                      : l("Save to project", "प्रोजेक्ट में सेव करें")}
                  </button>
                </>
              ) : (
                <button
                  className="btn primary"
                  disabled={sending || available !== true || !draft}
                  onClick={generate}
                >
                  <Sparkles size={17} />
                  {sending?l("Creating…","तस्वीर बन रही है…"):l("Generate photo", "तस्वीर बनाएँ")}
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
