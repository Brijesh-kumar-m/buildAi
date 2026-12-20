import { hindiLevel } from "../domain/plan";
import { outline } from "../domain/parcel";
import { useId, useRef, type PointerEvent } from "react";
import { Furniture } from "./Furniture";
import {
  box,
  endX,
  endY,
  fmt,
  openings,
  roomName,
  directions,
  horizontal,
  sides,
  type Building,
  type Room,
  type Side,
  type Opening,
} from "../domain/plan";
import { wallParts } from "../domain/walls";
import { chains, measure } from "../domain/drafting";
const ink = "#172d3d",
  soft = "#536c79";
function Dimensions({
  model,
  floor,
  u,
}: {
  model: Building;
  floor: number;
  u: number;
}) {
  const W = model.brief.width,
    H = model.brief.depth;
  function chain(
    ticks: number[],
    vertical: boolean,
    edge: number,
    distance: number,
    key: string,
  ) {
    const line = edge + distance * u;
    return (
      <g
        key={key}
        data-dimension={key}
        transform={
          vertical
            ? "translate(" + line + " 0) rotate(-90) scale(-1 1)"
            : "translate(0 " + line + ")"
        }
      >
        <path
          d={"M0 0H" + ticks[ticks.length - 1]}
          fill="none"
          stroke="#506f83"
          strokeWidth={0.074 * u}
        />
        {ticks.map((x, i) => {
          const dx = i ? fmt(x - ticks[i - 1]) : 0;
          const text = measure(dx),
            mid = x - dx / 2;
          const size = Math.min(
            (Math.abs(distance) > 3 ? 1.14 : 0.94) * u,
            dx / (0.56 * text.length + 0.8),
          );
          const axis = vertical
            ? "translate(" + mid + " 0) scale(-1 1)"
            : "translate(" + mid + " 0)";
          return (
            <g key={x}>
              <path
                d={
                  "M" +
                  x +
                  " " +
                  (-distance * u + Math.sign(distance) * 0.48 * u) +
                  "V" +
                  Math.sign(distance) * 0.47 * u
                }
                stroke="#6f8490"
                strokeWidth={0.054 * u}
              />
              <path
                d={
                  "M" +
                  (x - 0.31 * u) +
                  " " +
                  0.31 * u +
                  "l" +
                  0.62 * u +
                  " " +
                  -0.62 * u
                }
                stroke={ink}
                strokeWidth={0.125 * u}
              />
              {i > 0 && size > 0.5 * u && (
                <text
                  transform={axis}
                  y={(distance > 0 ? 1.15 : -0.38) * u}
                  fill={ink}
                  fontSize={size}
                  textAnchor="middle"
                  fontWeight={Math.abs(distance) > 3 ? 720 : 550}
                >
                  {text}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  }
  return (
    <>
      {chain(chains(model, floor, "top"), false, 0, -1.7, "back")}
      {chain([0, W], false, 0, -4.15, "width")}
      {chain(chains(model, floor, "left"), true, 0, -1.7, "left")}
      {chain([0, H], true, 0, -4.15, "depth")}
      {chain(chains(model, floor, "right"), true, W, 1.7, "right")}
      {chain(chains(model, floor, "bottom"), false, H, 2.6, "front")}
    </>
  );
}
function Cut({
  r,
  o,
  window = false,
}: {
  r: Room;
  o: Opening;
  window?: boolean;
}) {
  if (o.open) return null;
  const { side, start, size } = o;
  const x = side === "left" ? r.x : side === "right" ? endX(r) : r.x + start;
  const y = side === "top" ? r.y : side === "bottom" ? endY(r) : r.y + start;
  const dir = side === "top" || side === "left" ? 1 : -1;
  const tr =
    "translate(" +
    x +
    " " +
    y +
    ") " +
    (horizontal(side)
      ? "scale(1 " + dir + ")"
      : "matrix(0 1 " + dir + " 0 0 0)");
  const depth = Math.min(size, (horizontal(side) ? r.h : r.w) - 0.25);
  return (
    <g transform={tr} stroke={ink} strokeWidth=".11">
      <rect y="-.31" width={size} height=".62" fill="#fff" stroke="none" />
      {window ? (
        <>
          <rect
            width={size}
            y="-.23"
            height=".46"
            fill="#ebfaff"
            stroke="#086689"
          />
          <path
            d={"M0 0H" + size + " M.2 -.15v.3 M" + (size - 0.2) + " -.15v.3"}
            stroke="#086689"
          />
        </>
      ) : o.gate || r.type === "Passage" ? (
        <path d={"M0 0H" + size} stroke="#9a9788" strokeDasharray=".24 .2" />
      ) : (
        <>
          <path
            d={
              "M0 0V" +
              depth +
              " A" +
              size +
              " " +
              depth +
              " 0 0 0 " +
              size +
              " 0"
            }
            stroke="#844c28"
            strokeWidth=".094"
            fill="none"
          />
          <path d={"M0 0V" + depth} strokeWidth=".18" stroke="#9a5121" />
        </>
      )}
    </g>
  );
}
function Label({
  r,
  hi,
  unit,
  active,
}: {
  r: Room;
  hi: boolean;
  unit: number;
  active: boolean;
}) {
  const name = roomName(r, hi);
  const turn = r.w < 5 && r.h > r.w * 1.65;
  const w = turn ? r.h : r.w,
    h = turn ? r.w : r.h;
  const text = name.length > 21 ? name.slice(0, 20) + "…" : name;
  const size = Math.min(
    unit * 1.31,
    (w - 0.48) / Math.max(5, text.length * 0.58),
    h * 0.31,
  );
  const dimensions = measure(r.w) + " × " + measure(r.h);
  const detail = Math.min(
    unit * 1.08,
    (w - 0.38) / (dimensions.length * 0.54),
    h * 0.27,
  );
  const labelW = Math.min(
    w - 0.35,
    Math.max(
      text.length * 0.6 * size + 1.2,
      dimensions.length * 0.54 * detail + 0.6,
    ),
  );
  const labelH = Math.min(h - 0.28, size + detail + 0.95);
  return (
    <g
      transform={
        "translate(" +
        (r.x + r.w / 2) +
        " " +
        (r.y +
          r.h / 2 +
          (!turn && r.type === "Bedroom" && h > 10
            ? Math.min(2.6, h * 0.17)
            : 0)) +
        ")" +
        (turn ? " rotate(-90)" : "")
      }
      textAnchor="middle"
    >
      <rect
        x={-labelW / 2}
        y={-labelH / 2}
        width={labelW}
        height={labelH}
        rx=".44"
        fill={active ? "#fff6ec" : "#fff"}
        opacity=".89"
      />
      <text
        fontSize={size}
        y={-detail * 0.23}
        fontWeight="690"
        fill={active ? "#b74d0c" : ink}
      >
        {text}
      </text>
      <text fontSize={detail} y={size * 0.87} fill="#3c555e" fontWeight="520">
        {dimensions}
      </text>
    </g>
  );
}
export type DrawProps = {
  model: Building;
  floor: number;
  hi: boolean;
  selected?: string;
  trace?: (x: number, y: number) => void;
  origin?: { x: number; y: number };
  hideLines?: boolean;
  miniature?: boolean;
  grid?: number;
  showNames?: boolean;
  showDims?: boolean;
  furniture?: boolean;
  onSelect?: (id: string) => void;
  onWall?: (side: Side, delta: number, commit: boolean) => void;
};
export default function PlanDrawing({
  model: m,
  floor,
  hi,
  selected,
  trace,
  origin,
  hideLines,
  miniature = false,
  grid = 0.25,
  showDims = true,
  showNames = true,
  furniture = true,
  onSelect,
  onWall,
}: DrawProps) {
  const id = useId().replaceAll(":", "");
  const b = m.brief,
    rooms = m.floors[floor],
    bound = box(b);
  const W = b.width,
    H = b.depth,
    u = Math.max(0.74, Math.max(W, H) / 50);
  const { result, entry } = openings(b, rooms, floor);
  const door = entry && result.get(entry.id)?.door;
  const entryX =
    entry && door ? entry.x + door.start + door.size / 2 : undefined;
  const wallLines = wallParts(m, floor);
  const chosen = rooms.find((r) => r.id === selected);
  const top = (miniature ? 0.8 : 6.4) * u,
    left = (miniature ? 0.8 : 6.4) * u,
    right = (miniature ? 0.8 : 6.4) * u,
    bottom = (miniature ? 2.5 : 9.1) * u;
  const compassAngle =
    b.road === "Unspecified"
      ? null
      : (180 - (directions.indexOf(b.road) - 1) * 45 + 360) % 360;
  const drag = useRef<{
    side: Side;
    x: number;
    y: number;
    unit: number;
    pointer: number;
  } | null>(null);
  const start = (e: PointerEvent<SVGCircleElement>, side: Side) => {
    const matrix = e.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!matrix || drag.current || !e.isPrimary || e.button !== 0) return;
    drag.current = {
      pointer: e.pointerId,
      side,
      x: e.clientX,
      y: e.clientY,
      unit: matrix.a,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };
  const move = (e: PointerEvent<SVGCircleElement>, commit: boolean) => {
    if (drag.current?.pointer !== e.pointerId) return;
    const { side, x, y, unit } = drag.current;
    const delta = (horizontal(side) ? e.clientY - y : e.clientX - x) / unit;
    if (commit) drag.current = null;
    onWall?.(side, fmt(Math.round(delta / grid) * grid), commit);
  };
  const label = hi ? "सड़क" : "ROAD";
  const road =
    b.road === "Unspecified"
      ? ""
      : hi
        ? [
            "",
            "उत्तर",
            "उत्तर पूर्व",
            "पूर्व",
            "दक्षिण पूर्व",
            "दक्षिण",
            "दक्षिण पश्चिम",
            "पश्चिम",
            "उत्तर पश्चिम",
          ][directions.indexOf(b.road)]
        : b.road;
  return (
    <svg
      className="floorSvg"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={[-left, -top, W + left + right, H + top + bottom].join(" ")}
      fontFamily="'Inter Variable','Noto Sans Devanagari Variable',Arial,sans-serif"
      role="group"
      data-level={floor}
      aria-label={
        (hi ? "मंज़िल का नक्शा " : "Floor layout ") +
        (floor + 1) +
        "/" +
        m.floors.length
      }
    >
      <defs>
        <style>
          {
            ".draftFurn *:not([stroke=none]){stroke:#68808e;stroke-width:.09}.draftFurn [fill]:not([fill=none]){fill:#f9fbfc}.draftFurn [stroke=none]{fill:none}"
          }
        </style>
        <pattern
          id={id + "wall"}
          width=".34"
          height=".34"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width=".34" height=".34" fill="#d4dfe4" />
          <path d="M0 0V.34" stroke="#1c3547" strokeWidth=".16" />
        </pattern>
        <pattern
          id={id + "hatch"}
          width=".8"
          height=".8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width=".8" height=".8" fill="#f3f4ea" />
          <path d="M0 0V.8" stroke="#cfdbc1" strokeWidth=".14" />
        </pattern>
        <pattern
          id={id + "tile"}
          width="1.55"
          height="1.55"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 1.55V0H1.55"
            fill="none"
            stroke="#91afb1"
            strokeWidth=".06"
            opacity=".54"
          />
        </pattern>
      </defs>
      <g pointerEvents="none">
        <rect
          x={-left}
          y={-top}
          width={W + left + right}
          height={H + top + bottom}
          fill="white"
        />
        <polygon
          points={outline(b)
            .map((p) => p.x + "," + p.y)
            .join(" ")}
          fill={"url(#" + id + "hatch)"}
          stroke="#7c9399"
          strokeDasharray=".5 .34"
          strokeWidth=".12"
        />
        <rect
          x={bound.x}
          y={bound.y}
          width={bound.w}
          height={bound.h}
          fill="#fff"
          stroke={ink}
          strokeWidth=".18"
          strokeDasharray=".34 .27"
        />
        {rooms.map((r) => (
          <g key={r.id} transform={"translate(" + r.x + " " + r.y + ")"}>
            <rect
              width={r.w}
              height={r.h}
              fill={
                r.type === "Garden"
                  ? "#f1f6ed"
                  : r.type === "Bath"
                    ? "#eff7fb"
                    : "#fff"
              }
            />
            {["Kitchen", "Bath", "Terrace", "Balcony", "Parking"].includes(
              r.type,
            ) && (
              <rect width={r.w} height={r.h} fill={"url(#" + id + "tile)"} />
            )}
            {(furniture || r.type === "Stairs") && (
              <g className="draftFurn">
                <Furniture r={r} steps={b.site?.steps} />
              </g>
            )}
          </g>
        ))}
        {[0, 1].map((pass) => (
          <g key={pass} data-layer={pass ? "wall-hatch" : "walls"}>
            {wallLines.map(({ x, z, alongX, length, kind, outside }, i) => {
              if (
                (kind !== "solid" && kind !== "rail") ||
                (pass && (kind === "rail" || miniature))
              )
                return null;
              const dx = alongX ? length / 2 : 0,
                dy = alongX ? 0 : length / 2;
              return (
                <line
                  key={i}
                  x1={x - dx}
                  y1={z - dy}
                  x2={x + dx}
                  y2={z + dy}
                  strokeLinecap="square"
                  stroke={
                    kind === "rail" ? soft : pass ? "url(#" + id + "wall)" : ink
                  }
                  strokeWidth={
                    kind === "rail"
                      ? 0.12
                      : (outside ? 0.48 : 0.32) -
                        (pass ? 0.19 : 0) +
                        (miniature ? 0.06 : 0)
                  }
                />
              );
            })}
          </g>
        ))}
        {rooms.map((r) => {
          const a = result.get(r.id)!;
          return (
            <g key={r.id}>
              {a.door && <Cut r={r} o={a.door} />}
              {a.window && <Cut r={r} o={a.window} window />}
            </g>
          );
        })}
        {!miniature &&
          showNames &&
          rooms.map((r) => (
            <Label
              key={r.id}
              r={r}
              hi={hi}
              unit={u}
              active={selected === r.id}
            />
          ))}
        {!miniature && showDims && <Dimensions model={m} floor={floor} u={u} />}
        {entryX !== undefined && floor === 0 && (
          <g
            data-layer="entry"
            transform={
              "translate(" +
              entryX +
              " " +
              (endY(entry!) + 0.38) +
              ") scale(" +
              u +
              ")"
            }
            fill="#b34812"
          >
            <path d="M0 0l-.48 .8h.32v.7h.32V.8h.32Z" />
            {!miniature && (
              <text
                x={entryX < W / 2 ? 0.75 : -0.75}
                y="1.24"
                textAnchor={entryX < W / 2 ? "start" : "end"}
                fontSize=".91"
                fontWeight="740"
                stroke="white"
                strokeWidth=".16"
                paintOrder="stroke"
              >
                {hi ? "मेन एंट्री" : "ENTRY"}
              </text>
            )}
          </g>
        )}
        {!miniature && compassAngle !== null && (
          <g
            transform={
              "translate(" +
              (W + 3.4 * u) +
              " " +
              -2.8 * u +
              ") scale(" +
              0.7 * u +
              ")"
            }
          >
            <text
              y="-3.05"
              fontSize="1.3"
              fontWeight="700"
              fill={ink}
              textAnchor="middle"
            >
              N
            </text>
            <circle r="2.43" fill="#ffffff" stroke="#c4cfd3" strokeWidth=".1" />
            <g transform={"rotate(" + compassAngle + ")"}>
              <path d="M0 -1.94 L1.02 1.5 0 .89 -1.02 1.5 Z" fill={ink} />
              <path d="M0 -1.94L0 .89 -1.02 1.5Z" fill="#f16b26" />
            </g>
          </g>
        )}
        {!miniature && (
          <g transform={"translate(0 " + (H + 4.7 * u) + ")"}>
            <rect
              x={-2 * u}
              width={W + 4 * u}
              height={3.6 * u}
              fill="#dfe4e6"
              rx={0.38 * u}
            />
            <path
              d={"M" + -1.7 * u + " " + 1.8 * u + "H" + (W + 1.7 * u)}
              stroke="white"
              strokeDasharray={u * 1.55 + " " + u}
              strokeWidth={0.19 * u}
            />
            <rect
              x={W / 2 - 6.3 * u}
              width={12.6 * u}
              y={0.45 * u}
              height={2.7 * u}
              fill="#dfe4e6"
            />
            <text
              x={W / 2}
              y={2.25 * u}
              fill="#45535c"
              fontSize={1.14 * u}
              fontWeight="640"
              textAnchor="middle"
            >
              {road ? road + " · " : ""}
              {label}
            </text>
          </g>
        )}
      </g>
      {onSelect &&
        rooms.map((r) => (
          <rect
            key={r.id}
            className="spaceHit"
            role="button"
            tabIndex={0}
            aria-label={roomName(r, hi) + " " + r.w + " × " + r.h}
            aria-pressed={selected === r.id}
            onClick={() => onSelect(r.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(r.id);
              }
            }}
            x={r.x + 0.16}
            y={r.y + 0.16}
            width={r.w - 0.32}
            height={r.h - 0.32}
            fill={selected === r.id ? "#fa872615" : "transparent"}
            stroke={selected === r.id ? "#ee671f" : "transparent"}
            strokeWidth=".26"
          />
        ))}
      {chosen &&
        onWall &&
        sides.map((s) => {
          const x =
            s === "left"
              ? chosen.x
              : s === "right"
                ? endX(chosen)
                : chosen.x + chosen.w / 2;
          const y =
            s === "top"
              ? chosen.y
              : s === "bottom"
                ? endY(chosen)
                : chosen.y + chosen.h / 2;
          return (
            <g key={s}>
              <circle
                cx={x}
                cy={y}
                r={0.53 * u}
                fill="white"
                stroke="#ed611a"
                strokeWidth={0.21 * u}
              />
              <circle
                data-side={s}
                cx={x}
                cy={y}
                r={1.58 * u}
                fill="transparent"
                style={{
                  touchAction: "none",
                  cursor: horizontal(s) ? "ns-resize" : "ew-resize",
                }}
                onPointerDown={(e) => start(e, s)}
                onPointerMove={(e) => move(e, false)}
                onPointerUp={(e) => move(e, true)}
                onLostPointerCapture={(e) => {
                  if (drag.current?.pointer !== e.pointerId) return;
                  drag.current = null;
                  onWall(s, 0, true);
                }}
              />
            </g>
          );
        })}
      {!hideLines && (
        <g pointerEvents="none">
          {m.lines
            ?.filter((l) => l.floor === floor)
            .map(({ a, b, layer }, i) => {
              const color = {
                GUIDE: "#7147a0",
                POWER: "#b6371e",
                WATER: "#0064af",
                MEASURE: "#006b50",
              }[layer];
              return (
                <g key={i} data-layer={layer}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={color}
                    strokeWidth={0.19 * u}
                    strokeDasharray={layer === "GUIDE" ? ".45 .2" : undefined}
                  />
                  {[a, b].map((q, k) => (
                    <circle
                      key={k}
                      cx={q.x}
                      cy={q.y}
                      r={0.23 * u}
                      fill={color}
                    />
                  ))}
                  {layer === "MEASURE" && (
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 0.26 * u}
                      fontSize={0.84 * u}
                      textAnchor="middle"
                      stroke="white"
                      strokeWidth={0.25 * u}
                      paintOrder="stroke"
                      fill={color}
                    >
                      {fmt(Math.hypot(b.x - a.x, b.y - a.y))} ft
                    </text>
                  )}
                </g>
              );
            })}
        </g>
      )}
      {trace && (
        <rect
          data-tool="trace"
          x={0}
          y={0}
          width={W}
          height={H}
          fill="#097c6110"
          style={{ cursor: "crosshair" }}
          onClick={(e) => {
            const t = e.currentTarget.getScreenCTM();
            if (!t) return;
            const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              t.inverse(),
            );
            trace(q.x, q.y);
          }}
        />
      )}
      {trace && origin && (
        <circle
          pointerEvents="none"
          cx={origin.x}
          cy={origin.y}
          r={u * 0.48}
          fill="#dd6c00"
        />
      )}
    </svg>
  );
}

export function FloorPicker({
  count,
  active,
  pick,
  hi,
}: {
  count: number;
  active: number;
  pick: (floor: number) => void;
  hi: boolean;
}) {
  return (
    <div
      className="floorTabs"
      role="group"
      aria-label={hi ? "मंज़िल चुनें" : "Choose floor"}
    >
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={i === active}
          className={i === active ? "current" : ""}
          onClick={() => pick(i)}
        >
          {hi
            ? hindiLevel(i,true)
            : i
              ? "Floor " + i
              : "Ground"}
        </button>
      ))}
    </div>
  );
}
