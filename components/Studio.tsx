import { hindiLevel } from "../domain/plan";
import type { DraftLine } from "../domain/plan";
import { outline, type Point } from "../domain/parcel";
import { Survey, Align } from "./Survey";
import { validParcel } from "../domain/parcel";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Box,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  DraftingCompass,
  FileDown,
  History,
  Info,
  Layers,
  LockKeyhole,
  Maximize,
  Minus,
  MousePointer2,
  Move,
  PanelRight,
  PenLine,
  Plus,
  Printer,
  Redo2,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Undo2,
  X,
  Sofa,
  Trash2,
  SplitSquareHorizontal,
  Shuffle,
} from "lucide-react";
import { of, type Project, type Row } from "../domain/model";
import {
  area,
  buildingSchema,
  briefSchema,
  box,
  directions,
  dimensions,
  fmt,
  fromProject,
  geometry,
  horizontal,
  labels,
  openings,
  outside,
  readBrief,
  review,
  prayerConflict,
  prayerGap,
  roomName,
  sides,
  types,
  type Brief,
  type Room,
  type Building,
  type Side,
  type Space,
  type Issue,
} from "../domain/plan";
import {
  patchRoom,
  resize,
  replaceFloor,
  moveWall,
  splitRoom,
  swap,
} from "../domain/edit";
import { PlanLab, Approved, shortlist } from "./PlanOptions";
import { fingerprint } from "../domain/choices";
import { SpaceGuide, compact as isOpenPlan } from "./SpaceGuide";
import { study } from "../domain/study";
import { rupees as priceLabel } from "../domain/model";
import { candidates, sameLayout, terraceOption } from "../domain/layout";
import { Modal, Select, useApp } from "./ui";
import { SiteReview, ReviewSheet } from "./SiteReview";
import { PrayerNote } from "./PrayerNote";
import { cadFloor } from "../domain/drafting";
import PlanDrawing, { FloorPicker } from "./PlanDrawing";
import { tones } from "./Furniture";

import dynamic from "next/dynamic";
import { modelLoader } from "./ModelLoader";
const Design = dynamic(() => import("./Design"));
const { Model: Viewer } = modelLoader(() => import("./Viewer"));
type L = (en: string, hi: string) => string;
type Revision = Row<"plan">;
const floorName = (f: number, l: L) =>
  f
    ? l("Floor " + f, hindiLevel(f))
    : l("Ground", "नीचे की मंज़िल");
const flagText: Record<Issue["key"], [string, string]> = {
  width: ["Opening width does not fit", "दरवाज़े या खिड़की की चौड़ाई नहीं बैठती"],
  prayerGap: [
    "Keep the bathroom at least " + prayerGap + " ft from the pooja room.",
    "बाथरूम और पूजा घर के बीच कम से कम " + prayerGap + " फुट रखें।",
  ],
  prayerStack: [
    "No bathroom above or below the pooja room.",
    "पूजा घर के ठीक ऊपर या नीचे बाथरूम न रखें।",
  ],
  path: ["No linked doorway", "रास्ता नहीं जुड़ा"],
  stair: ["Align stairs across floors", "सभी मंज़िलों पर सीढ़ी मिलाएँ"],
  small: ["Smaller than design target", "सुझाए माप से छोटा"],
  program: ["Rooms differ from brief", "कमरों की संख्या या सुविधाएँ अलग हैं"],
  light: ["No exterior window", "बाहरी खिड़की नहीं है"],
  front: ["Check entry or stairs", "प्रवेश या सीढ़ी जाँचें"],
  parking: ["Parking needs road access", "पार्किंग को सड़क की ओर रखें"],
};
const failure: Record<string, [string, string]> = {
  SIZE: [
    "A wall would leave less than 3 ft.",
    "दीवार बदलने से 3 फुट से कम जगह बचेगी।",
  ],
  BOUND: [
    "This crosses the site or setback limit.",
    "यह प्लॉट या खाली छोड़ी जगह की सीमा से बाहर है।",
  ],
  OVERLAP: [
    "The rooms would overlap. Change the size or position.",
    "कमरे एक-दूसरे पर चढ़ रहे हैं। माप या जगह बदलें।",
  ],
  ROOM: [
    "A floor must have at least one space.",
    "हर मंज़िल पर कम से कम एक कमरा रखें।",
  ],
  INVALID: [
    "Enter valid dimensions in feet, up to 2 decimals.",
    "सही माप फुट में भरें। दशमलव के बाद दो अंक तक रखें।",
  ],
};
const featureFields = [
  ["parking", "Parking", "पार्किंग"],
  ["kitchen", "Kitchen", "रसोई"],
  ["dining", "Dining", "डाइनिंग"],
  ["pooja", "Pooja room", "पूजा घर"],
  ["stairs", "Stairs", "सीढ़ी"],
  ["store", "Store", "स्टोर"],
  ["balcony", "Balcony", "बालकनी"],
  ["garden", "Garden", "बगीचा"],
] as const;
const note = (l: L) =>
  l(
    "Concept only. Verify structure, access, ventilation and local rules with a qualified professional before building.",
    "यह शुरुआती नक्शा है। निर्माण से पहले इंजीनियर या आर्किटेक्ट से ढाँचा, रास्ते, हवा और स्थानीय नियम जाँच करवाएँ।",
  );
