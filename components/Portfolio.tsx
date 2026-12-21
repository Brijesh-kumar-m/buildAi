import { useState } from "react";
import { Star, ImagePlus, MessageSquareText } from "lucide-react";
import {
  type Inbox,
  type Card,
  type CustomerView,
  customerAPI,
} from "../domain/customer";
// Keep uploads below the hosted request limit even after base64 encoding.
export async function mediaData(file: File, allowVideo: boolean) {
  if (!file?.size || file.size > 12000000) throw Error("FILE");
  if (file.type === "video/mp4" && allowVideo && file.size <= 3000000) {
    return new Promise<string>((ok, fail) => {
      const r = new FileReader();
      r.onerror = fail;
      r.onload = () => ok(String(r.result).split(",")[1]);
      r.readAsDataURL(file);
    });
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("FILE");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = Math.min(
      1,
      1440 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.89).split(",")[1];
    if (!data || data.length > 3900000) throw Error("FILE");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
type L = (en: string, hi: string) => string;
function Stars({ n }: { n: number }) {
  return (
    <span className="ratingStars" aria-label={n + "/5"}>
      {"★".repeat(n)}
      {"☆".repeat(5 - n)}
    </span>
  );
}
export function Gallery({
  card,
  l,
  remove,
}: {
  card: Card;
  l: L;
  remove?: (id: string) => void;
}) {
  const [active, choose] = useState("");
  if (!card.link || !card.gallery?.length) return null;
  return (
    <div className="workGallery">
      {card.gallery.map((f) => {
        const url = "/api/customer/sample/" + card.link + "/" + f.id;
        return (
          <figure key={f.id} className={active === f.id ? "bigWork" : ""}>
            {f.mime === "video/mp4" ? (
              <video src={url} preload="metadata" controls playsInline />
            ) : (
              <button
                type="button"
                aria-pressed={active === f.id}
                onClick={() => choose(active === f.id ? "" : f.id)}
              >
                <img loading="lazy" src={url} alt={f.title} />
              </button>
            )}
            <figcaption>
              {f.title}
              {remove && (
                <button
                  type="button"
                  className="textlink"
                  onClick={() => {
                    if (
                      confirm(
                        l(
                          "Remove this sample?",
                          "इस काम की फ़ोटो या वीडियो हटाएँ?",
                        ),
                      )
                    )
                      remove(f.id);
                  }}
                >
                  {l("Remove", "हटाएँ")}
                </button>
              )}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
export function PublicWork({ card, l }: { card: Card; l: L }) {
  return (
    <>
      {card.gallery?.length ? (
        <section className="panel customerSection">
          <h2>{l("Our work", "हमारे काम की झलक")}</h2>
          <Gallery card={card} l={l} />
        </section>
      ) : null}
      {card.reviews?.length ? (
        <section className="panel customerSection">
          <h2>{l("What customers say", "ग्राहकों की राय")}</h2>
          <small>
            {l(
              "Selected reviews shared with permission",
              "ग्राहकों की अनुमति से चुने हुए रिव्यू",
            )}
          </small>
          {card.reviews.map((r, i) => (
            <blockquote key={i} className="reviewQuote">
              <Stars n={r.stars} />
              <p>{r.comment}</p>
            </blockquote>
          ))}
        </section>
      ) : null}
    </>
  );
}
export function ManageWork({
  data,
  l,
  run,
  busy,
}: {
  data: Inbox;
  l: L;
  run: (v: object) => Promise<boolean>;
  busy: boolean;
}) {
  const [error, warn] = useState(""),
    [loading, wait] = useState(false);
  const count = data.card.gallery?.length ?? 0;
  return (
    <>
      <details className="manageWork">
        <summary>
          <ImagePlus size={17} /> {l("Work portfolio", "काम की फ़ोटो और वीडियो")}{" "}
          · {count}/6
        </summary>
        <Gallery
          card={data.card}
          l={l}
          remove={(id) => run({ op: "removeSample", id })}
        />
        {count < 6 && (
          <form
            className="homeForm"
            onSubmit={async (e) => {
              e.preventDefault();
              const el = e.currentTarget,
                f = new FormData(el),
                file = f.get("media") as File;
              wait(true);
              warn("");
              try {
                const photo = await mediaData(file, true);
                const saved = await run({
                  op: "sample",
                  title: f.get("title"),
                  consent: f.has("permission"),
                  photo,
                });
                if (saved) el.reset();
              } catch {
                warn(
                  l(
                    "Choose a photo up to 12 MB or MP4 up to 3 MB.",
                    "12 MB तक की फ़ोटो या 3 MB तक का MP4 वीडियो चुनें।",
                  ),
                );
              } finally {
                wait(false);
              }
            }}
          >
            <label className="field">
              {l("Work title", "किस काम की झलक है?")}
              <input
                name="title"
                maxLength={90}
                minLength={2}
                required
                placeholder={l(
                  "Example – courtyard renovation",
                  "जैसे आँगन की मरम्मत",
                )}
              />
            </label>
            <label className="field">
              {l(
                "Photo up to 12 MB or MP4 up to 3 MB",
                "फ़ोटो 12 MB या MP4 वीडियो 3 MB तक",
              )}
              <input
                name="media"
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4"
                required
              />
            </label>
            <label className="checkbox">
              <input name="permission" type="checkbox" required />
              {l(
                "I have permission to show this work and checked the file, faces, addresses and video location data.",
                "इसे दिखाने की अनुमति है। मैंने चेहरे, पता और वीडियो में लोकेशन की जानकारी जाँच ली है।",
              )}
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary" disabled={busy || loading}>
              {l("Add to business page", "परिचय में जोड़ें")}
            </button>
          </form>
        )}
      </details>
      <details className="manageWork">
        <summary>
          <MessageSquareText size={17} />{" "}
          {l("Customer reviews", "ग्राहकों के रिव्यू")} · {data.ratings?.length ?? 0}
        </summary>
        {!data.ratings?.length && (
          <p>
            {l(
              "Customers can leave a review in their account.",
              "ग्राहक अपने लॉगिन से रिव्यू दे सकेंगे।",
            )}
          </p>
        )}
        {data.ratings?.map((r) => (
          <div key={r.id} className="reviewQuote">
            <Stars n={r.stars} />
            <p>{r.comment}</p>
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run({ op: "moderate", id: r.id, visible: !r.visible })
              }
            >
              {r.visible
                ? l("Hide review", "रिव्यू छिपाएँ")
                : l("Show on business page", "परिचय में दिखाएँ")}
            </button>
          </div>
        ))}
      </details>
    </>
  );
}
export function RateWork({
  data,
  l,
  update,
}: {
  data: CustomerView;
  l: L;
  update: (d: CustomerView) => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(false),
    [sent, done] = useState(false);
  async function send(payload: object) {
    wait(true);
    fail(false);
    try {
      update(
        await customerAPI<CustomerView>("rating", {
          ...payload,
          login: data.login,
        }),
      );
      done(true);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  if (!data.rating && !data.referral && !sent) return null;
  return (
    <details className="customerSection panel customerRating">
      <summary>
        <Star size={18} /> {l("Rate the contractor", "काम का रिव्यू दें")}
      </summary>
      {sent && (
        <p role="status">
          {data.rating
            ? l("Review submitted", "रिव्यू मिल गया है।")
            : l("Review removed", "रिव्यू हटा दिया गया है।")}
        </p>
      )}
      {error && (
        <p role="alert">
          {l("Refresh and retry", "दोबारा देखकर फिर कोशिश करें।")}
        </p>
      )}
      {data.rating && (
        <div className="reviewQuote">
          <Stars n={data.rating.stars} />
          <p>{data.rating.comment}</p>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              if (confirm(l("Remove review?", "अपना रिव्यू हटाएँ?")))
                send({ op: "withdraw" });
            }}
          >
            {l("Remove review", "रिव्यू हटाएँ")}
          </button>
        </div>
      )}
      {data.referral && !data.rating && (
        <form
          className="homeForm"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            send({
              op: "review",
              stars: Number(f.get("stars")),
              comment: f.get("comment"),
              consent: f.has("consent"),
            });
          }}
        >
          <label className="field">
            {l("Your rating", "काम कैसा लगा?")}
            <select name="stars" defaultValue="" required>
              <option disabled value="">
                {l("Choose stars", "स्टार चुनें")}
              </option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option value={n} key={n}>
                  {n}/5 · {"★".repeat(n)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {l(
              "Please omit names, phone numbers and addresses.",
              "नाम, नंबर और पता लिखे बिना अपना अनुभव बताएं।",
            )}
            <textarea minLength={3} maxLength={360} name="comment" required />
          </label>
          <label className="checkbox">
            <input type="checkbox" name="consent" required />
            {l(
              "The contractor may show this text and rating publicly, without my account details. I can remove it here.",
              "ठेकेदार मेरे खाते की जानकारी दिए बिना मेरी राय और स्टार अपने परिचय में दिखा सकते हैं। मैं यहाँ से रिव्यू हटा सकता हूँ।",
            )}
          </label>
          <button className="btn primary" disabled={busy}>
            {l("Submit review", "रिव्यू भेजें")}
          </button>
        </form>
      )}
    </details>
  );
}
