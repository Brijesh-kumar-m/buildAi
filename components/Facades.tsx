import { type Building, type Room, exterior, endX, endY } from "../domain/plan";
import { wallParts, riseAt, baseAt, roofEdge } from "../domain/walls";
import { themes } from "../domain/scope";
import { Furniture } from "./Furniture";

export function Facade({
  model: m,
  style,
  side = 0,
}: {
  model: Building;
  style: number;
  side?: number;
}) {
  const { width, depth } = m.brief,
    W = side ? depth : width,
    H = baseAt(m,m.floors.length),
    t = themes[style];
  const border = Math.max(W * 0.14, 4);
  const sky = style === 1 ? "#d9e5ed" : style === 2 ? "#f8e2ce" : "#dce9e6";
  return (
    <svg
      className="facade"
      viewBox={[-border, -4-roofEdge(m), W + 2 * border, H + 7+roofEdge(m)].join(" ")}
      role="img"
      aria-label="Building elevation"
    >
      <rect
        x={-border}
        y={-4-roofEdge(m)}
        width={W + 2 * border}
        height={H + 7+roofEdge(m)}
        fill={sky}
      />
      <circle cx={W + border * 0.35} cy={1} r={2.5} fill="#fff9db" />
      <path
        d={
          "M" +
          -border +
          " " +
          H +
          "h" +
          (W + border * 2) +
          "v3h-" +
          (W + border * 2) +
          "z"
        }
        fill="#a6ac9d"
      />
      {[-border * 0.59, W + border * 0.6].map((x, i) => (
        <g key={i}>
          <rect x={x - 0.15} y={H - 6} width={0.3} height={6} fill="#86614d" />
          {[0, 1, 2].map((j) => (
            <ellipse
              key={j}
              cx={x + j - 1}
              cy={H - 5 - (j % 2) * 2}
              rx={1.55}
              ry={3}
              fill={j % 2 ? "#618675" : "#819e7c"}
            />
          ))}
        </g>
      ))}
      {!!m.brief.site?.plinth && <rect x={0} width={W} y={H-m.brief.site.plinth} height={m.brief.site.plinth} fill={t.dark}/>}
      {m.floors.map((rooms, f) => {
        const h=riseAt(m,f);
        const edges = wallParts(m, f).filter((e) => e.alongX === !side);
        const project = (r: Room) =>
          side === 1 ? r.y : side === 2 ? depth - endY(r) : r.x;
        const face = (r: Room) =>
          side === 1 ? -r.x : side === 2 ? endX(r) : endY(r);
        const nearest = Math.max(...rooms.map(face));
        return (
          <g key={f} transform={"translate(0 " + (H - baseAt(m,f+1)) + ")"}>
            {[...rooms]
              .sort((a, b) => face(a) - face(b))
              .map((r) => {
                const pos = project(r),
                  span = side ? r.h : r.w,
                  open = exterior(r.type);
                const parts = edges
                  .filter(
                    (e) =>
                      (side === 1 ? -e.x : side === 2 ? e.x : e.z) ===
                        face(r) &&
                      e.kind !== "rail" &&
                      e.kind !== "solid",
                  )
                  .map((e) => ({
                    ...e,
                    x0:
                      (side === 1 ? e.z : side === 2 ? depth - e.z : e.x) -
                      pos -
                      e.length / 2,
                  }))
                  .filter(
                    (e) => e.x0 >= -0.001 && e.x0 + e.length <= span + 0.001,
                  );
                const wide = Math.min(
                  span * 0.32,
                  ...parts.map((e) => Math.max(0, e.x0 - 0.25)),
                );
                const start =
                  Math.max(wide, ...parts.map((e) => e.x0 + e.length)) + 0.55;
                const free = span - start - 0.5;
                return (
                  <g key={r.id} transform={"translate(" + pos + " 0)"}>
                    {!open && (
                      <>
                        <rect width={span + 0.01} height={h} fill={t.wall} />
                        {face(r) < nearest && (
                          <rect
                            width={span}
                            height={h}
                            fill="#243132"
                            opacity={0.21}
                          />
                        )}
                        {wide > 0.72 && (
                          <g>
                            <rect width={wide} height={h} fill={t.accent} />
                            {style === 0 ? (
                              Array.from(
                                { length: Math.floor(wide / 0.37) },
                                (_, j) => (
                                  <rect
                                    key={j}
                                    x={0.12 + j * 0.37}
                                    width={0.09}
                                    height={h}
                                    fill={t.dark}
                                    opacity={0.55}
                                  />
                                ),
                              )
                            ) : style === 2 ? (
                              Array.from({ length: 8 }, (_, j) => (
                                <path
                                  key={j}
                                  d={
                                    "M0 " +
                                    j * h/8 +
                                    "l" +
                                    wide / 2 +
                                    " .59 " +
                                    wide / 2 +
                                    " -.59"
                                  }
                                  stroke={t.wall}
                                  strokeWidth={0.12}
                                  fill="none"
                                />
                              ))
                            ) : (
                              <rect
                                x={wide * 0.63}
                                width={wide * 0.37}
                                height={h}
                                fill={t.dark}
                              />
                            )}
                          </g>
                        )}
                        {parts.map((e, j) => (
                          <g key={j} transform={"translate(" + e.x0 + " "+ (h-10)+")"}>
                            {e.kind === "window" ? (
                              <>
                                <rect
                                  y={2.05}
                                  width={e.length}
                                  height={5.23}
                                  fill="#84a4b0"
                                  stroke={t.dark}
                                  strokeWidth={0.19}
                                />
                                <rect
                                  x={e.length * 0.5}
                                  y={2.05}
                                  width={0.14}
                                  height={5.23}
                                  fill={t.dark}
                                />
                                <rect
                                  y={3.2}
                                  width={e.length}
                                  height={0.12}
                                  fill={t.dark}
                                />
                              </>
                            ) : (
                              <>
                                <rect
                                  y={2.65}
                                  width={e.length}
                                  height={7.35}
                                  fill={t.dark}
                                />
                                <rect
                                  x={0.2}
                                  y={2.9}
                                  width={Math.max(0.1, e.length - 0.4)}
                                  height={7.1}
                                  fill="#9a6040"
                                />
                                <rect
                                  x={e.length * 0.78}
                                  y={5.9}
                                  width={0.13}
                                  height={1.6}
                                  fill="#f2c081"
                                />
                              </>
                            )}
                            <rect
                              x={-0.4}
                              y={1.69}
                              width={e.length + 0.8}
                              height={0.31}
                              fill={t.dark}
                            />
                            {style === 2 && (
                              <path
                                d={
                                  "M-.3 1.65 Q" +
                                  e.length / 2 +
                                  " -.72 " +
                                  (e.length + 0.3) +
                                  " 1.65"
                                }
                                fill={t.accent}
                              />
                            )}
                          </g>
                        ))}
                        {free > 3.5 && (
                          <g transform={"translate(" + start + " "+ (h-10)+")"}>
                            <rect
                              y="1.45"
                              width={free}
                              height="5.7"
                              fill={style === 1 ? t.accent : t.dark}
                            />
                            {Array.from(
                              { length: style === 2 ? 9 : 6 },
                              (_, j) => (
                                <rect
                                  key={j}
                                  x={0.18}
                                  y={1.7 + j * (style === 2 ? 0.57 : 0.86)}
                                  width={free - 0.36}
                                  height={style === 2 ? 0.34 : 0.61}
                                  fill={style === 1 ? t.dark : t.accent}
                                />
                              ),
                            )}
                            <rect
                              x={-0.22}
                              y="6.2"
                              width={free + 0.44}
                              height=".95"
                              fill={t.dark}
                            />
                            {Array.from(
                              { length: Math.floor(free) },
                              (_, i) => (
                                <ellipse
                                  key={i}
                                  cx={i + 0.54}
                                  cy={6}
                                  rx=".72"
                                  ry={i % 2 ? 0.7 : 0.54}
                                  fill={i % 2 ? "#769255" : "#4f7056"}
                                />
                              ),
                            )}
                          </g>
                        )}
                        <rect
                          x={-0.18}
                          y={-0.17}
                          width={span + 0.36}
                          height={0.55}
                          fill={t.dark}
                        />
                        {f === m.floors.length - 1 && (
                          <rect
                            y={-roofEdge(m)-0.17}
                            width={span}
                            height={roofEdge(m)}
                            fill={t.wall}
                          />
                        )}
                      </>
                    )}
                    {open && f > 0 && (
                      <>
                        <rect
                          y={h-3}
                          width={span}
                          height={3}
                          fill="#98c1ca"
                          opacity={0.68}
                        />
                        <rect
                          y={h-3.07}
                          width={span}
                          height={0.16}
                          fill={t.dark}
                        />
                        {Array.from({ length: Math.ceil(span / 3) }, (_, j) => (
                          <rect
                            key={j}
                            x={j * 3}
                            y={h-3}
                            width={0.12}
                            height={3}
                            fill={t.dark}
                          />
                        ))}
                      </>
                    )}
                    {r.type === "Parking" && span > 6 && side === 0 && (
                      <g transform={"translate(" + span / 2 + " "+(h-0.5)+")"}>
                        <path
                          d="M-3 0v-1.9l.6-.6.7-1.85h3.4l.7 1.85.6.6V0Z"
                          fill="#fafafa"
                          stroke="#394a51"
                          strokeWidth=".12"
                        />
                        <path
                          d="M-2.12-2.4l.55-1.62h3.14l.55 1.62Z"
                          fill="#435968"
                        />
                        <rect
                          x="-1.22"
                          y="-1.31"
                          width="2.44"
                          height=".78"
                          rx=".2"
                          fill="#364454"
                        />
                        {[-2, 2].map((x) => (
                          <rect
                            key={x}
                            x={x - 0.52}
                            y="-1.75"
                            width="1.04"
                            height=".41"
                            rx=".16"
                            fill="#e4b966"
                          />
                        ))}
                      </g>
                    )}
                    {open &&
                      f === 0 &&
                      m.floors.length > 1 &&
                      r.type === "Parking" && (
                        <rect x={0.17} width={0.5} height={h} fill={t.dark} />
                      )}
                    <rect
                      y={h-0.38}
                      x={-0.08}
                      width={span + 0.16}
                      height={0.38}
                      fill={t.dark}
                    />
                  </g>
                );
              })}
          </g>
        );
      })}
    </svg>
  );
}
export function Interior({ r, style }: { r: Room; style: number }) {
  const t = themes[style];
  return (
    <svg
      className="roomPreview"
      viewBox={[-1, -1, r.w + 2, r.h + 2].join(" ")}
      role="img"
      aria-label="Furniture layout"
    >
      <rect width={r.w} height={r.h} fill={t.floor} />
      {Array.from({ length: Math.floor(r.w) }, (_, i) => (
        <path
          key={i}
          d={"M" + i + " 0v" + r.h}
          stroke="#fff"
          strokeWidth=".04"
          opacity=".6"
        />
      ))}
      <Furniture r={{ ...r, x: 0, y: 0 }} />
      <rect
        x={0.16}
        y={0.16}
        width={r.w - 0.32}
        height={r.h - 0.32}
        fill="none"
        stroke={t.accent}
        strokeWidth={0.32}
      />
    </svg>
  );
}
