import { hindiLevel } from "../domain/plan";
import { StairTour } from "./StairTour";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft,
  Eye,
  ChevronDown,
  Download,
  DraftingCompass,
  Box,
  House,
  Layers,
  Sun,
  Sunset,
  Plus,
  Minus,
  RotateCcw,
  Move,
  Expand,
  Shrink,
  Orbit,
  X,
  Info,
  ChevronRight,
  Sofa,
  BrickWall,
  Square,
  PanelTop,
  PanelLeft,
  MousePointer2,
  TriangleAlert,
} from "lucide-react";
import PhotoStudio from "./PhotoStudio";
import { useApp } from "./ui";
import { of, type Project } from "../domain/model";
import {
  buildingSchema,
  type Building,
  roomName,
  fmt,
  review,
  area,
} from "../domain/plan";
import { createScene, type View } from "./ModelScene";
import { type Hit, type Part, finishes } from "./ModelParts";
import {RouteTour} from "./RouteTour";
import { riseAt } from "../domain/walls";
type Props = {
  approval?: React.ReactNode;
  designId?: string;
  p: Project;
  model: Building;
  version: string;
  floor: number;
  setFloor: (f: number) => void;
  openRoom: (f: number, id: string) => void;
};
export default function Viewer({
  approval,
  designId,
  p,
  model,
  version,
  floor,
  setFloor,
  openRoom,
}: Props) {
  const { state, l, hi, go } = useApp();
  const matches = useMemo(() => {
    const modelKey = JSON.stringify(buildingSchema.parse(model));
    return of(p, "design").filter(d => JSON.stringify(d.model) === modelKey);
  }, [model, p.rows]);
  const design =
    designId === ""
      ? undefined
      : (matches.find((r) => r.id === designId) ?? matches[0]);
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createScene>>(null);
  const [roomId, enter] = useState("");
  const [outside, showExterior] = useState(false),
    [stack, split] = useState(false),
    [morning, dawn] = useState(false),
    [tall, setTall] = useState(false),
    [furniture, furnish] = useState(true),
    [finish, paint] = useState(design?.finish ?? 0),
    [evening, dim] = useState(false),
    [pan, setPan] = useState(false),
    [wide, expand] = useState(false);
  const [hit, select] = useState<Hit>(),
    [view, angle] = useState<View>(),
    [failed, fail] = useState(false),
    [ready, loaded] = useState(false),
    [attempt, retry] = useState(0);
  const { brief: b, floors } = model;
  useEffect(() => {
    const canvas = ref.current!;
    function lost(e: Event) {
      e.preventDefault();
      fail(true);
      loaded(false);
    }
    canvas.addEventListener("webglcontextlost", lost);
    let active = true;
    try {
      const current = createScene(canvas, model, select, () =>
        angle(undefined),
      );
      scene.current = current;
      if (!current) fail(true);
    } catch {
      fail(true);
    }
    const frame = requestAnimationFrame(() => {
      if (active && scene.current) loaded(true);
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [model, attempt]);
  useEffect(() => {
    scene.current?.update({
      outside,
      stack,
      floor,
      tall: !stack && (tall || !!roomId),
      roomId,
      finish,
      furniture,
      rooms: design?.rooms,
    });
    scene.current?.highlight(hit);
  }, [stack, outside, floor, tall, finish, furniture, attempt, model, roomId]);
  useEffect(() => {
    scene.current?.highlight(hit);
  }, [hit]);
  useEffect(() => {
    scene.current?.light(evening, morning);
  }, [evening, morning, model, attempt]);
  useEffect(() => {
    scene.current?.pan(pan);
  }, [pan, attempt]);
  useEffect(() => {
    angle("angle");
  }, [stack, outside, tall, attempt, roomId]);
  useEffect(() => {
    if (!wide) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [wide]);
  const level = (i: number) =>
    i ? l("Floor " + i, hindiLevel(i)) : l("Ground", "नीचे की मंज़िल");
  const interiors = (f: number) =>
    floors[f].filter((r) =>
      [
        "Bedroom",
        "Dining",
        "Living",
        "Study",
        "Lounge",
        "Kitchen",
        "Stairs",
      ].includes(r.type),
    );
  const tour = interiors(floor);
  const current = tour.find((r) => r.id === roomId);
  const label = stack
    ? l("All floors · spaced view", "सभी मंज़िलें · अलग करके")
    : outside
      ? l("Exterior", "बाहर से")
      : level(floor);
  function visit() {
    if (current) {
      enter("");
      return;
    }
    const f = hit?.floor ?? floor;
    const choices = interiors(f);
    const next =
      choices.find((r) => r.id === hit?.id) ??
      choices.find((r) => r.type === "Bedroom") ??
      choices[0];
    if (!next) return;
    choose(f);
    setPan(false);
    enter(next.id);
  }
  const parts: Record<Part, string> = {
    door: l("Door", "दरवाज़ा"),
    window: l("Window", "खिड़की"),
    floor: l("Floor", "फ़र्श"),
    wall: l("Wall", "दीवार"),
    stairs: l("Stairs", "सीढ़ी"),
    furniture: l("Furniture", "फ़र्नीचर"),
    roof: l("Roof", "छत"),
    rail: l("Railing", "रेलिंग"),
  };
  const room = hit && floors[hit.floor]?.find((r) => r.id === hit.id);
  const issues = review(model).length;
  function choose(i: number) {
    split(false);
    enter("");
    showExterior(i < 0);
    select(undefined);
    if (i >= 0) setFloor(i);
  }
  function fit(v: View) {
    scene.current?.fit(v);
    angle(v);
  }
  function save() {renderImage(1920)}
function renderImage(pixels:number) {try{
    scene.current?.snapshot(
      "BuildAI   /   " +
        p.name +
        "   ·   " +
        label +
        (current ? " · " + roomName(current, hi) : "") +
        "   ·   " +
        b.width +
        " × " +
        b.depth +
        " ft   ·   " +
        version,
      l(
        "3D concept only. Verify site measurements and structure before construction.",
        "यह शुरुआती 3D प्रस्ताव है। निर्माण से पहले साइट के माप और संरचना की जाँच कराएँ।",
      ),
      evening ? "#f4dfcf" : "#e9eeef",pixels
    );}catch{alert(l("Try a smaller image.","छोटे माप की तस्वीर चुनें।"))}
  }
  const cams = [
    ["angle", Box, l("3D view", "तिरछा")],
    ["top", Square, l("Top", "ऊपर")],
    ["front", PanelTop, l("Front", "सामने")],
    ["side", PanelLeft, l("Side", "साइड")],
  ] as const;
  const icon = (I: typeof Box, name: string, fn: () => void, on = false) => (
    <button
      onClick={fn}
      aria-label={name}
      title={name}
      className={on ? "lit" : ""}
    >
      <I size={18} />
    </button>
  );
  const toggle = (I: typeof Box, name: string, on: boolean, fn: () => void) => (
    <button className="mSwitch" role="switch" aria-checked={on} onClick={fn}>
      <I size={18} />
      {name}
      <i />
    </button>
  );
  return (
    <div className="studioScreen threeStudio">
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
            <h1>{l("3D model", "3D मॉडल")}</h1>
            <div className="sitePick">
              <select
                value={p.id}
                aria-label={l("Select project", "प्रोजेक्ट चुनें")}
                onChange={(e) => go("3d", e.target.value)}
              >
                {state.projects
                  .filter((x) => !x.archived)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => go("plan", p.id)}>
            <DraftingCompass size={17} />
            {l("2D Floor plan", "2D नक्शा")}
          </button>
          <button
            className="btn primary"
            disabled={!ready || failed}
            onClick={save}
          >
            <Download size={17} />
            {l("Save image", "तस्वीर सेव करें")}
          </button>
        </div>
      </div>
      {approval}
      <div className="modelGrid">
        <section className={"panel mStage" + (wide ? " expanded" : "")}>
          <div className="mNav">
            <div className="mViews">
              <button aria-pressed={outside} onClick={() => choose(-1)}>
                <House size={16} />
                {l("Exterior", "बाहर से")}
              </button>
              {floors.map((_, i) => (
                <button
                  key={i}
                  aria-pressed={!stack && !outside && floor === i}
                  onClick={() => choose(i)}
                >
                  {i === 0 && <Layers size={16} />}
                  {level(i)}
                </button>
              ))}
              {floors.length > 1 && (
                <button
                  aria-pressed={stack}
                  onClick={() => {
                    choose(floor);
                    split(true);
                  }}
                >
                  <Layers size={16} />
                  {l("All floors", "सभी मंज़िलें")}
                </button>
              )}
            </div>
            <div className="mIcons">
              {!failed &&
                ready &&
                interiors(hit?.floor ?? floor).length > 0 && (
                  <button className="roomEntry" onClick={visit}>
                    {current ? <ArrowLeft size={16} /> : <Eye size={16} />}{" "}
                    {current
                      ? l("Exit room", "बाहर आएँ")
                      : l("Room view", "अंदर जाएँ")}
                  </button>
                )}
              {wide && icon(Download, l("Save image", "तस्वीर सेव करें"), save)}
              {icon(
                wide ? Shrink : Expand,
                wide
                  ? l("Exit full screen", "छोटा करें")
                  : l("Full screen", "पूरी स्क्रीन"),
                () => expand(!wide),
              )}
            </div>
          </div>
          <div className={"mFrame" + (evening ? " sunset" : "")}>
            <canvas
              key={attempt}
              ref={ref}
              className={pan ? "pan" : ""}
              aria-label={l("Interactive 3D model", "घर का 3D मॉडल")}
            />
            {!failed && ready && (
              <>
                <span className="mBadge">
                  <span>{"ABC"[model.variant]}</span>
                  {current ? roomName(current, hi) : version} <b>·</b>{" "}
                  {current?.w ?? b.width} × {current?.h ?? b.depth} ft
                </span>
                <div className="mFloat mIcons">
                  {icon(Plus, l("Zoom in", "बड़ा करें"), () =>
                    scene.current?.zoom(1.23),
                  )}
                  {icon(Minus, l("Zoom out", "छोटा करें"), () =>
                    scene.current?.zoom(1 / 1.23),
                  )}
                  <hr />
                  {!current &&
                    icon(
                      pan ? Orbit : Move,
                      pan ? l("Orbit", "घुमाएँ") : l("Pan", "खिसकाएँ"),
                      () => setPan(!pan),
                      pan,
                    )}
                  {icon(RotateCcw, l("Reset view", "पहले जैसा देखें"), () => {
                    setPan(false);
                    fit("angle");
                  })}
                </div>
                {current ? (
                  <div className="mHint">
                    <Orbit size={16} />
                    {l("Drag to look around", "चारों ओर देखने के लिए खींचें")}
                  </div>
                ) : hit && room ? (
                  <div className="mPicked">
                    <div>
                      <strong>
                        {roomName(room, hi)} · {level(hit.floor)}
                      </strong>
                      <small>
                        {parts[hit.part]} · {room.w} × {room.h} ft ·{" "}
                        {fmt(room.w * room.h)} ft²
                      </small>
                    </div>
                    <button
                      className="textlink"
                      onClick={() => openRoom(hit.floor, hit.id)}
                    >
                      2D
                      <ChevronRight size={15} />
                    </button>
                    {icon(X, l("Clear selection", "चयन हटाएँ"), () =>
                      select(undefined),
                    )}
                  </div>
                ) : (
                  <div className="mHint">
                    <Orbit size={16} />
                    {pan
                      ? l("Drag to pan", "खिसकाने के लिए खींचें")
                      : l("Drag to rotate", "घुमाने के लिए खींचें")}{" "}
                    <b>·</b> {l("Tap a room", "कमरा चुनें")}
                  </div>
                )}
              </>
            )}
            {!ready && !failed && (
              <div className="mWait">
                <Box size={32} />
                {l("Preparing the model…", "3D मॉडल बन रहा है…")}
              </div>
            )}
            {failed && (
              <div role="alert" className="mWait">
                <Info size={34} />
                <strong>
                  {l("3D needs WebGL 2", "3D के लिए WebGL 2 चाहिए")}
                </strong>
                <p>
                  {l(
                    "Enable hardware acceleration in your browser, or view the same layout in 2D.",
                    "ब्राउज़र में हार्डवेयर एक्सेलेरेशन चालू करें या यही नक्शा 2D में देखें।",
                  )}
                </p>
                <button
                  className="btn"
                  onClick={() => {
                    fail(false);
                    loaded(false);
                    retry(attempt + 1);
                  }}
                >
                  {l("Retry", "फिर कोशिश करें")}
                </button>
                <button
                  className="btn primary"
                  onClick={() => go("plan", p.id)}
                >
                  2D
                </button>
              </div>
            )}
          </div>
          {ready&&!failed&&<RouteTour key={"walk-"+floor+attempt+roomId} scene={scene} m={model} f={floor} hi={hi} inside={!!current} enter={()=>{const r=tour.find(r=>r.type==="Living"||r.type==="Lounge")??tour[0];if(r){choose(floor);enter(r.id)}}}/>}
          {ready&&!failed&&<div className="crewButtons"><button className="btn" onClick={()=>renderImage(3840)}>{l("Detailed PNG · 3840 px","बड़ी तस्वीर · 3840 px")}</button></div>}
          {ready && !failed && (
            <StairTour
              key={attempt}
              scene={scene}
              model={model}
              hi={hi}
              floor={floor}
              arrive={(dest, id) => {
                choose(dest);
                setPan(false);
                enter(id);
              }}
            />
          )}
          {current && (
            <div className="crewButtons">
              <button className="btn" onClick={() => scene.current?.walk(-1.5)}>
                ↓ पीछे
              </button>
              <button className="btn" onClick={() => scene.current?.walk(1.5)}>
                ↑ आगे
              </button>
              <small>घुमाकर दिशा चुनें या तीर की कुंजियाँ दबाएँ</small>
            </div>
          )}
          <div className="mCameras">
            {current ? (
              <label className="roomTour">
                <Eye size={16} />
                {l("Room", "कमरा")}
                <select
                  value={roomId}
                  aria-label={l("Room view", "कमरे का दृश्य")}
                  onChange={(e) => enter(e.target.value)}
                >
                  {tour.map((r, i) => (
                    <option value={r.id} key={r.id}>
                      {i + 1}. {roomName(r, hi)} · {r.w} × {r.h} ft
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              cams.map(([k, I, name]) => (
                <button
                  key={k}
                  aria-pressed={view === k}
                  onClick={() => fit(k)}
                >
                  <I size={17} />
                  {name}
                </button>
              ))
            )}
          </div>
        </section>
        <div className="mSettings">
          <div className="panel mControls">
            <PhotoStudio
              key={p.id}
              projectId={p.id}
              ready={ready && !failed && current?.type !== "Stairs"}
              prepare={() => {
                if (!current && !outside) {
                  if (interiors(hit?.floor ?? floor).length) visit();
                  else choose(-1);
                }
              }}
              capture={() => {
                if (!scene.current || (!outside && !current)) return;
                return {
                  space: outside ? "Exterior" : current!.type,
                  evening,
                  reference: scene.current.reference(evening),
                };
              }}
            />
            <div className="mHeading">
              <h2>{l("View settings", "देखने के विकल्प")}</h2>
              <span>{b.floors === 1 ? "G" : "G+" + (b.floors - 1)}</span>
            </div>
            <div className="mGroup">
              <h3>{l("Lighting", "रोशनी")}</h3>
              <div className="mLights">
                <button
                  aria-pressed={morning}
                  onClick={() => {
                    dim(false);
                    dawn(true);
                  }}
                >
                  {l("Morning", "सुबह")}
                </button>
                <button
                  aria-pressed={!evening && !morning}
                  onClick={() => {
                    dim(false);
                    dawn(false);
                  }}
                >
                  <Sun size={17} />
                  {l("Day", "दिन")}
                </button>
                <button
                  aria-pressed={evening}
                  onClick={() => {
                    dim(true);
                    dawn(false);
                  }}
                >
                  <Sunset size={17} />
                  {l("Evening", "शाम")}
                </button>
              </div>
              <small>
                {b.road === "Unspecified"
                  ? l(
                      "Example light assuming a south-facing road.",
                      "उदाहरण में सड़क दक्षिण में मानी है।",
                    )
                  : l(
                      "Approximate light based on road direction.",
                      "सड़क की दिशा के हिसाब से रोशनी का अंदाज़ा।",
                    )}
              </small>
            </div>
            <div className="mGroup">
              <h3>{l("Wall finish", "दीवार का रंग")}</h3>
              <div className="mColors">
                {finishes.map((s, i) => (
                  <button
                    key={i}
                    aria-pressed={i === finish}
                    onClick={() => paint(i)}
                  >
                    <i
                      style={{
                        background:
                          "linear-gradient(120deg," +
                          s.wall +
                          " 56%," +
                          s.accent +
                          " 56% 78%," +
                          s.trim +
                          " 78%)",
                      }}
                    />
                    {
                      [
                        l("Ivory", "आइवरी"),
                        l("Mist", "स्लेटी"),
                        l("Clay", "मिट्टी"),
                      ][i]
                    }
                  </button>
                ))}
              </div>
            </div>
            <div className="mGroup">
              {toggle(Sofa, l("Furniture", "फ़र्नीचर"), furniture, () => {
                furnish(!furniture);
                select(undefined);
              })}
              {!outside &&
                !stack &&
                !current &&
                toggle(
                  BrickWall,
                  l("Full-height walls", "पूरी दीवारें"),
                  tall,
                  () => setTall(!tall),
                )}
            </div>
          </div>
          <div className="panel mFacts">
            <button
              className="textlink"
              style={{ marginBottom: 10 }}
              onClick={() => go("design", p.id)}
            >
              {l("Design & cost", "डिज़ाइन व लागत")} <ChevronRight size={16} />
            </button>
            <div>
              <strong>{label}</strong>
              <b>
                {fmt(
                  outside || stack
                    ? floors.reduce((a, f) => a + area(f), 0)
                    : area(floors[floor]),
                )}{" "}
                ft²
              </b>
            </div>
            <small>
              {l("Enclosed area", "अंदर का क्षेत्र")} · {riseAt(model,floor)} ft{" "}
              {b.site?.surveyed&&b.site.heights.length===floors.length?l("Recorded height","दर्ज ऊँचाई"):l("assumed floor height", "अनुमानित ऊँचाई")}
            </small>
            {stack && (
              <small>
                {l(
                  "Floor spacing is exaggerated to show rooms.",
                  "कमरे दिखाने के लिए मंज़िलों की दूरी बढ़ाई गई है।",
                )}
              </small>
            )}
            {!outside && !stack && !current && (
              <label>
                <MousePointer2 size={16} />
                <select
                  value={hit?.id ?? ""}
                  aria-label={l("Select space", "कमरा चुनें")}
                  onChange={(e) =>
                    select(
                      e.target.value
                        ? { floor, id: e.target.value, part: "floor" }
                        : undefined,
                    )
                  }
                >
                  <option value="">{l("Select a space", "कमरा चुनें")}</option>
                  {floors[floor].map((r) => (
                    <option value={r.id} key={r.id}>
                      {roomName(r, hi)} · {r.w} × {r.h} ft
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!!issues && (
              <button className="warn" onClick={() => go("plan", p.id)}>
                <TriangleAlert size={15} /> {issues}{" "}
                {l("checks in 2D", "जाँच 2D में देखें")}
              </button>
            )}
          </div>
          <div className="planNote">
            <Info size={16} />
            {l(
              "Concept only. Furniture and finishes are illustrative. Verify all dimensions and structure before construction.",
              "शुरुआती मॉडल। फ़र्नीचर और रंग उदाहरण हैं। निर्माण से पहले माप और संरचना की जाँच कराएँ।",
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
