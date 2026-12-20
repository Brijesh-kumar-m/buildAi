import { useState, useRef } from "react";
import {
  box,
  fmt,
  type Brief,
  type Side,
  type Room,
  roomName,
  endX,
  endY,
} from "../domain/plan";
import {
  outline,
  plotArea,
  validParcel,
  importSite,
  type Point,
} from "../domain/parcel";

export function Survey({
  b,
  set,
  hi,
}: {
  b: Brief;
  set: (v: Brief) => void;
  hi: boolean;
}) {
  const l = (en: string, h: string) => (hi ? h : en);
  const [index, pick] = useState(0),
    [snap, grid] = useState(0.5),
    [error, fail] = useState(""),
    [undo, history] = useState<Brief[]>([]);
  const drag = useRef<number | null>(null);
  if (!(b.width >= 12 && b.width <= 150 && b.depth >= 15 && b.depth <= 200))
    return null;
  const p = outline(b),
    k = Math.min(index, p.length - 1),
    a = p[k],
    v = p[(k + 1) % p.length],
    ok = validParcel(b);
  const { width: w, depth: h } = b,
    unit = Math.max(w, h) / 32;
  const rect = ok ? box(b) : null;
  const remember = () => history((old) => [...old.slice(-29), b]);
  function change(points: Point[], save = true) {
    if (save) remember();
    fail("");
    set({ ...b, boundary: points, taper: 0 });
  }
  const move = (i: number, point: Point, save = true) =>
    change(
      p.map((q, j) => (i === j ? point : q)),
      save,
    );
  return (
    <details className="timeAdvice survey">
      <summary>{l("Plot corners & DXF", "टेढ़ा प्लॉट और DXF")}</summary>
      <div className="buildStack">
        <small>
          {l(
            "Drag a corner or enter coordinates in feet from the rear left. Road below. The shaded house area stays rectangular.",
            "कोना खिसकाएँ या पीछे बाईं ओर से फुट में दूरी भरें। सड़क नीचे है। हरे आयत में कमरे बनेंगे।",
          )}
        </small>
        <div className="chips">
          <button
            type="button"
            onClick={() => {
              remember();
              pick(0);
              set({ ...b, taper: 0, boundary: undefined });
            }}
          >
            {l("Rectangle", "आयत")}
          </button>
          <button
            type="button"
            onClick={() => {
              change([
                { x: 0, y: 0 },
                { x: fmt(w * 0.66), y: 0 },
                { x: fmt(w * 0.66), y: fmt(h * 0.32) },
                { x: w, y: fmt(h * 0.32) },
                { x: w, y: h },
                { x: 0, y: h },
              ]);
              pick(1);
            }}
          >
            {l("L shape", "L आकार")}
          </button>
          <button
            type="button"
            onClick={() => {
              change(p.map((q) => ({ x: fmt(w - q.x), y: q.y })));
            }}
          >
            {l("Mirror", "दाएँ-बाएँ पलटें")}
          </button>
          <button
            type="button"
            disabled={!undo.length}
            onClick={() => {
              set(undo.at(-1)!);
              history(undo.slice(0, -1));
              pick(0);
              fail("");
            }}
          >
            {l("Undo", "वापस")}
          </button>
        </div>
        <svg
          aria-label="Plot boundary"
          viewBox={[-unit * 2, -unit * 2, w + unit * 4, h + unit * 5].join(" ")}
          style={{
            width: "100%",
            height: 280,
            touchAction: "none",
            background: "#f4f8f8",
            borderRadius: 12,
          }}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            const svg = e.currentTarget,
              m = svg.getScreenCTM();
            if (!m) return;
            const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              m.inverse(),
            );
            const value = (n: number, max: number) =>
              fmt(Math.max(0, Math.min(max, Math.round(n / snap) * snap)));
            move(drag.current, { x: value(q.x, w), y: value(q.y, h) }, false);
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <polygon
            points={p.map((q) => q.x + "," + q.y).join(" ")}
            fill={ok ? "#dae6eb" : "#ffe5e2"}
            stroke={ok ? "#245579" : "#ae3630"}
            strokeWidth={unit * 0.16}
          />
          {rect && rect.w > 0 && rect.h > 0 && (
            <rect
              {...{ x: rect.x, y: rect.y, width: rect.w, height: rect.h }}
              stroke="#087760"
              fill="#bde8d7"
              strokeDasharray={unit * 0.5}
              strokeWidth={unit * 0.12}
            />
          )}
          <path
            d={`M0 ${h + unit * 1.85}H${w}`}
            stroke="#82909b"
            strokeWidth={unit * 0.5}
          />
          {p.map((q, i) => (
            <g
              key={i}
              style={{ cursor: "grab" }}
              onPointerDown={(e) => {
                e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                drag.current = i;
                pick(i);
                remember();
              }}
            >
              <circle
                cx={q.x}
                cy={q.y}
                r={unit * 1.06}
                fill={i === k ? "#b24a0e" : "#183e56"}
              />
              <text
                x={q.x}
                y={q.y + unit * 0.36}
                fontSize={unit * 1.1}
                fill="white"
                textAnchor="middle"
              >
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
        {ok ? (
          <b>
            {l("Land", "ज़मीन")} {fmt(plotArea(p))} ft² ·{" "}
            {l("Build area", "घर की जगह")} {rect?.w} × {rect?.h} ft
          </b>
        ) : (
          <b role="alert">
            {l(
              "Check for crossing lines or overlapping points.",
              "लाइनें आपस में कट रही हैं या कोने गलत हैं।",
            )}
          </b>
        )}
        <div className="buildFields">
          <label className="field">
            {l("Corner", "कोना")}
            <select value={k} onChange={(e) => pick(Number(e.target.value))}>
              {p.map((q, i) => (
                <option key={i} value={i}>
                  {i + 1} · {q.x}, {q.y}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {l("Snap (ft)", "ग्रिड (फुट)")}
            <select value={snap} onChange={(e) => grid(Number(e.target.value))}>
              {[1, 0.5, 0.25, 0.01].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {(["x", "y"] as const).map((axis) => (
            <label className="field" key={k + axis + a[axis]}>
              {axis === "x" ? l("From left", "बाएँ से") : l("From rear", "पीछे से")}{" "}
              (ft)
              <input
                type="number"
                min={0}
                max={axis === "x" ? w : h}
                step=".01"
                defaultValue={a[axis]}
                onBlur={(e) => {
                  if (
                    e.target.validity.valid &&
                    e.target.value &&
                    Number(e.target.value) !== a[axis]
                  )
                    move(k, { ...a, [axis]: Number(e.target.value) });
                }}
              />
            </label>
          ))}
        </div>
        <small>
          {k + 1} → {((k + 1) % p.length) + 1} ·{" "}
          {fmt(Math.hypot(v.x - a.x, v.y - a.y))} ft
        </small>
        <div className="chips">
          <button
            type="button"
            disabled={p.length >= 64}
            onClick={() => {
              const next = p.slice();
              next.splice(k + 1, 0, {
                x: fmt((a.x + v.x) / 2),
                y: fmt((a.y + v.y) / 2),
              });
              change(next);
              pick(k + 1);
            }}
          >
            {l("Add corner", "कोना जोड़ें")}
          </button>
          <button
            type="button"
            disabled={p.length <= 3}
            onClick={() => {
              change(p.filter((_, i) => i !== k));
              pick(0);
            }}
          >
            {l("Remove corner", "कोना हटाएँ")}
          </button>
        </div>
        <label className="field">
          {l(
            "Import boundary · DXF SITE LINE / LWPOLYLINE in feet",
            "सीमा लाएँ · DXF में SITE की सीधी लाइनें या बंद पॉलीलाइन, फुट में",
          )}
          <input
            type="file"
            accept=".dxf"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = "";
              try {
                if (f.size > 2000000) throw Error();
                const data = importSite(await f.text());
                remember();
                set({ ...b, ...data });
                fail("");
                pick(0);
              } catch {
                fail(
                  l(
                    "Use a closed SITE outline up to 2 MB",
                    "2 MB तक की बंद SITE सीमा चुनें।",
                  ),
                );
              }
            }}
          />
        </label>
        {error && <small role="alert">{error}</small>}
      </div>
    </details>
  );
}

export function Align({
  room,
  rooms,
  wall,
  hi,
}: {
  room: Room;
  rooms: Room[];
  wall: (side: Side, delta: number, final: boolean) => void;
  hi: boolean;
}) {
  const [side, pick] = useState<Side>("left"),
    [value, set] = useState("");
  const across = side === "left" || side === "right";
  const edge =
    side === "left"
      ? room.x
      : side === "right"
        ? endX(room)
        : side === "top"
          ? room.y
          : endY(room);
  const marks = rooms
    .flatMap((r) =>
      (across ? [r.x, endX(r)] : [r.y, endY(r)]).map((n) => ({
        n,
        label: roomName(r, hi),
      })),
    )
    .filter(({ n }) => n !== edge);
  return (
    <div className="buildStack">
      <label className="field">
        {hi ? "दीवार की जगह" : "Wall position"}
        <select
          value={side}
          onChange={(e) => {
            pick(e.target.value as Side);
            set("");
          }}
        >
          {(["left", "right", "top", "bottom"] as const).map((s, i) => (
            <option key={s} value={s}>
              {hi ? ["बाएँ", "दाएँ", "ऊपर", "नीचे"][i] : s}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        {hi ? "दूसरी दीवार के बराबर लाएँ" : "Align with wall"}
        <select
          value={marks.some((m) => String(m.n) === value) ? value : ""}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">—</option>
          {marks.map((m, i) => (
            <option key={i} value={m.n}>
              {m.label} · {m.n} ft
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        {across ? (hi ? "बाएँ से" : "From left") : hi ? "पीछे से" : "From rear"} ·{" "}
        {edge} ft
        <input
          type="number"
          min="0"
          step=".01"
          placeholder={String(edge)}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="btn"
        disabled={!value || Number(value) === edge}
        onClick={() => {
          wall(side, fmt(Number(value) - edge), true);
          set("");
        }}
      >
        {hi ? "इस जगह लाएँ" : "Set position"}
      </button>
    </div>
  );
}
