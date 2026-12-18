import type { ReactNode } from "react";
export function Architecture() {
  const seq = (n: number, f: (i: number) => ReactNode) =>
    Array.from({ length: n }, (_, i) => <g key={i}>{f(i)}</g>);
  const origin = 456;
  function point(x: number, y: number, z: number) {
    return [origin - x + y, 215 - x * 0.151 - y * 0.243 - z].join(",");
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    b: number,
    h: number,
    front = "#fffaf0",
    side = "#f7dbc0",
    top = "#fff8e6",
  ) {
    const p = (i: number, j: number, k: number) =>
      point(x + i * w, y + j * b, z + k * h);
    return (
      <g>
        <polygon
          fill={front}
          points={[p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)].join(" ")}
        />
        <polygon
          fill={side}
          points={[p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1)].join(" ")}
        />
        <polygon
          fill={top}
          points={[p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)].join(" ")}
        />
      </g>
    );
  }
  function windowPanel(
    x: number,
    y: number,
    z: number,
    w: number,
    n: number,
    h: number,
    left = true,
  ) {
    return (
      <g>
        {block(x, y, z, left ? w : 0, left ? 0 : w, h, "#efd6bc", "#eac7a5")}
        {seq(n, (i) => (
          <g>
            {block(
              x + (left ? (i * w) / n + 1 : 0),
              y + (left ? 0 : (i * w) / n + 1),
              z + 1,
              left ? w / n - 2 : 0,
              left ? 0 : w / n - 2,
              h - 3,
              "url(#glass)",
              "url(#glass)",
            )}
          </g>
        ))}
      </g>
    );
  }
  function tree(x: number, y: number, s: number, color: string) {
    return (
      <g
        transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
        strokeWidth=".8"
        stroke="#bc8858"
      >
        <path
          d="M0 -115 C-12 -105 -4 -104 -14 -97 Q-10 -96 -16 -89 Q-25 -87 -21 -76 Q-34 -70 -25 -58 Q-30 -47 -22 -47 Q-15 -36 -11 -40 Q-2 -31 7 -37 Q21 -36 23 -49 Q33 -55 24 -68 Q29 -74 20 -82 Q21 -88 13 -92 Q15 -104 6 -108 Z"
          fill={color}
        />
        <path
          d="M0 0L-1 -99 M0 -52L16 -77 M-1 -62L-15 -84 M0 -44L-17 -61M0 -74L8 -88 M-9 -75L-9 -84 M10 -68L17 -70"
          fill="none"
        />
      </g>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 720 235"
      className="drawing"
      fill="none"
    >
      <defs>
        <linearGradient id="glass" x2="0.4" y2="1">
          <stop stopColor="#b99477" />
          <stop offset=".5" stopColor="#e1c1a2" />
          <stop offset=".51" stopColor="#f2d7b8" />
          <stop offset="1" stopColor="#f6e5cd" />
        </linearGradient>
        <pattern id="grid" width="31" height="31" patternUnits="userSpaceOnUse">
          <path
            stroke="#ea9252"
            opacity=".19"
            strokeWidth=".6"
            d="M0 31V0H31"
          />
        </pattern>
        <pattern id="slat" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M1 0V4" stroke="#9c6336" strokeWidth=".95" />
        </pattern>
        <linearGradient id="sun" x2=".15" y2="1">
          <stop stopColor="#ffab60" />
          <stop offset="1" stopColor="#ffdeb1" />
        </linearGradient>
      </defs>
      <path d="M65 0H720V235H65Z" fill="url(#grid)" />
      <circle cx="521" cy="113" r="97" fill="url(#sun)" opacity=".83" />
      <g stroke="#e9b37b" strokeWidth=".7" opacity=".74">
        {seq(32, (i) => {
          const x = 35 + i * 23,
            h = 21 + ((i * 97) % 67) + Math.cos(i * 1.2) * 19;
          return (
            <g transform={"translate(" + x + " " + (196 - h) + ")"}>
              <rect width="26" height={h} fill="#fae3c6" />
              <path d="M6 0v-6h13v6 M20 0v-16 M18 0v16" />
              {seq(Math.max(0, Math.floor(h / 7) - 1), (j) => (
                <path d={"M3 " + (j * 7 + 6) + "h4m3 0h4m3 0h4"} />
              ))}
            </g>
          );
        })}
      </g>
      <g stroke="#df9e5e" opacity=".75" strokeWidth="1">
        <path
          d="M122 215l569 -60 M92 170l394 58M335 219l381 -60 M250 233l392 -84M255 207l-77 18M94 198l294 38M538 180h182 M7 211h242M165 196H26M652 175v-59M187 154V81M430 35v193M576 17v193"
          strokeWidth=".55"
        />
        <path
          d="M178 68q6 -1 9 4q1 -6 7 -7m-36 20q5 -1 8 3q2 -6 8 -6m196 -59q7 -2 11 4q2 -6 8 -7m-32 15q5 -1 8 3q3 -5 8 -5"
          stroke="#915635"
          strokeWidth="1.6"
        />
      </g>
      <g stroke="#d68945" strokeWidth="1.1" transform="translate(195 0)">
        <path
          d="M0 187V44h13v139 M-60 45V38H187l10 7H-60 M-51 38L5 12L72 38M5 12l130 26M0 38l5 -26l8 26m-29 7v13h24V45M-13 57v6h13v-6 M-54 45v12h17V45"
          fill="#ffc179"
        />
        <path d="M-50 38L5 12L73 38Z" fill="#fff1da" />
        {seq(14, (i) => (
          <path
            transform={"translate(0 " + (i * 10 + 46) + ")"}
            d="M0 0l13 10H0L13 0Z"
          />
        ))}
        {seq(24, (i) => (
          <path
            transform={"translate(" + (i * 10 - 56) + " 38)"}
            d="M0 7l5 -7l5 7Z"
          />
        ))}
        <path d="M110 45v21l3 6l3 -6V45m-3 27q-3 5 2 4" />
      </g>
      <g
        stroke="#ad7245"
        strokeWidth=".9"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {tree(623, 178, 0.91, "#f9cd94")}
        {tree(654, 181, 0.55, "#f7cc95")}
        {tree(204, 195, 0.76, "#f7ca8e")}
        {tree(235, 190, 0.51, "#ffdda7")}
        {block(-9, -12, 0, 235, 158, 4)}
        {block(0, 0, 4, 211, 123, 61)}
        {windowPanel(4, 5, 6, 101, 6, 49, false)}
        {block(-2, 3, 4, 5, 8, 57)}
        {block(-2, 84, 4, 5, 5, 57)}
        {windowPanel(76, -1, 5, 122, 6, 51)}
        {block(18, -4, 5, 58, 5, 54, "#d49763")}
        {block(19, -4.5, 5, 56, 0, 54, "url(#slat)")}
        {windowPanel(30, -5, 5, 26, 1, 43)}
        {seq(4, (i) => block(22 + i, -20 + i * 4, i * 2, 48 - i * 2, 5, 2))}
        {block(-5, -9, 59, 228, 140, 7, "#fff5df", "#f8d7ad")}
        {block(6, 12, 66, 112, 105, 60)}
        {windowPanel(5, 18, 67, 92, 5, 55, false)}
        {windowPanel(10, 11, 67, 92, 5, 54)}
        {block(116, -1, 66, 94, 116, 61, "#ffcf96")}
        {windowPanel(126, -2, 68, 75, 4, 52)}
        {block(109, -8, 66, 13, 11, 64, "#fff3d9")}
        {block(203, -7, 66, 11, 8, 64)}
        {block(109, -8, 126, 105, 120, 8)}
        {block(-2, -6, 124, 106, 130, 7, "#fbebd4")}
        {block(-1, -5, 131, 105, 4, 6)}
        {block(-1, 0, 131, 5, 119, 6)}
        {block(0, -5, 66, 8, 12, 58)}
        {block(66, 0, 66, 34, 35, 61, "#e7a269")}
        {block(66, -1, 66, 34, 0, 61, "url(#slat)")}
        {block(54, -10, 66, 8, 38, 70)}
        {block(54, -10, 132, 59, 111, 6)}
        {block(107, -10, 66, 6, 34, 72)}
        <g opacity=".79">
          {block(-4, -9, 66, 58, 1, 18, "#fff2de", "#f6dbbd", "#fffaf0")}
        </g>
        {seq(6, (i) => block(-4, -9 + i * 17, 66, 0, 1, 18))}
        {seq(4, (i) => block(-4 + i * 15, -9, 66, 1, 0, 18))}
        {block(-5, -9, 84, 59, 2, 1)}
        {block(-5, -9, 84, 1, 104, 1)}
        {block(122, -6, 66, 81, 1, 17, "#ffedd0")}
        {seq(5, (i) => block(123 + i * 16, -6, 66, 1, 0, 17))}
        {block(122, -6, 83, 81, 1, 1)}
        {block(89, -16, 3, 113, 6, 17, "#f7dfbe")}
        {seq(29, (i) => block(91 + i * 3.7, -16, 3, 1, 0, 17, "#bf8357"))}
        {block(76, -17, 3, 12, 7, 23)}
        {block(200, -17, 3, 12, 8, 23)}
        {block(-12, 24, 3, 6, 97, 15)}
        {block(-12, 24, 18, 6, 97, 1)}
        {tree(566, 195, 0.76, "#fcca8a")}
        {tree(595, 190, 0.49, "#ffe1ad")}
        {tree(268, 196, 0.6, "#ffe1ab")}
        <path
          d="M200 201L459 235L670 184M281 221l86 13M409 235l-254 -35M499 230l177 -40M566 216l154 -5M585 210l118 -3"
          stroke="#c98145"
          strokeWidth=".7"
        />
        <path
          d="M548 66V20M542 26h12M342 76V11M337 18h10M306 21H614M442 39V1M435 9H636M233 66v151M241 199l-19 -3M156 156h124M602 113v89"
          stroke="#b96b30"
          opacity=".65"
          strokeDasharray="5 3"
          strokeWidth=".65"
        />
      </g>
    </svg>
  );
}
