import { stairFrame } from "../domain/stair";
import type { Room, Space } from "../domain/plan";
export const tones: Record<Space, string> = {
  Living: "#fff3df",
  Lounge: "#fff3df",
  Bedroom: "#e1ebf8",
  Study: "#e1ebf8",
  Kitchen: "#def2e9",
  Dining: "#f5ecdb",
  Bath: "#d8eef3",
  Pooja: "#fce5d6",
  Parking: "#efeee9",
  Garden: "#e1ecd5",
  Passage: "#fcfaf2",
  Stairs: "#ede8de",
  Store: "#eee7f4",
  Terrace: "#eef2e2",
  Utility: "#edeef4",
  Balcony: "#ecf0e5",
};
const linen = "#fffdf8",
  wood = "#e4ceb0";
function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g
      transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
      stroke="#68916d"
      strokeWidth=".06"
    >
      <circle r=".63" fill="#fffceb" />
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse
          key={i}
          rx=".23"
          ry=".57"
          cy="-.41"
          transform={"rotate(" + i * 51 + ")"}
          fill={i % 2 ? "#a9c489" : "#83ae7a"}
        />
      ))}
      <circle r=".2" fill="#628b60" />
    </g>
  );
}
function Car() {
  return (
    <g stroke="#757f87" strokeWidth=".09" fill="#fefefe">
      <rect
        x=".1"
        y=".2"
        width="5.8"
        height="12.4"
        rx="1.4"
        fill="#bdbdbb"
        stroke="none"
        transform="translate(.18 .13)"
      />
      <rect x=".1" y=".2" width="5.8" height="12.4" rx="1.4" />
      <path
        d="M.5 3.25Q3 2.5 5.5 3.25L5.15 5.08Q3 4.6 .85 5.08Z M.8 9.36H5.2L5.55 10.85Q3 11.5 .45 10.85Z"
        fill="#b4c5ce"
      />
      <path
        d="M.45 4L.84 5.4V9L.45 10.2Z M5.55 4L5.16 5.4V9L5.55 10.2Z"
        fill="#9badb9"
      />
      <path
        d="M.35 1.38L1.45 .97M4.55 .97L5.65 1.38M.45 11.8L1.4 12.12M4.6 12.12L5.55 11.8"
        strokeWidth=".22"
      />
      <rect x="-.36" y="4.52" width=".52" height=".25" rx=".1" />
      <rect x="5.84" y="4.52" width=".52" height=".25" rx=".1" />
    </g>
  );
}
export function Furniture({ r,steps=18 }: { r: Room;steps?:number }) {
  const { w, h, type: t } = r;
  const scale = (x: number, y: number) =>
    Math.min(1, (w - 0.7) / x, (h - 0.7) / y);
  const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
  const furniture = () => {
    if (t === "Bedroom")
      return (
        <g
          transform={
            "translate(" + w / 2 + " .48) scale(" + scale(8.6, 7) + ")"
          }
        >
          <rect
            x="-3.95"
            y="1"
            width="7.9"
            height="6.25"
            fill="#c9d6e6"
            stroke="none"
            rx=".17"
          />
          <rect x="-2.85" width="5.7" height="6.65" rx=".19" fill={linen} />
          <rect x="-2.6" y=".22" width="2.45" height="1.35" rx=".27" />
          <rect x=".15" y=".22" width="2.45" height="1.35" rx=".27" />
          <rect
            x="-2.85"
            y="1.98"
            width="5.7"
            height="4.67"
            fill="#e2e6ef"
            rx=".14"
          />
          <path d="M-2.85 2.58h5.7M-2.65 6.4h5.3" />
          {[-3.66, 3.66].map((x) => (
            <g key={x}>
              <rect x={x - 0.64} width="1.28" height="1.44" fill={wood} />
              <circle cx={x} cy=".72" r=".41" />
            </g>
          ))}
        </g>
      );
    if (t === "Parking")
      return (
        <g
          transform={
            "translate(" +
            w / 2 +
            " " +
            h / 2 +
            ") scale(" +
            scale(7, 13.6) +
            ") translate(-3 -6.4)"
          }
        >
          <Car />
        </g>
      );
    if (t === "Living" || t === "Lounge")
      return (
        <g>
          <g
            transform={
              "translate(" +
              Math.min(w * 0.29, 4.9) +
              " " +
              h / 2 +
              ") scale(" +
              scale(10, 10) +
              ") translate(-3 -4)"
            }
          >
            <rect
              width="9"
              height="8.1"
              rx=".28"
              fill="#eedfc7"
              stroke="none"
            />
            <rect
              x=".42"
              y=".42"
              width="8.16"
              height="7.25"
              rx=".18"
              fill="none"
              stroke="#dac5a7"
            />
            <rect width="2.45" height="8.1" rx=".26" />
            {rows(3).map((i) => (
              <rect
                key={i}
                x=".62"
                y={0.44 + i * 2.4}
                width="1.85"
                height="2.32"
                rx=".2"
              />
            ))}
            <rect x="2.44" width="2.9" height="2.28" rx=".22" />
            <rect
              x="4.22"
              y="3.12"
              width="2.47"
              height="3.55"
              rx=".55"
              fill={wood}
            />
            <rect
              x="4.33"
              y="3.22"
              width="2.25"
              height="3.35"
              rx=".5"
              fill="none"
            />
          </g>
          {w > 10 && (
            <>
              <rect
                x={w - 1.65}
                y={h / 2 - 3}
                width="1.28"
                height="6"
                fill={wood}
              />
              <rect
                x={w - 1.1}
                y={h / 2 - 2.35}
                width=".23"
                height="4.7"
                fill="#6c7170"
              />
            </>
          )}
          <Plant x={w - 1.36} y={1.43} s={0.94} />
        </g>
      );
    if (t === "Dining" && w < 12)
      return (
        <g transform={"translate(" + w / 2 + " " + h / 2 + ")"}>
          <rect
            x="-1.38"
            y="-2.4"
            width="2.76"
            height="4.8"
            rx=".36"
            fill={wood}
          />
          {[-1, 1].map((i) => (
            <g key={i}>
              <rect
                x="-1.92"
                y={i * 3.14 - 0.62}
                width="1.55"
                height="1.24"
                rx=".24"
              />
              <rect
                x=".37"
                y={i * 3.14 - 0.62}
                width="1.55"
                height="1.24"
                rx=".24"
              />
            </g>
          ))}
        </g>
      );
    if (t === "Dining")
      return (
        <g
          transform={
            "translate(" +
            w / 2 +
            " " +
            h / 2 +
            ") scale(" +
            scale(8.5, 10) +
            ")"
          }
        >
          {[-1, 1].map((k) => (
            <g key={k}>
              <rect
                x="-.85"
                y={k * 3.55 - 0.82}
                width="1.7"
                height="1.64"
                rx=".38"
              />
              {[-1.42, 1.42].map((y) => (
                <rect
                  key={y}
                  x={k * 2.34 - 0.82}
                  y={y - 0.87}
                  width="1.64"
                  height="1.74"
                  rx=".38"
                />
              ))}
            </g>
          ))}
          <rect x="-1.82" y="-3" width="3.64" height="6" rx=".34" fill={wood} />
          <Plant x={0} y={-1.9} s={0.62} />
        </g>
      );
    if (t === "Kitchen")
      return (
        <g
          transform={
            r.x <= 0.5 || r.x < w * 0.5
              ? ""
              : "translate(" + w + " 0) scale(-1 1)"
          }
        >
          <path
            d={"M.3 .3H" + (w - 0.3) + "V2.3H2.3V" + (h - 0.4) + "H.3Z"}
            fill="#fafaf4"
          />
          <path d={"M.3 2.3H2.3M.3 " + (h - 3) + "h2 M2.3 .3v2"} />
          <rect
            x={w / 2 - 0.7}
            y=".58"
            width="2.32"
            height="1.38"
            rx=".18"
            fill="#d3e2e0"
          />
          <path d={"M" + (w / 2 + 0.36) + " .45v.78"} strokeWidth=".16" />
          {h > 6 && (
            <g transform="translate(.48 2.74)">
              <rect width="1.67" height="2.59" rx=".12" fill="#cfd6d3" />
              {[0.4, 1.2].map((x) =>
                [0.66, 1.8].map((y) => (
                  <circle
                    key={x + "-" + y}
                    cx={x}
                    cy={y}
                    r=".32"
                    fill="#f7fbf9"
                  />
                )),
              )}
            </g>
          )}
        </g>
      );
    if (t === "Bath")
      return (
        <g transform={"translate(.32 .32) scale(" + scale(7.5, 4.2) + ")"}>
          <rect width="3.24" height="3.4" fill="#e7f2f6" />
          <path d="M0 0l3.24 3.4M3.24 0L0 3.4" />
          <circle cx="1.6" cy="1.67" r=".23" />
          <rect x="3.75" width="1.55" height=".6" rx=".1" />
          <rect x="3.87" y=".6" width="1.31" height="1.67" rx=".6" />
          <rect x="5.84" width="1.65" height="1.4" rx=".2" />
          <ellipse cx="6.66" cy=".68" rx=".59" ry=".42" />
        </g>
      );
    if (t === "Stairs") {
      const frame = stairFrame(r,10,steps);
      const end = r.landing ? frame.d + 0.34 : h - 0.42;
      const start = r.landing ? 2.79 : 2.4;
      const d = r.landing ? frame.run : (h - 2.8) / 10;
      return (
        <g>
          <rect
            x=".42"
            y=".42"
            width={w - 0.84}
            height={h - 0.84}
            fill="#f7f4ef"
          />
          {rows(r.landing ? steps/2+1 : 11).map((i) => (
            <path key={i} d={"M.44 " + (start + i * d) + "H" + (w - 0.44)} />
          ))}
          <path d={"M" + w / 2 + " " + start + "V" + end} strokeWidth=".27" />
          <path
            d={
              "M" +
              w * 0.25 +
              " " +
              (end - 0.36) +
              "V1.45H" +
              w * 0.75 +
              "V" +
              (end - 0.73) +
              "m-.48 -.65l.48 .65l.48 -.65"
            }
            fill="none"
            stroke="#826b4c"
            strokeWidth=".12"
          />
        </g>
      );
    }
    if (t === "Garden" || t === "Balcony" || t === "Terrace")
      return (
        <g>
          <Plant x={1.6} y={1.6} s={1.22} />
          <Plant x={w - 1.44} y={h - 1.44} s={1.04} />
          {t === "Garden" && (
            <Plant x={w / 2} y={h * 0.66} s={Math.min(w * 0.4, 2.8)} />
          )}
        </g>
      );
    if (t === "Study")
      return (
        <g transform={"translate(" + (w - 0.38) + " " + h * 0.42 + ")"}>
          <rect x="-2" y="-2.4" width="2" height="4.8" rx=".12" fill={wood} />
          <rect x="-.65" y="-1" width=".22" height="2" fill="#536164" />
          <rect x="-1.55" y="-.74" width=".48" height="1.48" />
          <rect
            x="-3.66"
            y="-.85"
            width="1.66"
            height="1.7"
            rx=".33"
            fill="#a1bbb9"
          />
          <rect
            x="-3.83"
            y="-.8"
            width=".34"
            height="1.6"
            rx=".12"
            fill="#739897"
          />
          {h > 11 && <Plant x={-1.06} y={4} />}
        </g>
      );
    if (t === "Pooja" || t === "Store" || t === "Utility")
      return (
        <g>
          <rect x=".43" y=".36" width={w - 0.86} height="1.43" fill={wood} />
          {rows(Math.floor(w / 2) - 1).map((i) => (
            <path key={i} d={"M" + (2 + i * 2) + " .36v1.43"} />
          ))}
        </g>
      );
    return null;
  };
  return (
    <g
      stroke="#879494"
      strokeWidth=".076"
      strokeLinejoin="round"
      fill="#fefdfb"
    >
      {furniture()}
    </g>
  );
}