function BriefForm({
  p,
  initial,
  apply,
  dismiss,
}: {
  dismiss: () => void;
  p: Project;
  initial: Brief;
  apply: (b: Brief, options: Building[]) => void;
}) {
  const { l, v, hi } = useApp();
  const [b, set] = useState<Brief>({ ...initial, taper: initial.taper ?? 0 }),
    [text, write] = useState(""),
    [message, msg] = useState(""),
    [err, fail] = useState("");
  function change(k: keyof Brief, val: number | string | boolean) {
    set({
      ...b,
      [k]: val,
      ...(k === "floors" && b.site
        ? {
            site: {
              ...b.site,
              surveyed: false,
              heights: Array.from(
                { length: Math.min(4, Math.max(1, Number(val) || 1)) },
                (_, i) => b.site?.heights[i] ?? 10,
              ),
            },
          }
        : {}),
      ...(k === "floors" && Number(val) > 1 ? { stairs: true } : {}),
    });
    fail("");
  }
  function parse() {
    const fields = readBrief(text);
    set({ ...b, ...fields });
    const n = Object.keys(fields).length;
    msg(
      n
        ? l(
            "Updated " + n + " fields. Check the values below.",
            n + " जानकारी बदली गई। नीचे माप जाँच लें।",
          )
        : l("Try 20x50, G+1, 2 BHK.", "जैसे 20x50, G+1 (कुल 2 मंज़िलें), 2 बेडरूम।"),
    );
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (b.boundary && !validParcel(b))
      return fail(l("Check the plot corners.", "प्लॉट के कोने और माप जाँचें।"));
    if (!briefSchema.safeParse(b).success)
      return fail(
        l(
          "Check the numbers. Use 1–4 floors and up to 12 bedrooms or bathrooms.",
          "माप जाँचें। 1–4 मंज़िल और अधिकतम 12 बेडरूम या बाथरूम रखें।",
        ),
      );
    if (box(b).w < 14 || box(b).h < 18)
      return fail(
        l(
          "The remaining rectangle must be at least 14 × 18 ft for this generator.",
          "इस नक्शे के लिए खाली जगह छोड़ने के बाद कम से कम 14 × 18 फुट चाहिए।",
        ),
      );
    const options = candidates(b)
      .map((m) => ({ m, s: study(p, m).score }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.m);
    if (!options.length)
      return fail(
        l(
          b.pooja
            ? "No suitable layout with a separate pooja room. Check space, floor count or parking."
            : "No suitable layout found. Review the space, rooms and floors or try without parking.",
          b.pooja
            ? "पूजा घर अलग रखकर नक्शा नहीं मिला। जगह, मंज़िलें या पार्किंग बदलकर देखें।"
            : "इन मापों में विकल्प नहीं मिला। कमरों की संख्या, मंज़िलें या पार्किंग की ज़रूरत जाँचें।",
        ),
      );
    apply(b, options);
  }
  const numeric = (
    k: keyof Brief,
    label: string,
    min = 0,
    max = 200,
    step = 0.01,
  ) => (
    <label className="field">
      {label}
      <input
        required={k !== "taper"}
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(b[k]) ? Number(b[k]) : k === "taper" ? 0 : ""}
        onChange={(e) => change(k, e.target.valueAsNumber)}
      />
    </label>
  );
  return (
    <Modal wide dismiss={dismiss} title={l("Plan requirements", "नक्शे की ज़रूरतें")}>
      <div className="briefHead">
        <b>
          {p.name} · {p.width} × {p.length} {p.unit}
        </b>
        <button
          className="textlink"
          onClick={() => {
            set(fromProject(p));
            msg("");
            fail("");
          }}
        >
          {l("Use project data", "प्रोजेक्ट से भरें")}
        </button>
      </div>
      <div className="textHint">
        <label className="field">
          {l(
            "Describe the plot in feet (optional)",
            "प्लॉट का माप फुट में लिखें (वैकल्पिक)",
          )}
          <input
            placeholder={l(
              "20x50, G+1, 2 BHK, 2 baths, north, parking",
              "20x50, G+1, 2 बेडरूम, 2 बाथरूम, उत्तर, पार्किंग",
            )}
            value={text}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") parse();
            }}
          />
        </label>
        <button
          type="button"
          className="btn"
          disabled={!text.trim()}
          onClick={parse}
        >
          <Sparkles size={16} />
          {l("Fill in", "भरें")}
        </button>
      </div>
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
      <form onSubmit={submit} className="planBrief">
        <div className="briefGrid">
          {numeric("width", l("Overall width (ft)", "चौड़ाई (फुट)"), 12, 150)}
          {numeric("depth", l("Depth (ft)", "लंबाई (फुट)"), 15)}
          <Select
            label={l("Road faces", "सड़क की दिशा")}
            options={directions}
            value={b.road}
            onChange={(v) => change("road", v)}
          />
          {numeric("floors", l("Floors", "कुल मंज़िल"), 1, 4, 1)}
          {numeric("beds", l("Total bedrooms", "कुल बेडरूम"), 0, 12, 1)}
          {numeric("baths", l("Total bathrooms", "कुल बाथरूम"), 0, 12, 1)}
        </div>
        <div className="subhead">{l("Spaces", "सुविधाएँ")}</div>
        <div className="chips">
          {featureFields.map(([k, en, hi]) => (
            <button
              type="button"
              aria-pressed={b[k]}
              key={k}
              disabled={k === "stairs" && b.floors > 1}
              className={b[k] ? "selected" : ""}
              onClick={() => change(k, !b[k])}
            >
              {b[k] && <Check size={13} />}
              {l(en, hi)}
            </button>
          ))}
        </div>
        {b.pooja && (
          <p className="hint">
            {l(
              "Pooja room · Keep bathrooms at least " +
                prayerGap +
                " ft away and never directly above or below. Set the road direction to prefer north-east.",
              "पूजा घर से बाथरूम कम से कम " +
                prayerGap +
                " फुट दूर रहेगा और ठीक ऊपर या नीचे नहीं होगा। सड़क की दिशा चुनने पर उत्तर-पूर्व को प्राथमिकता मिलेगी।",
            )}
          </p>
        )}
        <div className="subhead">
          {l(
            "Setbacks in feet · standing on the road facing the plot",
            "खाली जगह फुट में · सड़क से प्लॉट को देखते हुए",
          )}
        </div>
        <Survey b={b} set={set} hi={hi} />
        <div className="margins">
          {!b.boundary &&
            numeric(
              "taper",
              l(
                "Rear narrower by (ft) · centered",
                "पीछे कितने फुट कम हैं? दोनों ओर बराबर",
              ),
              0,
              100,
              0.02,
            )}
          {b.taper ? (
            <small>
              पीछे की चौड़ाई {b.width - b.taper} फुट। तिरछे किनारे खाली रहेंगे।
            </small>
          ) : null}
          {numeric("front", l("Front", "सामने"))}
          {numeric("rear", l("Rear", "पीछे"))}
          {numeric("left", l("Left", "बाएँ"))}
          {numeric("right", l("Right", "दाएँ"))}
        </div>
        <p className="hint">
          {l(
            "Road below. Rooms fit a rectangle inside the boundary. Verify road access and local setbacks.",
            "सड़क नीचे है। कमरे सीमा के अंदर आयत में बनते हैं। सड़क तक रास्ता और नियम के हिसाब से खाली जगह जाँचें।",
          )}
        </p>
        {(p.setbacks ||
          p.constraints ||
          p.preferences ||
          p.north ||
          p.corner ||
          p.existing ||
          p.shape === "Irregular") && (
          <p className="warn">
            {l("Review manually", "अलग से जाँचें")} ·{" "}
            {[
              v(p.shape),
              p.setbacks,
              p.constraints,
              p.preferences,
              p.north,
              p.corner ? l("Corner", "कोना") : "",
              p.existing ? l("Existing structure", "पुराना निर्माण") : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {err && (
          <p role="alert" className="warn">
            {err}
          </p>
        )}
        <div className="submit">
          <button className="btn primary">
            <Sparkles size={17} />
            {l("Generate layouts", "नक्शे बनाएँ")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
type EditorProps = {
  m: Building;
  f: number;
  room: Room;
  close: () => void;
  commit: (m: Building, select?: string) => boolean;
  warning: string;
  compact: boolean;
};
function Editor({
  m,
  f,
  room: r,
  close,
  commit,
  warning,
  compact,
}: EditorProps) {
  const { l, hi } = useApp();
  const [name, setName] = useState(r.name),
    [type, kind] = useState(r.type),
    [size, setSize] = useState(r.w + " × " + r.h),
    [flow, setFlow] = useState(!!r.flow),
    [doorWidth, dw] = useState(r.doorWidth?.toString() ?? ""),
    [windowWidth, ww] = useState(r.windowWidth?.toString() ?? ""),
    [paint, colour] = useState(r.paint),
    [door, setDoor] = useState(r.door ?? 0.55),
    [windowSide, setWindow] = useState(r.window || "auto"),
    [target, setTarget] = useState(""),
    [adding, add] = useState<Space>("Study"),
    [bad, msg] = useState(""),
    [x, setX] = useState(r.x),
    [y, setY] = useState(r.y);
  const access = openings(m.brief, m.floors[f], f).result.get(r.id);
  const sideLabels = {
    top: l("Rear", "पीछे"),
    bottom: l("Front", "सामने"),
    left: l("Left", "बाएँ"),
    right: l("Right", "दाएँ"),
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    const dims = dimensions(size);
    if (!dims || !dims.every((n) => n >= 3 && n <= 200))
      return msg(
        l("Enter a size like 12 × 12 in feet.", "फुट में माप लिखें, जैसे 12 × 12।"),
      );
    const next = resize(m, f, r.id, ...dims);
    const moved = x !== r.x || y !== r.y;
    const changed = patchRoom(next, f, r.id, {
      name: name.trim(),
      paint,
      doorWidth: doorWidth ? Number(doorWidth) : undefined,
      windowWidth:
        windowWidth && windowSide !== "off" ? Number(windowWidth) : undefined,
      type,
      door,
      window: windowSide,
      flow:
        (flow &&
          [
            "Dining",
            "Living",
            "Lounge",
            "Kitchen",
            "Study",
            "Passage",
          ].includes(type)) ||
        undefined,
      ...(moved ? { x, y } : {}),
    });
    msg("");
    if (commit(changed, r.id) && compact) close();
  }
  const split = (axis: "x" | "y", group: Space) => {
    const id = crypto.randomUUID();
    commit(splitRoom(m, f, r.id, group, axis, id), id);
  };
  return (
    <div className="editor">
      <div className="between">
        <h3>
          <span className="swatch" style={{ background: tones[r.type] }} />
          {roomName(r, hi)}
        </h3>
        {!compact && (
          <button
            type="button"
            className="iconbtn"
            aria-label={l("Room list", "कमरे देखें")}
            onClick={close}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <p className="editorArea">
        {r.w} × {r.h} {l("ft", "फुट")} · {fmt(r.w * r.h)} {l("ft²", "वर्ग फुट")}
      </p>
      <form onSubmit={submit} className="editFields">
        <div className="fields">
          <Select
            label={l("Type", "कमरा")}
            options={types.map((k) => [k, hi ? labels[k] : k])}
            value={type}
            onChange={(v) => kind(v as Space)}
          />
          <label className="field">
            {l("Name", "नाम")}
            <input
              maxLength={36}
              placeholder={hi ? labels[type] : type}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        </div>
        <label className="field">
          {l("Width × depth (ft)", "चौड़ाई × लंबाई (फुट)")}
          <input
            value={size}
            onChange={(e) => setSize(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="12 × 12"
          />
        </label>
        <small>
          {l(
            "Drag a point to change only this room. Typing a size like 12 by 12 can adjust adjoining rooms.",
            "नारंगी बिंदु खींचने से सिर्फ़ यही कमरा बदलेगा। 12 बाय 12 जैसा माप लिखने पर पास के कमरे भी बदल सकते हैं।",
          )}
        </small>
        <details>
          <summary>
            {l("Doors, windows & position", "दरवाज़ा, खिड़की और जगह")}
          </summary>
          {[
            "Dining",
            "Living",
            "Lounge",
            "Kitchen",
            "Study",
            "Passage",
          ].includes(type) && (
            <label className="flowToggle">
              <input
                type="checkbox"
                checked={flow}
                onChange={(e) => setFlow(e.target.checked)}
              />
              {l(
                "Open to adjacent shared spaces. Enable for both rooms.",
                "पास की साझा जगह से जोड़ें। दोनों कमरों में चुनें।",
              )}
            </label>
          )}
          {access?.door &&
            !access.door.open &&
            !access.door.gate &&
            !(
              ["left", "right"].includes(access.door.side) &&
              (r.landing ||
                m.floors[f].some(
                  (other) => other.id === access.door?.to && other.landing,
                ))
            ) &&
            r.type !== "Passage" && (
              <label className="field">
                {l("Door position", "दरवाज़े की जगह")} ·{" "}
                {sideLabels[access.door.side]}
                <input
                  type="range"
                  value={door}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(e) => setDoor(e.target.valueAsNumber)}
                />
              </label>
            )}
          {!["Parking", "Passage", "Garden", "Terrace", "Balcony"].includes(
            r.type,
          ) && (
            <Select
              label={l("Window", "खिड़की")}
              value={windowSide}
              onChange={(s) => setWindow((s as Room["window"]) || "auto")}
              options={[
                ["auto", l("Auto", "अपने आप")],
                ["off", l("None", "नहीं")],
                ...sides
                  .filter(
                    (s) =>
                      outside(r, box(m.brief), s) && s !== access?.door?.side,
                  )
                  .map((s) => [s, sideLabels[s]] as [string, string]),
              ]}
            />
          )}
          <div className="fields">
            {access?.door && !access.door.open && !access.door.gate && (
              <label className="field">
                {l("Door width (ft)", "दरवाज़े की चौड़ाई (फुट)")}
                <input
                  type="number"
                  min={2}
                  max={8}
                  step=".01"
                  placeholder={String(access.door.size)}
                  value={doorWidth}
                  onChange={(e) => dw(e.target.value)}
                />
              </label>
            )}
            {(access?.window || windowWidth) && (
              <label className="field">
                {l("Window width (ft)", "खिड़की की चौड़ाई (फुट)")}
                <input
                  type="number"
                  min={1}
                  max={14}
                  step=".01"
                  placeholder={String(access?.window?.size ?? "")}
                  value={windowWidth}
                  onChange={(e) => ww(e.target.value)}
                />
              </label>
            )}
            <label className="field">
              {l("Wall colour · 3D", "दीवार का रंग · 3D")}
              <input
                type="color"
                value={paint ?? "#fff7e7"}
                onChange={(e) => colour(e.target.value)}
              />
            </label>
            {paint && (
              <button
                type="button"
                className="btn"
                onClick={() => colour(undefined)}
              >
                {l("Default colour", "पहले वाला रंग")}
              </button>
            )}
          </div>
          <div className="fields">
            <label className="field">
              {l("From left (ft)", "बाएँ से (फुट)")}
              <input
                type="number"
                step=".01"
                min="0"
                value={x}
                onChange={(e) => setX(+e.target.value)}
              />
            </label>
            <label className="field">
              {l("From rear (ft)", "पीछे से (फुट)")}
              <input
                type="number"
                step=".01"
                min="0"
                value={y}
                onChange={(e) => setY(+e.target.value)}
              />
            </label>
          </div>
        </details>
        {(bad || warning) && (
          <p className="warn" role="alert">
            {bad || warning}
          </p>
        )}
        <button className="btn primary">
          <Check size={16} />
          {l("Apply changes", "बदलाव लागू करें")}
        </button>
      </form>
      <details>
        <summary>{l("Swap rooms", "कमरे आपस में बदलें")}</summary>
        <Select
          label={l("Swap with", "किससे बदलें")}
          value={target}
          onChange={setTarget}
          options={[
            ["", l("Select room", "कमरा चुनें")],
            ...m.floors[f]
              .filter((s) => s.id !== r.id)
              .map(
                (s, i) =>
                  [s.id, roomName(s, hi) + " · " + s.w + " × " + s.h] as [
                    string,
                    string,
                  ],
              ),
          ]}
        />
        <button
          className="btn"
          disabled={!target}
          onClick={() => commit(swap(m, f, r.id, target), r.id)}
        >
          <Shuffle size={16} />
          {l("Swap locations", "जगह बदलें")}
        </button>
      </details>
      <details>
        <summary>{l("Split or add a room", "कमरा बाँटें या जोड़ें")}</summary>
        <Select
          label={l("New room", "नया कमरा")}
          options={types.map((k) => [k, hi ? labels[k] : k])}
          value={adding}
          onChange={(v) => add(v as Space)}
        />
        <div className="actions">
          <button
            className="btn"
            disabled={r.w < 6}
            onClick={() => split("x", adding)}
          >
            {l("Left / right", "दाएँ-बाएँ")}
          </button>
          <button
            className="btn"
            disabled={r.h < 6}
            onClick={() => split("y", adding)}
          >
            {l("Front / rear", "आगे-पीछे")}
          </button>
        </div>
        <button
          className="textlink"
          disabled={Math.max(r.w, r.h) < 6}
          onClick={() => split(r.w > r.h ? "x" : "y", r.type)}
        >
          <Copy size={15} />
          {l("Make two equal rooms", "दो एक जैसे कमरे बनाएँ")}
        </button>
      </details>
      <button
        type="button"
        className="textlink danger"
        onClick={() => {
          if (
            confirm(
              l(
                "Remove this space and leave the area vacant?",
                "यह कमरा हटाकर जगह खाली रखें?",
              ),
            )
          ) {
            if (
              commit(
                replaceFloor(
                  m,
                  f,
                  m.floors[f].filter((t) => t.id !== r.id),
                ),
                "",
              )
            )
              close();
          }
        }}
      >
        <Trash2 size={15} />
        {l("Remove room", "कमरा हटाएँ")}
      </button>
    </div>
  );
}
function blankId() {
  return crypto.randomUUID();
}
function NewRoom({
  m,
  f,
  commit,
  error,
  dismiss,
}: {
  dismiss: () => void;
  m: Building;
  f: number;
  commit: EditorProps["commit"];
  error: string;
}) {
  const { hi, l } = useApp(),
    bound = box(m.brief);
  const [type, kind] = useState<Space>("Bedroom");
  const list = m.floors[f],
    xs = [bound.x, ...list.map((t) => fmt(t.x + t.w))],
    ys = [bound.y, ...list.map((t) => fmt(t.y + t.h))];
  const space = { x: bound.x, y: bound.y, w: 6, h: 6 };
  outer: for (const x of xs)
    for (const y of ys) {
      if (
        x + 3 > bound.x + bound.w ||
        y + 3 > bound.y + bound.h ||
        list.some(
          (t) =>
            t.x < x + 3 &&
            t.y < y + 3 &&
            t.x + t.w > x + 0.001 &&
            t.y + t.h > y + 0.001,
        )
      )
        continue;
      Object.assign(space, {
        x,
        y,
        w: fmt(
          Math.min(
            bound.x + bound.w,
            ...list
              .filter((t) => t.x > x && t.y <= y && t.y + t.h > y)
              .map((t) => t.x),
          ) - x,
        ),
        h: fmt(
          Math.min(
            bound.y + bound.h,
            ...list
              .filter((t) => t.y > y && t.x <= x && t.x + t.w > x)
              .map((t) => t.y),
          ) - y,
        ),
      });
      break outer;
    }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      id = blankId();
    const get = (k: string) => Number(data.get(k));
    commit(
      replaceFloor(m, f, [
        ...list,
        {
          id,
          type,
          name: "",
          x: get("x"),
          y: get("y"),
          w: get("w"),
          h: get("h"),
        },
      ]),
      id,
    );
  }
  return (
    <Modal
      dismiss={dismiss}
      title={l("Add in vacant space", "खाली जगह में कमरा जोड़ें")}
    >
      <form onSubmit={submit}>
        <Select
          value={type}
          label={l("Type", "कमरा")}
          options={types.map((k) => [k, hi ? labels[k] : k])}
          onChange={(k) => kind(k as Space)}
        />
        <p className="hint">
          {l(
            "No space left? Select a room and split it first.",
            "खाली जगह नहीं है? किसी कमरे पर टैप करके उसे दो हिस्सों में बाँटें।",
          )}
        </p>
        <div className="fields">
          {(["x", "y", "w", "h"] as const).map((k, i) => (
            <label className="field" key={k}>
              {
                [
                  l("From left", "बाएँ से"),
                  l("From rear", "पीछे से"),
                  l("Width", "चौड़ाई"),
                  l("Depth", "लंबाई"),
                ][i]
              }{" "}
              (ft)
              <input
                name={k}
                type="number"
                min={i < 2 ? 0 : 3}
                step=".01"
                defaultValue={space[k]}
                required
              />
            </label>
          ))}
        </div>
        {error && <p className="warn">{error}</p>}
        <div className="submit">
          <button className="btn primary">{l("Add room", "कमरा जोड़ें")}</button>
        </div>
      </form>
    </Modal>
  );
}

type Local =
  "requirements" | "save" | "history" | "export" | "review" | "new" | null;
type Draft = { model: Building; parent?: string };
function loadDraft(key: string) {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(key) || "null",
    ) as Draft | null;
    if (
      value &&
      buildingSchema.safeParse(value.model).success &&
      !geometry(value.model)
    )
      return value;
  } catch {}
  return null;
}
function download(data: string, mime: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: mime }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Studio({ p }: { p: Project }) {
  const { hi, l, v, state, go, save, busy, page } = useApp();
  const approved = p.rows.find(
    (r): r is Row<"plan"> | Row<"design"> =>
      (r.kind === "plan" || r.kind === "design") && r.id === p.approvedId,
  );
  const [designId, chooseDesign] = useState<string | undefined>(
    approved?.kind === "design" ? approved.id : undefined,
  );
  const versions = of(p, "plan");
  const key = "buildai.draft." + state.user.id + ".plan." + p.id;
  const [start] = useState(() => {
    const previous = loadDraft(key);
    const draft = approved ? null : previous;
    const latest = approved ?? versions[0];
    const b = draft?.model.brief ?? latest?.model.brief ?? fromProject(p);
    const options =
      (p.shape === "Irregular" || p.shape === "Other") && !latest && !draft
        ? []
        : candidates(b);
    return {
      b,
      options,
      model: draft?.model ?? latest?.model ?? options[0],
      previous: approved ? previous : null,
      version:
        draft?.parent ?? (latest?.kind === "plan" ? latest.id : undefined),
      dirty: !!draft,
    };
  });
  const [options, setOptions] = useState(start.options),
    [model, setModel] = useState<Building | undefined>(start.model);
  const [parent, setParent] = useState<string | undefined>(start.version),
    [dirty, setDirty] = useState(start.dirty),
    [floor, F] = useState(0),
    [mobileEditor, editMobile] = useState(false),
    [historyLevel, historyFloor] = useState(0),
    [selected, choose] = useState(""),
    [modal, setModal] = useState<Local>(null);
  const [tool, drawTool] = useState<DraftLine["layer"] | "">(""),
    [origin, anchor] = useState<Point>(),
    [ortho, axis] = useState(false),
    [hideLines, hide] = useState(false);
  const [grid, setGrid] = useState(0.25),
    [dims, setDims] = useState(true),
    [names, setNames] = useState(true);
  const [zoom, Z] = useState(1),
    [furnish, decorate] = useState(true),
    [warning, warn] = useState(""),
    [preview, drag] = useState<Building>(),
    [history, track] = useState<Building[]>([]),
    [redo, forward] = useState<Building[]>([]);
  const [compact, setCompact] = useState(false);
  const [notes, describe] = useState(""),
    [lock, locking] = useState(false),
    [pick, setPick] = useState(versions[0]?.id || "");
  const print = useRef<HTMLDivElement>(null),
    sheet = useRef<HTMLDivElement>(null);
  const current = versions.find((v) => v.id === parent),
    approvedOpen =
      !!approved &&
      !dirty &&
      !!model &&
      fingerprint(model) === fingerprint(approved.model) &&
      (approved.kind === "design"
        ? designId === approved.id
        : parent === approved.id),
    locked = (!!current?.locked || approvedOpen) && !dirty;
  const reviewId =
    dirty || !model
      ? undefined
      : p.rows.find(
          (x) =>
            x.id === (designId || current?.id) &&
            (x.kind === "plan" || x.kind === "design") &&
            fingerprint(x.model) === fingerprint(model),
        )?.id;
  const [previous, keep] = useState(start.previous);
  function restoreApproved() {
    if (!approved) return;
    if (
      startModel(
        approved.model,
        candidates(approved.model.brief),
        approved.kind === "plan" ? approved : undefined,
      ) === false
    )
      return;
    chooseDesign(approved.kind === "design" ? approved.id : undefined);
    setDirty(false);
  }
  const approval = (
    <Approved p={p} current={approvedOpen} restore={restoreApproved} />
  );
  const issues = useMemo(() => (model ? review(model) : []), [model]);
  const conflict = model && prayerConflict(model);
  const brief = model?.brief ?? start.b;
  const rows = model?.floors[floor] || [];
  const selectedRoom = rows.find((r) => r.id === selected);
  const inHistory = versions.find((r) => r.id === pick) ?? versions[0];
  function show(mode: Local) {
    warn("");
    setModal(mode);
    if (mode === "save") {
      locking(false);
      describe("");
    }
  }
  function clear() {
    editMobile(false);
    choose("");
    drag(undefined);
    warn("");
  }
  function level(index: number) {
    drawTool("");
    anchor(undefined);
    clear();
    F(index);
    Z(1);
    sheet.current?.scrollTo(0, 0);
  }
  function zoomTo(n: number) {
    Z(n);
    requestAnimationFrame(() => {
      const el = sheet.current;
      if (el) {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
        el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
      }
    });
  }
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (dirty && model)
      sessionStorage.setItem(key, JSON.stringify({ model, parent }));
    else if (!previous) sessionStorage.removeItem(key);
  }, [model, parent, dirty, key, previous]);
  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (page === "3d") return;
      if (e.key === "Escape" && !modal && !compact) clear();
      if (
        modal ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(
          (e.target as HTMLElement).tagName,
        )
      )
        return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo(e.shiftKey);
      }
    }
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  });
  const discard = () =>
    !dirty ||
    options.some(
      (option) => JSON.stringify(option) === JSON.stringify(model),
    ) ||
    confirm(
      l(
        "Replace the unsaved draft? Saved versions will stay available.",
        "बिना सेव किया कच्चा नक्शा बदलें? सेव किए गए नक्शे सुरक्षित रहेंगे।",
      ),
    );
  function startModel(next: Building, plans: Building[], revision?: Revision) {
    if (!discard()) return false;
    chooseDesign(undefined);
    setModel(next);
    setOptions(plans);
    setParent(revision?.id);
    level(0);
    setDirty(!revision);
    track([]);
    forward([]);
    show(null);
  }
  function problem(m: Building) {
    const code =
      geometry(m) || (!buildingSchema.safeParse(m).success ? "INVALID" : "");
    if (code) return l(...(failure[code] || failure.INVALID));
    if (!conflict && prayerConflict(m)) {
      const issue = review(m).find(
        (x) => x.key === "prayerStack" || x.key === "prayerGap",
      )!;
      return l(...flagText[issue.key]);
    }
    return "";
  }
  function commit(next: Building, id = selected) {
    if (locked || !model) return false;
    const error = problem(next);
    if (error) {
      warn(error);
      return false;
    }
    if (JSON.stringify(next) !== JSON.stringify(model)) {
      track([...history.slice(-39), model]);
      forward([]);
      setModel(next);
      setDirty(true);
    }
    show(null);
    choose(id);
    return true;
  }
  function undo(reverse = false) {
    if (!model || locked) return;
    const list = reverse ? redo : history,
      last = list.at(-1);
    if (!last) return;
    if (reverse) {
      forward(redo.slice(0, -1));
      track([...history, model]);
    } else {
      forward([...redo, model]);
      track(history.slice(0, -1));
    }
    setModel(last);
    setDirty(true);
    clear();
  }
  function trace(x: number, y: number) {
    if (!tool || !model || locked) return;
    const pts = [
      ...outline(model.brief),
      ...model.floors[floor].flatMap((r) => [
        { x: r.x, y: r.y },
        { x: r.x + r.w, y: r.y },
        { x: r.x, y: r.y + r.h },
        { x: r.x + r.w, y: r.y + r.h },
      ]),
      ...(model.lines ?? [])
        .filter((l) => l.floor === floor)
        .flatMap((l) => [l.a, l.b]),
    ];
    const dist = (p: Point) => Math.hypot(x - p.x, y - p.y);
    const nearest = pts.sort((a, b) => dist(a) - dist(b))[0];
    const snap = (v: number, max: number) =>
      Math.min(
        max,
        Math.max(0, Math.round(Math.round(v / grid) * grid * 100) / 100),
      );
    const q =
      dist(nearest) < 0.38
        ? {
            x: Math.round(nearest.x * 100) / 100,
            y: Math.round(nearest.y * 100) / 100,
          }
        : { x: snap(x, model.brief.width), y: snap(y, model.brief.depth) };
    if (!origin) {
      anchor(q);
      return;
    }
    if (ortho) {
      if (Math.abs(q.x - origin.x) > Math.abs(q.y - origin.y)) q.y = origin.y;
      else q.x = origin.x;
    }
    if (
      commit(
        {
          ...model,
          lines: [
            ...(model.lines ?? []),
            { floor, layer: tool, a: origin, b: q },
          ],
        },
        "",
      )
    )
      anchor(undefined);
  }
  function wall(side: Side, d: number, final: boolean) {
    if (!model || locked || !selectedRoom) return;
    if (!d) {
      drag(undefined);
      warn("");
      return;
    }
    const next = moveWall(model, floor, selected, side, d);
    const err =
      geometry(next) === "OVERLAP"
        ? l(
            "Another room is in the way. Make space there first.",
            "वहाँ दूसरा कमरा है। पहले उस कमरे में जगह खाली करें।",
          )
        : problem(next);
    drag(!final && !err ? next : undefined);
    warn(err);
    if (final && !err) commit(next);
  }
  async function persist() {
    if (!model || busy || locked || conflict || (lock && issues.length)) return;
    if (
      lock &&
      !confirm(
        l(
          "Lock this concept? Future edits will be saved in a copy.",
          "यह नक्शा पक्का करें? आगे बदलाव उसकी कॉपी में होंगे।",
        ),
      )
    )
      return;
    const saved = await save({
      action: "save",
      kind: "plan",
      projectId: p.id,
      data: {
        model,
        name: "2D",
        date: new Date().toISOString().slice(0, 10),
        parentId: parent,
        locked: lock,
        notes,
      },
    });
    if (saved) {
      setParent(saved);
      setPick(saved);
      show(null);
      clear();
      setDirty(false);
      track([]);
      forward([]);
    }
  }
  function exportSVG() {
    const node = print.current
      ?.querySelectorAll("svg")
      [floor]?.cloneNode(true) as SVGSVGElement | undefined;
    if (!node) return;
    const box = node.viewBox.baseVal;
    const px = box.width / 30;
    const left = box.x,
      top = box.y,
      W = box.width,
      H = box.height;
    node.setAttribute("width", "1200");
    node.setAttribute("height", String(Math.round(((H + px * 4) * 1200) / W)));
    node.setAttribute(
      "viewBox",
      [left, top - px * 1.5, W, H + px * 4].join(" "),
    );
    const text = (s: string, y: number) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", "text");
      el.setAttribute("x", String(left + W / 2));
      el.setAttribute("text-anchor", "middle");
      el.setAttribute("y", String(y));
      el.setAttribute("font-size", String(px * 0.78));
      el.setAttribute("fill", "#223445");
      el.textContent = s;
      node.appendChild(el);
    };
    text(
      "BuildAI · " + p.name.slice(0, 22) + " · " + floorName(floor, l),
      top - px * 0.3,
    );
    text("Concept only · All dimensions in ft", top + H + px * 0.6);
    text("Professional review required before use", top + H + px * 1.7);
    download(
      new XMLSerializer().serializeToString(node),
      "image/svg+xml;charset=utf-8",
      "BuildAI-F" + floor + ".svg",
    );
    show(null);
  }
  function select(id: string, open = false) {
    clear();
    editMobile(open);
    choose(!open && selected === id ? "" : id);
  }
  const tip = (
    label: string,
    icon: React.ReactNode,
    act: () => void,
    disabled = false,
    active = false,
  ) => (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      title={label}
      className={"iconbtn" + (active ? " hot" : "")}
      onClick={act}
    >
      {icon}
    </button>
  );
  const alert = (entry: Issue, i: number) => (
    <button
      className="listbtn"
      key={i}
      onClick={() => {
        level(entry.floor);
        show(null);
        choose(entry.room?.id || "");
      }}
    >
      <TriangleAlert className="flag" size={17} />
      <div>
        {l(...flagText[entry.key])}
        <small>
          {floorName(entry.floor, l)} ·{" "}
          {entry.room ? roomName(entry.room, hi) : l("Requirements", "ज़रूरतें")}
        </small>
      </div>
      <ChevronRight size={16} />
    </button>
  );
  const summary = (b: Brief) =>
    b.width +
    " × " +
    b.depth +
    l(" ft · ", " फुट · ") +
    l(
      b.floors === 1 ? "G" : "G+" + (b.floors - 1),
      b.floors + (b.floors === 1 ? " मंज़िल" : " मंज़िलें"),
    ) +
    " · " +
    b.beds +
    l(" bed", " बेडरूम") +
    " · " +
    b.baths +
    l(" bath", " बाथरूम");
  const editor =
    model && selectedRoom && !locked ? (
      <Editor
        key={JSON.stringify(selectedRoom)}
        m={model}
        f={floor}
        room={selectedRoom}
        close={clear}
        compact={compact}
        warning={warning}
        commit={commit}
      />
    ) : null;
  const comparing = page !== "3d";
  const pair = useMemo(() => {
    if (!comparing) return [];
    const shared = (p.approvedPair ?? []).flatMap((id) => {
      const x = p.rows.find((r) => r.id === id);
      return x && (x.kind === "plan" || x.kind === "design") ? [x.model] : [];
    });
    return model ? shortlist(options, model, state.learning, shared) : [];
  }, [comparing, model, options, state.learning, p.approvedPair, p.rows]);
  const optionLetter = "AB"[
    Math.max(
      0,
      pair.findIndex(
        (x) => x === model || fingerprint(x) === fingerprint(model!),
      ),
    )
  ];
  if (page === "design" && model)
    return (
      <Design
        key={JSON.stringify(model)}
        p={p}
        model={model}
        letter={optionLetter}
        selected={designId}
        onSave={chooseDesign}
        restore={(m, id) => {
          if (startModel(m, candidates(m.brief)) === false) return false;
          chooseDesign(id);
          return true;
        }}
      />
    );
  if (page === "3d" && model)
    return (
      <Viewer
        hi={hi}
        preview={<PlanDrawing model={model} floor={floor} hi={hi} miniature />}
        key={JSON.stringify(model) + designId}
        approval={approval}
        designId={approvedOpen && approved?.kind === "plan" ? "" : designId}
        p={p}
        model={model}
        floor={floor}
        setFloor={level}
        version={
          dirty
            ? l("Draft", "कच्चा नक्शा")
            : current
              ? "v" + current.revision
              : l("Concept", "प्रस्ताव")
        }
        openRoom={(index, id) => {
          level(index);
          choose(id);
          go("plan", p.id);
        }}
      />
    );
  const currentModel = preview || model;
  const activeRoom = currentModel?.floors[floor]?.find(
    (r) => r.id === selected,
  );
  const repeated =
    floor > 0 && model && sameLayout(rows, model.floors[floor - 1]);
  const alternative =
    repeated && !locked && model && floor === model.floors.length - 1
      ? terraceOption(model)
      : undefined;
  const activeOption = (o: Building) =>
    !!model && fingerprint(o) === fingerprint(model);
  const titles =
    brief.stairs || brief.floors > 1
      ? [
          l("Stairs left", "सीढ़ी बाएँ"),
          l("Stairs right", "सीढ़ी दाएँ"),
          l("Stairs at rear", "सीढ़ी पीछे"),
        ]
      : [
          l("Left layout", "बायाँ नक्शा"),
          l("Right layout", "दायाँ नक्शा"),
          l("Alternate layout", "दूसरा नक्शा"),
        ];
  return (
    <div className="studio">
      <div className="studioScreen">
        <div className="planTop">
          <div className="planBrand">
            <button
              className="iconbtn"
              aria-label={l("Back to project", "प्रोजेक्ट पर जाएँ")}
              onClick={() => go("overview", p.id)}
            >
              <ArrowLeft size={19} />
            </button>
            <div>
              <h1>{l("2D Floor plan", "2D नक्शा")}</h1>
              <div className="sitePick">
                <select
                  aria-label={l("Select project", "प्रोजेक्ट चुनें")}
                  value={p.id}
                  onChange={(e) => go(page, e.target.value)}
                >
                  {state.projects
                    .filter((x) => !x.archived)
                    .map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
          <div className="actions">
            {model && (
              <button className="btn modelLink" onClick={() => go("3d", p.id)}>
                <Box size={17} />
                3D
              </button>
            )}
            <button
              className="btn"
              onClick={() => {
                setPick(versions[0]?.id || "");
                show("history");
              }}
            >
              <History size={17} />
              {l("Versions", "नक्शे")}{" "}
              {versions.length > 0 && <small>{versions.length}</small>}
            </button>
            {model && (
              <>
                <button className="btn" onClick={() => show("export")}>
                  <FileDown size={17} />
                  {l("Export", "डाउनलोड")}
                </button>
                {locked ? (
                  <button
                    className="btn primary"
                    onClick={() => {
                      clear();
                      setDirty(true);
                    }}
                  >
                    <Copy size={16} />
                    {l("Edit copy", "कॉपी में बदलाव")}
                  </button>
                ) : (
                  <button className="btn primary" onClick={() => show("save")}>
                    <Save size={17} />
                    {l("Save plan", "सेव करें")}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {!model ? (
          <div className="panel noPlan">
            <DraftingCompass size={40} />
            <h2>{l("Set the buildable rectangle", "घर बनाने की जगह तय करें")}</h2>
            <p>
              {l(
                "Check the dimensions, setbacks and number of rooms. Mark the corners for irregular sites.",
                "प्लॉट का माप, खाली जगह और कमरों की संख्या जाँचें। टेढ़े प्लॉट के लिए कोने दर्ज करें।",
              )}
            </p>
            <button
              className="btn primary"
              onClick={() => show("requirements")}
            >
              <Settings2 size={16} />
              {l("Plan requirements", "नक्शे की ज़रूरतें")}
            </button>
          </div>
        ) : (
          <>
            <div className="planSummary panel">
              <div className="briefDetails">
                <div className="compassIcon">
                  <DraftingCompass size={22} />
                </div>
                <div>
                  <strong>{summary(brief)}</strong>
                  <small>
                    {brief.road === "Unspecified"
                      ? l("Road direction unknown", "सड़क की दिशा तय नहीं")
                      : v(brief.road) + " " + l("road", "की सड़क")}{" "}
                    · {l("Street below", "सामने नीचे")} ·{" "}
                    {l("Setbacks", "खाली जगह")}{" "}
                    {brief.front + brief.rear + brief.left + brief.right
                      ? l("custom", "तय")
                      : "0 ft"}
                  </small>
                </div>
              </div>
              <button
                className="btn configure"
                onClick={() => show("requirements")}
              >
                <Settings2 size={16} />
                {l("Requirements", "ज़रूरतें बदलें")}
              </button>
            </div>
            <div className="planShortcuts">
              <button
                type="button"
                onClick={(e) => {
                  const button = e.currentTarget
                    .closest(".studioScreen")
                    ?.querySelector<HTMLButtonElement>(".labTrigger");
                  if (button?.getAttribute("aria-expanded") === "false")
                    button.click();
                  button?.focus({ preventScroll: true });
                  button?.scrollIntoView({ block: "start" });
                }}
              >
                {l("Compare plans", "दो नक्शे देखें")}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  const panel = e.currentTarget
                    .closest(".studioScreen")
                    ?.querySelector<HTMLDetailsElement>(".survey");
                  if (panel) {
                    panel.open = true;
                    panel
                      .querySelector("summary")
                      ?.focus({ preventScroll: true });
                    panel.scrollIntoView({ block: "start" });
                  }
                }}
              >
                {l("Site checks", "साइट की जाँच")}
              </button>
            </div>
            <PrayerNote model={model} hi={hi} />
            <SiteReview
              revision={reviewId}
              key={JSON.stringify([model, reviewId])}
              m={model}
              p={p}
              hi={hi}
              locked={locked}
              apply={(m) => commit(m)}
            />
            {approval}
            {previous && (
              <button
                className="textlink"
                onClick={() => {
                  if (
                    startModel(
                      previous.model,
                      candidates(previous.model.brief),
                    ) !== false
                  ) {
                    setParent(previous.parent);
                    keep(null);
                  }
                }}
              >
                {l("Open earlier unsaved draft", "पहले का कच्चा नक्शा खोलें")}
              </button>
            )}
            <PlanLab
              improve={
                locked || p.archived || !!p.approvedId
                  ? undefined
                  : (plans, index) => startModel(plans[index], plans)
              }
              p={p}
              model={model}
              options={pair}
              choose={(m) => {
                const saved = versions.find(
                  (r) => fingerprint(r.model) === fingerprint(m),
                );
                if (approved && fingerprint(approved.model) === fingerprint(m))
                  restoreApproved();
                else startModel(m, pair, saved);
              }}
            />
            <div className="workbench">
              <section className="panel drawingCard">
                <div className="optionBand">
                  {pair.map((o, i) => (
                    <button
                      key={i}
                      aria-pressed={activeOption(o)}
                      className={activeOption(o) ? "chosen" : ""}
                      onClick={() => {
                        if (!activeOption(o)) {
                          if (
                            approved &&
                            fingerprint(approved.model) === fingerprint(o)
                          )
                            restoreApproved();
                          else
                            startModel(
                              o,
                              pair,
                              versions.find(
                                (r) => fingerprint(r.model) === fingerprint(o),
                              ),
                            );
                        }
                      }}
                    >
                      <b>{"AB"[i]}</b>
                      <span>
                        {isOpenPlan(o)
                          ? o.variant === 0
                            ? l("Open plan", "खुला घर")
                            : brief.kitchen
                              ? l("Separate kitchen", "अलग रसोई")
                              : l("Right layout", "दायाँ नक्शा")
                          : o.variant === 2
                            ? l("Classic", "पारंपरिक")
                            : titles[o.variant]}
                      </span>
                    </button>
                  ))}
                  {!pair.length && (
                    <strong>{l("Saved concept", "सेव किया नक्शा")}</strong>
                  )}
                </div>
                <SpaceGuide
                  model={model}
                  options={pair}
                  floor={floor}
                  start={startModel}
                />
                <div className="canvasBar">
                  <FloorPicker
                    count={model.floors.length}
                    active={floor}
                    pick={level}
                    hi={hi}
                  />
                  <div className="toolstrip">
                    {tip(
                      l("Undo", "वापस करें"),
                      <Undo2 />,
                      () => undo(),
                      !history.length || locked,
                    )}
                    {tip(
                      l("Redo", "फिर करें"),
                      <Redo2 />,
                      () => undo(true),
                      !redo.length || locked,
                    )}
                    <i />
                    {tip(
                      l("Furniture", "फ़र्नीचर"),
                      <Sofa />,
                      () => decorate(!furnish),
                      false,
                      furnish,
                    )}
                    {tip(
                      l("Zoom out", "छोटा करें"),
                      <Minus />,
                      () => zoomTo(zoom - 0.25),
                      zoom <= 0.75,
                    )}
                    <button className="zoomLevel" onClick={() => zoomTo(1)}>
                      {zoom * 100}%
                    </button>
                    {tip(
                      l("Zoom in", "बड़ा करें"),
                      <Plus />,
                      () => zoomTo(zoom + 0.25),
                      zoom >= 3,
                    )}
                    {tip(l("Fit", "पूरा दिखाएँ"), <Maximize />, () => zoomTo(1))}
                  </div>
                </div>
                <details
                  className="timeAdvice cadTools"
                  onToggle={(e) => {
                    if (!e.currentTarget.open) {
                      drawTool("");
                      anchor(undefined);
                    }
                  }}
                >
                  <summary>
                    {l(
                      "CAD · snap, layers and alignment",
                      "दीवार मिलाएँ, माप और लाइन खींचें",
                    )}
                  </summary>
                  <div className="buildStack">
                    <label className="field">
                      {l("Drag step in feet", "खिसकाने का अंतर (फुट)")}
                      <select
                        value={grid}
                        onChange={(e) => setGrid(Number(e.target.value))}
                      >
                        {[1, 0.5, 0.25, 0.1, 0.01].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <div className="chips">
                      <button
                        aria-pressed={dims}
                        className={dims ? "selected" : ""}
                        onClick={() => setDims(!dims)}
                      >
                        {l("Dimensions", "माप")}
                      </button>
                      <button
                        aria-pressed={names}
                        className={names ? "selected" : ""}
                        onClick={() => setNames(!names)}
                      >
                        {l("Room labels", "नाम")}
                      </button>
                    </div>
                    {!locked && (
                      <>
                        <label className="field">
                          {l("Draw on plan", "नक्शे पर लाइन बनाएँ")}
                          <select
                            value={tool}
                            onChange={(e) => {
                              drawTool(
                                e.target.value as DraftLine["layer"] | "",
                              );
                              anchor(undefined);
                              hide(false);
                            }}
                          >
                            <option value="">
                              {l("Select rooms", "कमरा चुनें")}
                            </option>
                            <option value="MEASURE">
                              {l("Measure", "दूरी नापें")}
                            </option>
                            <option value="GUIDE">
                              {l("Guide", "गाइड लाइन")}
                            </option>
                            <option value="WATER">
                              {l("Water", "पानी का पाइप")}
                            </option>
                            <option value="POWER">
                              {l("Power", "बिजली का तार")}
                            </option>
                          </select>
                        </label>
                        {tool && (
                          <>
                            <label className="supplyCheck">
                              <input
                                type="checkbox"
                                checked={ortho}
                                onChange={(e) => axis(e.target.checked)}
                              />
                              {l(
                                "Horizontal or vertical only",
                                "सिर्फ़ सीधी या खड़ी लाइन",
                              )}
                            </label>
                            <small>
                              {origin
                                ? l("Tap end", "अंत चुनें") +
                                  " · " +
                                  origin.x +
                                  ", " +
                                  origin.y
                                : l(
                                    "Tap start, then end. Lines are notes only. Recheck after edits.",
                                    "पहले शुरुआत फिर अंत छुएँ। ये निशान हैं। दीवार बदलने पर दोबारा जाँचें।",
                                  )}
                            </small>
                            <button
                              className="btn"
                              onClick={() => {
                                drawTool("");
                                anchor(undefined);
                              }}
                            >
                              {l("Finish drawing", "लाइन बनाना बंद करें")}
                            </button>
                          </>
                        )}
                        {model.lines?.some((x) => x.floor === floor) && (
                          <div className="chips">
                            <button
                              onClick={() => {
                                hide(!hideLines);
                                anchor(undefined);
                                drawTool("");
                              }}
                            >
                              {hideLines
                                ? l("Show lines", "लाइन दिखाएँ")
                                : l("Hide lines", "लाइन छिपाएँ")}
                            </button>
                            <button
                              onClick={() => {
                                const lines = model.lines!.slice();
                                lines.splice(
                                  lines.map((x) => x.floor).lastIndexOf(floor),
                                  1,
                                );
                                commit({ ...model, lines });
                                anchor(undefined);
                              }}
                            >
                              {l("Remove last line", "आखिरी लाइन हटाएँ")}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {!locked &&
                    !tool &&
                    model.floors[floor].some((x) => x.id === selected) ? (
                      <Align
                        key={floor + selected}
                        room={model.floors[floor].find(
                          (x) => x.id === selected,
                        )!}
                        rooms={model.floors[floor]}
                        hi={hi}
                        wall={wall}
                      />
                    ) : (
                      <small>
                        {l(
                          "Select a room to align a wall.",
                          "दीवार मिलाने के लिए कमरा चुनें।",
                        )}
                      </small>
                    )}
                  </div>
                </details>
                <details className="timeAdvice">
                  <summary>
                    {l(
                      "Live estimate & precise wall edits",
                      "खर्च, हवा और दीवार का सही माप",
                    )}
                  </summary>
                  {(() => {
                    const a = study(p, currentModel!);
                    return (
                      <div className="buildStack">
                        <strong>
                          अनुमान {priceLabel(a.cost)}{" "}
                          {p.budget > 0
                            ? " · बजट से " +
                              priceLabel(Math.abs(a.gap)) +
                              (a.gap > 0 ? " ऊपर" : " कम")
                            : ""}
                        </strong>
                        <small>
                          मुख्य कमरों में खिड़की {a.lit}/{a.total} · दूसरे कमरे से अलग
                          दिशा में हवा का संभावित रास्ता {a.air}। यह धूप या हवा की
                          गारंटी नहीं है।
                        </small>
                        {a.items.map((i) => (
                          <small key={i.code}>
                            {hi ? i.hi : i.en} · {i.quantity} {i.unit} ×{" "}
                            {priceLabel(i.rate)} {i.local ? "साइट रेट" : "नमूना"}
                          </small>
                        ))}
                        <small>
                          रेट बदलने के लिए डिज़ाइन में सेव करें। पुराने बिल नहीं बदलेंगे।
                        </small>
                      </div>
                    );
                  })()}
                  {!locked &&
                    selected &&
                    model.floors[floor].some((r) => r.id === selected) && (
                      <form
                        className="buildStack"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const d = new FormData(e.currentTarget);
                          wall(
                            d.get("side") as Side,
                            Number(d.get("inches")) / 12,
                            true,
                          );
                        }}
                      >
                        <label className="field">
                          दीवार
                          <select name="side">
                            <option value="left">बाएँ</option>
                            <option value="right">दाएँ</option>
                            <option value="top">ऊपर</option>
                            <option value="bottom">नीचे</option>
                          </select>
                        </label>
                        <label className="field">
                          इंच · दाएँ या नीचे के लिए +, उलटी दिशा के लिए −
                          <input
                            name="inches"
                            type="number"
                            required
                            step=".25"
                            min="-240"
                            max="240"
                          />
                        </label>
                        <button className="btn">दीवार खिसकाएँ</button>
                      </form>
                    )}
                  {!selected && <small>दीवार खिसकाने के लिए पहले कमरा चुनें।</small>}
                </details>
                <div className="levelInfo" aria-live="polite">
                  <strong>
                    {floorName(floor, l)} · {floor + 1}/{model.floors.length}
                  </strong>
                  {activeRoom ? (
                    <>
                      <span>
                        {roomName(activeRoom, hi)} · {activeRoom.w} ×{" "}
                        {activeRoom.h} {l("ft", "फुट")}
                      </span>
                      {compact && !locked && (
                        <button
                          type="button"
                          className="textlink"
                          onClick={() => editMobile(true)}
                        >
                          {l("Edit room", "कमरा बदलें")}
                        </button>
                      )}
                    </>
                  ) : (
                    <span>
                      {area(rows)} {l("ft² inside", "वर्ग फुट अंदर")} ·{" "}
                      {rows.filter((r) => r.type === "Bedroom").length}{" "}
                      {l("bed", "बेडरूम")}
                    </span>
                  )}
                  {warning && <small role="alert">{warning}</small>}
                  {repeated && !selected && (
                    <small>
                      {l(
                        "This layout matches the floor below.",
                        "इसका माप नीचे वाली मंज़िल जैसा है।",
                      )}{" "}
                      {alternative && (
                        <button
                          type="button"
                          className="textlink"
                          onClick={() => commit(alternative, "")}
                        >
                          {l(
                            "Try another terrace layout",
                            "छत का दूसरा डिज़ाइन देखें",
                          )}
                        </button>
                      )}
                    </small>
                  )}
                </div>
                <div ref={sheet} className="sheet">
                  <div
                    className="paper"
                    style={{
                      height: zoom * 100 + "%",
                      width: zoom * 100 + "%",
                    }}
                  >
                    <PlanDrawing
                      key={floor}
                      model={currentModel!}
                      trace={!locked && tool ? trace : undefined}
                      origin={origin}
                      hideLines={hideLines}
                      grid={grid}
                      showDims={dims}
                      showNames={names}
                      floor={floor}
                      hi={hi}
                      furniture={furnish}
                      selected={selected}
                      onSelect={select}
                      onWall={!locked ? wall : undefined}
                    />
                  </div>
                </div>
                <div className="canvasFoot">
                  <span>
                    <i className="legendWall" />
                    {l("Wall", "दीवार")}
                  </span>
                  <span>
                    <i className="legendWindow" />
                    {l("Window", "खिड़की")}
                  </span>
                  <span>
                    <i className="legendDoor" />
                    {l("Door", "दरवाज़ा")}
                  </span>
                  <small>{l("′ feet · ″ inches", "′ फुट · ″ इंच")}</small>
                </div>
              </section>
              <div className="inspector">
                <section className="panel roomCard">
                  <div className="inspHeading">
                    <span>
                      {locked ? (
                        <LockKeyhole size={15} />
                      ) : (
                        <Layers size={16} />
                      )}
                      {current ? "v" + current.revision + " · " : ""}
                      {locked
                        ? l("Locked", "पक्का")
                        : dirty
                          ? l("Draft in this tab", "इस टैब में कच्चा नक्शा")
                          : current
                            ? l("Saved", "सेव है")
                            : l("Generated concept", "शुरुआती नक्शा")}
                    </span>
                    <button
                      className={
                        issues.length ? "reviewBtn flagged" : "reviewBtn"
                      }
                      onClick={() => show("review")}
                    >
                      {issues.length ? (
                        <TriangleAlert size={14} />
                      ) : (
                        <ShieldCheck size={15} />
                      )}
                      {issues.length || ""} {l("Checks", "जाँच")}
                    </button>
                  </div>
                  {!compact && editor ? (
                    editor
                  ) : (
                    <>
                      <div className="roomHeader">
                        <div>
                          <h2>
                            {l("Spaces", "कमरे")}{" "}
                            <span className="count">{rows.length}</span>
                          </h2>
                          <small>
                            {l("Enclosed area", "अंदर का क्षेत्र")} · {area(rows)}{" "}
                            ft²
                          </small>
                        </div>
                        {!locked && (
                          <button
                            className="textlink"
                            onClick={() => show("new")}
                          >
                            <Plus size={15} />
                            {l("Add", "जोड़ें")}
                          </button>
                        )}
                      </div>
                      {!locked && (
                        <small className="editHelp">
                          <MousePointer2 size={13} />
                          {l(
                            "Select a space to edit its size.",
                            "माप बदलने के लिए कमरा चुनें।",
                          )}
                        </small>
                      )}
                      <div className="roomList">
                        {rows.map((r) => (
                          <button
                            key={r.id}
                            className={
                              selected === r.id ? "roomLine on" : "roomLine"
                            }
                            onClick={() => select(r.id, compact)}
                          >
                            <i
                              className="swatch"
                              style={{ background: tones[r.type] }}
                            />
                            <span>{roomName(r, hi)}</span>
                            <small>
                              {r.w} × {r.h}
                            </small>
                            {!locked && <ChevronRight size={14} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </section>
                <div className="planNote">
                  <Info size={16} />
                  <div>
                    {note(l)}
                    {(p.setbacks ||
                      p.constraints ||
                      p.existing ||
                      p.corner ||
                      p.north ||
                      p.preferences ||
                      p.shape === "Irregular") && (
                      <p>
                        {l(
                          "Site notes need manual review under Requirements.",
                          "ज़रूरतें खोलकर साइट की शर्तें ज़रूर जाँचें।",
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      {model && (
        <section className="printPlan" ref={print}>
          {model.floors.map((rooms, i) => (
            <article key={i}>
              <h1>
                {p.name} · {floorName(i, l)}
              </h1>
              <p>
                BuildAI · {summary(model.brief)} · {area(rooms)}{" "}
                {l("ft²", "वर्ग फुट")} · {optionLetter}
              </p>
              <PlanDrawing
                model={model}
                hi={hi}
                floor={i}
                furniture={furnish}
              />
              <p>{note(l)}</p>
            </article>
          ))}
          <ReviewSheet revision={reviewId} m={model} hi={hi} p={p} />
        </section>
      )}
      {compact && mobileEditor && editor && !modal && (
        <Modal dismiss={clear} title={l("Edit room", "कमरा बदलें")}>
          {editor}
        </Modal>
      )}
      {modal === "requirements" && (
        <BriefForm
          dismiss={() => show(null)}
          p={p}
          initial={brief}
          apply={(_, next) => startModel(next[0], next)}
        />
      )}
      {modal === "new" && model && (
        <NewRoom
          dismiss={() => show(null)}
          m={model}
          f={floor}
          commit={commit}
          error={warning}
        />
      )}
      {modal === "review" && model && (
        <Modal
          dismiss={() => show(null)}
          title={l("Concept checks", "नक्शे की जाँच")}
        >
          <div className="designChecks">
            {issues.length ? (
              issues.map(alert)
            ) : (
              <p className="good">
                <ShieldCheck size={19} />
                {l(
                  "Room bounds, overlap, access paths and stair alignment checked.",
                  "सीमा, कमरों की जगह, रास्ते और सीढ़ी की स्थिति जाँची गई।",
                )}
              </p>
            )}
            <p>
              {l(
                "Room sizes are preliminary. Verify local rules, road clearance, structure, services and other Vastu preferences.",
                "कमरों और खिड़कियों का माप शुरुआती है। स्थानीय नियम, सड़क से दूरी, ढाँचा, सर्विस और वास्तु की बाकी पसंद जाँचें।",
              )}
            </p>
            <p>{note(l)}</p>
          </div>
        </Modal>
      )}
      {modal === "save" && model && (
        <Modal
          dismiss={() => show(null)}
          title={l("Save a new version", "नया नक्शा सेव करें")}
        >
          <div className="summary">
            <h3>
              {p.name} · v{versions.length + 1}
            </h3>
            <p>{summary(model.brief)}</p>
          </div>
          <label className="field mt">
            {l("Version note", "बदलाव का नोट")}
            <input
              maxLength={300}
              value={notes}
              onChange={(e) => describe(e.target.value)}
              placeholder={l("Optional", "वैकल्पिक")}
            />
          </label>
          <label className="toggle mt">
            <input
              type="checkbox"
              disabled={issues.length > 0}
              checked={lock}
              onChange={(e) => locking(e.target.checked)}
            />
            {l("Lock this concept", "इस नक्शे को पक्का करें")}
          </label>
          <p className="hint">
            {conflict
              ? l(
                  "Move the pooja room away from the bathroom before saving.",
                  "सेव करने से पहले पूजा घर और बाथरूम अलग करें।",
                )
              : issues.length
                ? l(
                    "Save a draft now. Review warnings before locking.",
                    "कच्चा नक्शा सेव कर सकते हैं। पक्का करने से पहले चेतावनियाँ जाँचें।",
                  )
                : l(
                    "Older versions remain unchanged. A lock records your choice, not statutory approval.",
                    "पुराने नक्शे सुरक्षित रहेंगे। पक्का करना आपकी पसंद दर्ज करता है। सरकारी मंज़ूरी अलग से चाहिए।",
                  )}
          </p>
          <div className="submit">
            <button
              disabled={busy || conflict}
              className="btn primary"
              onClick={persist}
            >
              <Save size={16} />
              {l("Save version", "नक्शा सेव करें")}
            </button>
          </div>
        </Modal>
      )}
      {modal === "history" && (
        <Modal
          dismiss={() => show(null)}
          title={l("Saved versions", "सेव किए नक्शे")}
        >
          {inHistory ? (
            <>
              <Select
                label={l("Version", "नक्शे")}
                value={inHistory.id}
                onChange={(id) => {
                  setPick(id);
                  historyFloor(0);
                }}
                options={versions.map((r) => [
                  r.id,
                  "v" +
                    r.revision +
                    " · " +
                    r.date +
                    " · " +
                    (r.locked ? l("Locked", "पक्का") : l("Draft", "कच्चा नक्शा")),
                ])}
              />
              {inHistory.model.floors.length > 1 && (
                <FloorPicker
                  count={inHistory.model.floors.length}
                  active={historyLevel % inHistory.model.floors.length}
                  pick={historyFloor}
                  hi={hi}
                />
              )}
              <div className="historyPreview">
                <PlanDrawing
                  model={inHistory.model}
                  floor={historyLevel % inHistory.model.floors.length}
                  hi={hi}
                />
              </div>
              <strong>{summary(inHistory.model.brief)}</strong>
              <p className="hint">{inHistory.notes}</p>
              <div className="submit">
                <button
                  className="btn primary"
                  onClick={() =>
                    startModel(
                      inHistory.model,
                      candidates(inHistory.model.brief),
                      inHistory,
                    )
                  }
                >
                  {l("Open version", "नक्शा खोलें")}
                  <ArrowRight size={16} />
                </button>
              </div>
            </>
          ) : (
            <p>
              {l(
                "Save your first concept to start a version history.",
                "पहला नक्शा सेव करने पर वह यहाँ दिखेगा।",
              )}
            </p>
          )}
        </Modal>
      )}
      {modal === "export" && model && (
        <Modal
          dismiss={() => show(null)}
          title={l("Export plan", "नक्शा डाउनलोड करें")}
        >
          <button
            className="listbtn"
            onClick={() => {
              show(null);
              setTimeout(() => window.print(), 140);
            }}
          >
            <Printer size={19} />
            <div>
              {l("Print / Save PDF", "प्रिंट / PDF सेव करें")}
              <small>
                {l(
                  "All floors · choose Save as PDF",
                  "सभी मंज़िलें · प्रिंट में Save as PDF चुनें",
                )}
              </small>
            </div>
            <ChevronRight size={16} />
          </button>
          <button className="listbtn" onClick={exportSVG}>
            <Download size={19} />
            <div>
              SVG · {floorName(floor, l)}
              <small>{l("Scalable drawing", "वेक्टर ड्रॉइंग")}</small>
            </div>
            <ChevronRight size={16} />
          </button>
          <button
            className="listbtn"
            onClick={() => {
              download(
                JSON.stringify(
                  { project: p.name, model, units: "ft", notice: note(l) },
                  null,
                  2,
                ),
                "application/json",
                "BuildAI-Plan.json",
              );
              show(null);
            }}
          >
            <Download size={19} />
            <div>
              JSON
              <small>
                {l("Building model · all floors", "सभी मंज़िलों का डेटा")}
              </small>
            </div>
            <ChevronRight size={16} />
          </button>
          <button
            className="listbtn"
            onClick={() => {
              download(
                cadFloor(model, floor),
                "application/dxf",
                "BuildAI-F" + floor + ".dxf",
              );
              show(null);
            }}
          >
            <Download size={19} />
            <div>
              DXF · {floorName(floor, l)}
              <small>
                {l("CAD layers · 1 unit = 1 ft", "CAD फ़ाइल · एक यूनिट एक फुट")}
              </small>
            </div>
            <ChevronRight size={16} />
          </button>
          <p className="hint">{note(l)}</p>
        </Modal>
      )}
    </div>
  );
}
