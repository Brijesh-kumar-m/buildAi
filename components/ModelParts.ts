import { stairFrame } from "../domain/stair";
import { outline } from "../domain/parcel";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  type Building,
  type Room,
  exterior,
  box,
  endX,
  endY,
} from "../domain/plan";
import { type WallPart, wallParts, baseAt,riseAt,roofEdge } from "../domain/walls";

export const finishes = [
  { wall: "#fff7e7", trim: "#454d51", accent: "#a76139", deck: "#d7b389" },
  { wall: "#e5ecec", trim: "#263947", accent: "#507178", deck: "#cbbba5" },
  { wall: "#eed3b6", trim: "#594138", accent: "#a3482b", deck: "#d59b68" },
];
type Scheme = (typeof finishes)[number];
export const stackGap = (m: Building) =>
  Math.max(17, Math.min(42, m.brief.depth * 0.48 + 6));
export type Settings = {
  flight?: number;
  stack?: boolean;
  floor: number;
  outside: boolean;
  furniture: boolean;
  tall: boolean;
  finish: number;
  roomId?: string;
  rooms?: Record<string, number>;
};
export type Hit = { floor: number; id: string; part: Part };
export type Part =
  | "floor"
  | "wall"
  | "door"
  | "window"
  | "rail"
  | "stairs"
  | "furniture"
  | "roof";
type Style =
  | "box"
  | "round"
  | "pot"
  | "ball"
  | "shade"
  | "timber"
  | "glass"
  | "glow"
  | "wheel";
const white = "#fffdf5",
  ink = "#31404a",
  wood = "#b7794a",
  oak = "#e6bf8b",
  blue = "#6e9099",
  slate = "#597176",
  green = "#629767";
const n = (count: number, fn: (i: number) => void) => {
  for (let i = 0; i < count; i++) fn(i);
};
// Instances share geometry and material. Coordinates are feet from the same rear
// left corner as the plan. Y is vertical and Z increases toward the road.
class Parts {
  batches = new Map<
    Style,
    { matrix: T.Matrix4; color: T.Color; hit?: Hit }[]
  >();
  offset = 0;
  hit?: Hit;
  mark(floor: number, room: Room, part: Part) {
    this.hit = { floor, id: room.id, part };
  }
  put = (
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    color: string,
    style: Style = "box",
    angle = 0,
    tilt = 0,
  ) => {
    if (Math.min(w, h, d) <= 0) return;
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(0, angle, tilt, "YXZ"),
    );
    const matrix = new T.Matrix4().compose(
      new T.Vector3(x, y + this.offset + h / 2, z),
      q,
      new T.Vector3(w, h, d),
    );
    if (
      style === "box" &&
      (color === wood ||
        color === oak ||
        finishes.some((f) => f.deck === color))
    )
      style = "timber";
    if (!this.batches.has(style)) this.batches.set(style, []);
    this.batches
      .get(style)!
      .push({ matrix, color: new T.Color(color), hit: this.hit });
  };
  build() {
    const group = new T.Group();
    for (const [style, items] of this.batches) {
      const glass = style === "glass";
      const geo =
        style === "shade"
          ? new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
          : style === "round"
            ? new RoundedBoxGeometry(1, 1, 1, 1, 0.105)
            : style === "pot"
              ? new T.CylinderGeometry(0.5, 0.38, 1, 12)
              : style === "wheel"
                ? new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateZ(Math.PI / 2)
                : style === "ball"
                  ? new T.SphereGeometry(0.5, 10, 7)
                  : new T.BoxGeometry();
      const material =
        style === "shade"
          ? new T.MeshBasicMaterial({
              transparent: true,
              depthWrite: false,
              opacity: 0.32,
            })
          : new T.MeshLambertMaterial({
              emissive: style === "glow" ? 0xffe3b2 : 0x000000,
              transparent: glass,
              depthWrite: !glass,
              opacity: glass ? 0.55 : 1,
            });
      if (style === "shade" || style === "timber") {
        material.customProgramCacheKey = () => style;
        material.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying vec2 localUV;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nlocalUV=uv;",
            );
          shader.fragmentShader =
            "varying vec2 localUV;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              "#include <color_fragment>\n" +
                (style === "shade"
                  ? "vec2 t=abs(localUV*2.0-1.0); diffuseColor.a*=1.0-smoothstep(0.46,1.0,length(t*t));"
                  : "vec2 t=localUV;float grain=t.x*740.0+1.6*sin(t.y*22.0+t.x*110.0)+4.0*sin(30.0*t.x+t.y*7.0);diffuseColor.rgb*=.975+.036*sin(grain)+.037*sin(grain*.21)+.026*cos(grain*1.71);"),
            );
        };
      }
      const mesh = new T.InstancedMesh(geo, material, items.length);
      mesh.userData.surface = style;
      mesh.userData.hits = items.map((v) => v.hit);
      items.forEach((item, i) => {
        mesh.setColorAt(i, item.color);
        mesh.setMatrixAt(i, item.matrix);
      });
      mesh.receiveShadow = true;
      mesh.castShadow = !glass && style !== "shade";
      group.add(mesh);
    }
    return group;
  }
}
type Put = Parts["put"];
function plant(B: Put, x: number, z: number, y = 0, size = 1) {
  B(x, z, y, 1.16 * size, 1.16 * size, 1.18 * size, "#f3e6d2", "pot");
  B(
    x,
    z,
    y + 1.16 * size,
    1.05 * size,
    1.05 * size,
    0.08 * size,
    "#685340",
    "pot",
  );
  n(11, (i) => {
    const t = i * 2.4,
      R = ((i % 3) + 1) * 0.17 * size,
      h = (1 + (i % 4) * 0.29) * size;
    B(
      x + Math.cos(t) * R,
      z - Math.sin(t) * R,
      y + size * 1.13,
      size * 0.5,
      size * 0.32,
      h,
      [green, "#8ba653", "#497954"][i % 3],
      "ball",
      t,
      -R / size,
    );
  });
}
function furnishing(B: Put, r: Room, parts: WallPart[], inside: boolean) {
  const { x, y: z, w, h: d, type } = r,
    c = x + w / 2,
    m = z + d / 2;
  if (type === "Bedroom") {
    const size = Math.min(1, (w - 0.85) / 8.5, (d - 0.9) / 7.7);
    const back = z + 0.38;
    const bed = (
      a: number,
      b: number,
      y: number,
      W: number,
      D: number,
      H: number,
      color: string,
      s: Style = "round",
    ) =>
      B(
        c + a * size,
        back + b * size,
        y * size,
        W * size,
        D * size,
        H * size,
        color,
        s,
      );
    bed(0, 4.1, 0.081, 8.1, 8.1, 0.01, "#433423", "shade");
    bed(0, 4.4, 0.02, 8, 6.8, 0.045, "#b5b5a8");
    bed(0, 3.5, 0.18, 5.9, 6.8, 0.65, wood);
    bed(0, 0.26, 0.22, 6, 0.39, 2.42, "#88634a");
    bed(0, 3.55, 0.78, 5.8, 6.57, 0.72, white);
    bed(0, 4.56, 1.35, 5.86, 4.68, 0.38, "#819eaa");
    bed(0, 2.4, 1.69, 5.82, 0.52, 0.13, "#d5e1df");
    bed(0, 5.78, 1.68, 5.9, 1.16, 0.14, "#caa582");
    for (const j of [-1, 1]) {
      bed(j * 1.35, 1.27, 1.46, 2.48, 1.3, 0.47, white);
      bed(j * 3.63, 1, 0, 1.28, 1.55, 1.38, wood);
      bed(j * 3.63, 1, 1.38, 0.16, 0.16, 0.53, ink, "pot");
      bed(j * 3.63, 1, 1.82, 0.77, 0.77, 0.61, "#ffebc6", "pot");
    }
    for (const j of [-1, 1]) {
      bed(
        1.31 * j,
        1.84,
        1.65,
        1.4,
        0.59,
        0.76,
        j === 1 ? "#c79964" : "#4f7178",
      );
      bed(j * 2.85, 5.78, 1.3, 0.18, 1.16, 0.5, "#caa582");
    }
    for (let i = 0; i < 7; i++)
      bed(0, 5.31 + i * 0.15, 1.815, 5.83, 0.028, 0.022, "#ead1af");
    if (d >= 10 && w >= 11) plant(B, x + 1.35, z + 2.25, 0, 1.14);
    if (
      w >= 14 &&
      d >= 11 &&
      parts.some(
        (v) =>
          v.kind === "solid" &&
          !v.alongX &&
          v.x === endX(r) &&
          v.z - v.length / 2 <= z + 0.45 &&
          v.z + v.length / 2 >= z + 6.65,
      )
    ) {
      const u = x + w - 1.32,
        v = z + 3.45;
      B(u, v, 0, 2, 6.18, 8.25, wood);
      for (const j of [-2, 0, 2]) {
        B(
          u - 1,
          v + j,
          0.24,
          0.12,
          1.955,
          6.05,
          j === 0 ? "#adc4c4" : "#e3cba8",
        );
        B(u - 1, v + j, 6.34, 0.12, 1.955, 1.76, "#e3cba8");
        B(u - 1.09, v + j + 0.65, 2.54, 0.08, 0.075, 1.63, ink);
      }
    }
  } else if (type === "Living" || type === "Lounge") {
    const s = Math.min(1, (w - 0.8) / 10, (d - 0.7) / 10);
    const b = (
      u: number,
      v: number,
      y: number,
      W: number,
      D: number,
      H: number,
      color: string,
      style: Style = "round",
    ) =>
      B(x + 0.4 + u * s, m + v * s, y * s, W * s, D * s, H * s, color, style);
    b(2, 0, 0.098, 5.84, 10.2, 0.01, "#38281b", "shade");
    b(5.52, 0.15, 0.1, 3.9, 5.9, 0.01, "#38281b", "shade");
    b(5.4, 0, 0.01, 7.3, 8.6, 0.05, "#ddd2bc");
    b(5.4, 0, 0.058, 6.78, 8.12, 0.02, "#f7ead4");
    b(1.61, 0, 0.17, 3.18, 8, 0.83, slate);
    b(0.45, 0, 0.64, 0.8, 7.88, 2.14, slate);
    for (const j of [-1, 1]) b(1.6, j * 3.69, 0.83, 3.11, 0.63, 1.16, slate);
    n(3, (i) => {
      b(1.96, (i - 1) * 2.22, 0.85, 2.33, 2.14, 0.63, "#849e9e");
      b(0.95, (i - 1) * 2.22, 1.44, 0.59, 2.14, 1.22, "#809ba0");
    });
    for (const j of [-1, 1])
      b(1.56, 2.68 * j, 1.5, 0.55, 1.12, 0.99, j > 0 ? "#dd8457" : "#f7deae");
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        b(5.52 + i * 0.73, 0.15 + j * 1.4, 0, 0.13, 0.13, 1.06, ink);
    b(5.52, 0.15, 1, 2.05, 3.86, 0.25, oak);
    b(5.5, 0.7, 1.27, 0.84, 1.22, 0.16, white);
    plant(B, x + 0.4 + 5.5 * s, m - 0.83 * s, 1.25 * s, 0.36 * s);
    B(x + w - 1.15, m, 0, 1.46, 6 * s, 1.32, wood);
    B(x + w - 1.1, m, 1.31, 0.18, 4.9 * s, 2.78 * s, "#28343e");
    plant(B, x + w - 1.4, z + 1.46, 0, 0.95 * s);
  } else if (type === "Dining") {
    if (w < 12) {
      const s = Math.min(1, (d - 0.61) / 7.68);
      B(c, m, 0.03, 5, Math.min(d, 9), 0.01, "#574530", "shade");
      B(c, m, 0, 1.24, 2.66 * s, 2.27, wood);
      B(c, m, 2.27, 2.84, 4.8 * s, 0.23, oak, "round");
      for (const j of [-1, 1])
        for (const i of [-1, 1]) {
          const u = c + i * 1.1,
            v = m + j * 3.14 * s;
          B(u, v, 0, 1.09, 1.12 * s, 1.38, wood);
          B(u, v, 1.38, 1.55, 1.24 * s, 0.3, slate, "round");
          B(u, v + j * 0.59 * s, 1.5, 1.55, 0.16, 1.54, slate, "round");
          B(
            c + i * 0.68,
            m + j * 1.64 * s,
            2.51,
            0.84,
            0.84,
            0.075,
            white,
            "pot",
          );
        }
      plant(B, c, m, 2.51, 0.35);
      return;
    }
    const s = Math.min(1, (w - 0.72) / 7.3, (d - 0.75) / 8.5);
    B(
      c,
      m,
      0.03,
      Math.min(w, 9 * s),
      Math.min(d, 9 * s),
      0.01,
      "#574530",
      "shade",
    );
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        B(c + i * 1.3 * s, m + j * 2.74 * s, 0, 0.26, 0.26, 2.28, wood);
    B(c, m, 2.27, 3.5 * s, 6.5 * s, 0.23, oak, "round");
    for (const j of [-1, 1])
      n(3, (i) => {
        const u = c + j * 2.55 * s,
          v = m + (i - 1) * 2.18 * s;
        for (const a of [-1, 1])
          for (const k of [-1, 1])
            B(u + a * 0.59 * s, v + k * 0.61 * s, 0, 0.12, 0.12, 1.31, wood);
        B(u, v, 1.28, 1.62 * s, 1.66 * s, 0.34, "#607f7b", "round");
        B(u + j * 0.77 * s, v, 1.43, 0.26, 1.59 * s, 1.55, "#607f7b", "round");
        B(c + j * 1.13 * s, v, 2.51, 0.9 * s, 0.9 * s, 0.085, white, "pot");
      });
    plant(B, c, m, 2.51, 0.42 * s);
  } else if (type === "Kitchen" || type === "Utility") {
    if (type === "Kitchen" && (x <= 0.5 || x < w * 0.5)) {
      const put = B;
      B = (u, ...rest) => put(2 * c - u, ...rest);
    }
    const H = Math.max(1, Math.min(d - 2.9, 7.3)),
      D = Math.min(2, d / 3);
    B(c, z + 0.4 + D / 2, 0, w - 0.8, D, 2.82, "#76958c");
    B(c, z + 0.4 + D / 2, 2.82, w - 0.75, D + 0.12, 0.2, "#f4eedf");
    if (type === "Kitchen") {
      B(x + w - 1.4, z + D + 0.41 + H / 2, 0, 2, H, 2.82, "#76958c");
      B(x + w - 1.4, z + D + 0.41 + H / 2, 2.82, 2.13, H, 0.2, "#f4eedf");
      B(
        x + w - 1.4,
        z + D + H * 0.5 + 0.45,
        3.025,
        1.66,
        Math.min(2.43, H),
        0.06,
        ink,
        "round",
      );
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          B(
            x + w - 1.4 + i * 0.39,
            z + D + H * 0.5 + 0.45 + j * 0.52,
            3.094,
            0.62,
            0.62,
            0.06,
            "#839195",
            "pot",
          );
      if (
        inside &&
        parts.some(
          (a) =>
            a.alongX &&
            a.kind === "solid" &&
            a.z === z &&
            a.x - a.length / 2 <= x + 0.35 &&
            a.x + a.length / 2 >= x + w - 0.35,
        )
      ) {
        const count = Math.ceil(w / 2.3),
          span = (w - 0.78) / count;
        B(c, z + 0.39, 3.04, w - 0.76, 0.13, 2.3, "#e8d9c1");
        for (let i = 1; i < 7; i++)
          B(c, z + 0.47, 3.04 + i * 0.33, w - 0.76, 0.028, 0.021, "#c2b59e");
        B(c, z + 1, 5.3, w - 0.7, 1.38, 0.085, "#ffd58b", "glow");
        n(count, (i) => {
          const px = x + 0.39 + span * (i + 0.5);
          B(px, z + 1, 5.39, span - 0.028, 1.36, 2.8, oak);
          B(px, z + 1.7, 5.47, span - 0.08, 0.12, 2.67, "#eedabd");
          B(px, z + 1.78, 5.68, 0.78, 0.08, 0.062, ink);
        });
        plant(B, x + 1.22, z + 1.23, 3.02, 0.49);
      }
      for (let j = 0; j < 3; j++) {
        const v = z + D + 0.41 + (H * (j + 0.5)) / 3;
        B(x + w - 2.42, v, 0.21, 0.09, H / 3 - 0.06, 2.52, "#81a79a");
        B(x + w - 2.49, v, 2.37, 0.09, 0.72, 0.08, ink);
      }
      if (w > 7 && d > 6)
        B(x + 1.65, z + d - 1.7, 0, 2.47, 2.43, 5.76, "#b2bdc3", "round");
    }
    B(
      c - 0.46,
      z + 0.4 + D / 2,
      3.02,
      2.28,
      D * 0.76,
      0.08,
      "#81969a",
      "round",
    );
    B(c - 0.46, z + 0.4 + D / 2, 3.09, 1.96, D * 0.65, 0.02, slate, "round");
    B(c - 0.46, z + 0.51, 3, 0.16, 0.16, 0.92, ink);
    B(c - 0.46, z + 0.86, 3.9, 0.16, 0.75, 0.12, ink);
    n(Math.floor((w - 1.2) / 2), (i) =>
      B(x + 1.31 + i * 2, z + 0.44 + D, 2.33, 0.67, 0.1, 0.11, ink),
    );
  } else if (type === "Bath") {
    B(x + 1.52, z + 0.8, 0, 1.55, 0.72, 2.41, white, "round");
    B(x + 1.52, z + 1.8, 0, 1.25, 1.66, 1.09, white, "pot");
    B(x + 1.52, z + 1.8, 1.05, 1.46, 1.87, 0.49, white, "ball");
    B(x + 1.52, z + 1.8, 1.5, 0.91, 1.25, 0.06, "#c3dcdf", "ball");
    B(x + w - 1.51, z + d - 1.15, 0, 2.2, 1.5, 2.44, wood);
    B(x + w - 1.51, z + d - 1.15, 2.44, 2.28, 1.59, 0.34, white, "round");
    B(x + w - 1.51, z + d - 1.15, 2.78, 1.44, 0.94, 0.05, "#bed2d6", "ball");
    if (w > 5.6)
      B(x + w - 2.71, z + 1.78, 0, 0.1, 2.94, 4.7, "#8fcbd9", "glass");
  } else if (type === "Garden" || type === "Balcony" || type === "Terrace") {
    plant(B, x + 1.35, z + d - 1.36, 0, 0.85);
    if (w > 5) plant(B, x + w - 1.46, z + d - 1.55);
    if (w >= 6 && d >= 9) {
      B(c, z + d - 1.05, 0, w - 4.4, 1.19, 0.95, "#a66b4c", "round");
      const count = Math.floor(w - 4);
      n(count, (i) =>
        B(
          c + (i - (count - 1) * 0.5),
          z + d - 1.05,
          0.84,
          1.39,
          1.2,
          1.25 + (i % 3) * 0.3,
          i % 2 ? "#5c8552" : "#82a364",
          "ball",
        ),
      );
    }
  } else if (type === "Parking") {
    const s = Math.min(1, (w - 0.55) / 6.5, (d - 0.5) / 12.8);
    const car = (
      a: number,
      b: number,
      y: number,
      W: number,
      D: number,
      H: number,
      color: string,
      style: Style = "round",
    ) => B(c + a * s, m + b * s, y * s, W * s, D * s, H * s, color, style);
    car(0, 0, 0.66, 5.78, 12.23, 1.93, "#e8eef0");
    car(0, -0.22, 2.4, 5.18, 7.4, 1.51, "#314b5a");
    car(0, -0.42, 3.77, 4.95, 5.27, 0.35, "#f3f5f4");
    for (const j of [-1, 1]) {
      car(j * 1.96, 6.12, 1.74, 1.16, 0.1, 0.45, "#fdf6cc");
      car(j * 2.1, -6.12, 1.75, 1.12, 0.1, 0.5, "#b14b39");
      car(j * 2.64, 0, 2.41, 0.13, 0.25, 1.48, ink);
      for (const k of [-1, 1]) {
        car(j * 2.71, k * 3.97, 0, 0.53, 1.84, 1.84, "#272f35", "wheel");
        car(j * 2.99, k * 3.97, 0.36, 0.12, 1.12, 1.12, "#adc0c8", "wheel");
      }
    }
    car(0, 6.119, 1, 2.16, 0.1, 0.63, ink);
  } else if (type === "Study") {
    const dx = x + w - 1.38,
      dz = z + d * 0.42;
    B(dx, dz, 2.51, 2.02, 4.8, 0.18, oak, "round");
    for (const j of [-1, 1]) B(dx, dz + 2.2 * j, 0, 1.91, 0.16, 2.51, wood);
    B(dx + 0.42, dz, 2.7, 0.54, 0.64, 0.27, ink);
    B(dx + 0.42, dz, 2.97, 0.18, 2, 1.29, ink);
    B(dx + 0.32, dz, 3.04, 0.025, 1.9, 1.15, blue);
    B(dx - 0.41, dz, 2.69, 0.45, 1.53, 0.06, slate);
    B(dx - 1.85, dz, 0.02, 3.6, 3.6, 0.015, "#483428", "shade");
    for (const a of [-1, 1])
      for (const k of [-1, 1])
        B(dx - 1.85 + a * 0.6, dz + k * 0.63, 0, 0.14, 0.14, 1.5, wood);
    if (
      inside &&
      parts.some(
        (v) =>
          v.kind === "solid" &&
          !v.alongX &&
          v.x === endX(r) &&
          v.z - v.length / 2 <= dz - 2.4 &&
          v.z + v.length / 2 >= dz + 2.4,
      )
    ) {
      for (const y of [5.22, 6.91]) {
        B(dx + 0.54, dz, y, 0.97, 4.9, 0.12, oak);
        n(8, (i) =>
          B(
            dx + 0.53,
            dz + (y > 6 ? -0.5 : 2.1) - i * 0.194,
            y + 0.12,
            0.61,
            0.18,
            0.7 + 0.11 * (i % 3),
            [slate, white, wood, "#ba7048"][i % 4],
          ),
        );
      }
      plant(B, dx + 0.53, dz + 1.54, 7.04, 0.48);
    }
    B(dx - 1.85, dz, 1.41, 1.7, 1.62, 0.32, blue, "round");
    B(dx - 2.7, dz, 1.43, 0.25, 1.6, 1.65, slate, "round");
    if (d > 11) plant(B, dx, dz + 4, 0, 0.84);
  } else if (["Pooja", "Store"].includes(type)) {
    B(c, z + 1.52, 0, Math.min(w - 0.8, 5), 2.2, 2.6, wood);
    B(c, z + 1.52, 2.6, Math.min(w - 0.75, 5.1), 2.25, 0.19, oak);
    if (type === "Pooja") {
      B(c, z + 0.61, 2.78, Math.min(w - 0.8, 4), 0.44, 1.85, "#ce8745");
      for (const j of [-1, 1])
        B(c + j * 0.9, z + 1.8, 2.79, 0.57, 0.57, 0.62, "#ebb753", "pot");
    }
  }
}

function walls(
  p: Parts,
  f: number,
  part: WallPart,
  height: number,
  scheme: Scheme,
  outside: boolean,
  inside: boolean,
  decor: boolean,
) {
  const { x, z, alongX, length: L, kind, room } = part;
  p.mark(f, room, kind === "solid" ? "wall" : kind);
  const b = (
    u: number,
    y: number,
    w: number,
    h: number,
    d: number,
    c: string,
    offset = 0,
    s: Style = "box",
  ) =>
    p.put(
      x + (alongX ? u : offset),
      z + (alongX ? offset : u),
      y,
      alongX ? w : d,
      alongX ? d : w,
      h,
      c,
      s,
    );
  const edge = part.outside
    ? height < 8
      ? 0.33
      : 0.48
    : height < 8
      ? 0.23
      : 0.34;
  if (kind === "rail") {
    b(0, 0, L, 0.41, 0.3, scheme.wall);
    b(0, 0.41, L, 2.6, 0.09, "#7eacb6", 0, "glass");
    b(0, 3.01, L, 0.15, 0.19, scheme.trim);
    const count = Math.ceil(L / 4);
    n(count + 1, (i) =>
      b((i / count - 0.5) * L, 0, 0.11, 3.08, 0.12, scheme.trim),
    );
    return;
  }
  const wall = (y: number, h: number) => {
    if (h <= 0) return;
    b(0, y, L + 0.015, h, edge, part.room.paint??scheme.wall);
    if (y === 0) {
      b(0, 0, L, 0.33, edge + 0.035, "#b0a191");
      for (const j of [-1, 1])
        b(
          j * (L / 2 - 0.005),
          0,
          edge - 0.012,
          h - 0.01,
          edge - 0.007,
          scheme.wall,
        );
    }
    if (height < 8 && y + h >= height)
      b(0, height, L + 0.16, 0.075, edge + 0.025, "#656561");
  };
  if (kind === "solid") {
    wall(0, height);
    if (
      decor &&
      L >= 5 &&
      ["Living", "Lounge", "Bedroom"].includes(room.type) &&
      !alongX &&
      x === room.x
    ) {
      const off = edge / 2;
      b(0, 4.08, 3.88, 2.96, 0.105, "#795032", off + 0.05);
      b(0, 4.16, 3.72, 2.8, 0.03, "#fff6e7", off + 0.12);
      b(0, 4.42, 3.3, 2.29, 0.03, "#eac9a1", off + 0.15);
      b(0.66, 5.21, 1.24, 1.24, 0.05, "#cd693d", off + 0.2, "ball");
      b(-0.52, 4.45, 2.15, 1.28, 0.1, "#719992", off + 0.22, "ball");
      b(0, 4.42, 3.3, 0.68, 0.06, "#467379", off + 0.26);
      b(0, 4.42, 3.3, 0.32, 0.06, "#395458", off + 0.3);
    }
    return;
  }
  const window = kind === "window",
    sill = window ? 2.72 : 0,
    lintel = window ? 7.95 : 7.35;
  const top = Math.min(lintel, height);
  wall(0, sill);
  wall(lintel, height - lintel);
  if (window || part.entrance || height > 8) {
    for (const j of [-1, 1])
      b(j * (L / 2 - 0.05), sill, 0.14, top - sill, edge + 0.075, scheme.trim);
    if (height > lintel)
      b(0, lintel - 0.12, L, 0.14, edge + 0.075, scheme.trim);
  }
  if (window) {
    b(0, sill, L, 0.14, edge + 0.23, scheme.trim);
    b(0, sill + 0.12, L - 0.23, top - sill - 0.12, 0.09, "#7ca9bd", 0, "glass");
    b(0, sill, 0.12, top - sill, edge * 0.8, scheme.trim);
    if (height > lintel) {
      b(0, lintel - 1.29, L, 0.11, edge * 0.83, scheme.trim);
      b(0, lintel + 0.14, L + 0.88, 0.19, 1.39, scheme.wall);
    }
    if (
      inside &&
      decor &&
      ["Living", "Lounge", "Bedroom", "Study"].includes(room.type)
    ) {
      const sign = (alongX ? room.y === z : room.x === x) ? 1 : -1;
      b(0, 8.43, L + 1.02, 0.08, 0.08, ink, sign * 0.45);
      for (const j of [-1, 1])
        n(8, (i) =>
          b(
            j * (L / 2 - 0.52 + i * 0.12),
            0.16,
            0.15,
            8.26,
            0.09,
            i % 2 ? "#c3aa8b" : "#e6d2b7",
            sign * (0.44 + (i % 2) * 0.07),
            "round",
          ),
        );
    }
  } else if (part.entrance || (height > 8 && (outside || inside))) {
    if (inside && !part.entrance) {
      for (let i = 0; i < 4; i++)
        b(0, 0.4 + i * 1.78, L - 0.54, 1.6, 0.25, "#b9784b");
      b(L * 0.27, 2.95, 0.18, 0.67, 0.33, ink);
      b(L * 0.21, 3.28, 0.53, 0.09, 0.43, "#e8bd82");
    }
    b(0, 0, L - 0.2, top, 0.23, scheme.accent);
    if (part.entrance) {
      n(6, (i) => b(((i - 2.5) * L) / 7, 0, 0.035, top, 0.26, "#784630"));
      b(L * 0.26, 2.52, 0.09, 1.88, 0.45, "#d5bb7d");
      if (outside) {
        b(0, lintel + 0.49, L + 2.38, 0.34, 3, scheme.trim, 1.21);
        b(0, 0.015, L + 1.6, 0.15, 2.18, "#c8bfb3", 1.03);
      }
    }
  }
}

function surface(p: Parts, f: number, r: Room, s: Scheme) {
  const { x, y: z, w, h: d, type } = r,
    c = x + w / 2,
    m = z + d / 2;
  const B = p.put;
  p.mark(f, r, "floor");
  const plank = [
    "Bedroom",
    "Study",
    "Living",
    "Lounge",
    "Dining",
    "Pooja",
  ].includes(type);
  const tile =
    type === "Bath"
      ? "#a6c4ca"
      : type === "Kitchen"
        ? "#d3d9c9"
        : type === "Garden"
          ? "#94b56d"
          : exterior(type)
            ? "#c2bfb7"
            : "#ebe5db";
  B(c, m, -0.43, w, d, 0.4, "#aba397");
  B(c, m, -0.03, w, d, 0.03, plank ? s.deck : tile);
  if (type === "Garden") return;
  const step = plank ? 0.69 : 2.35;
  const line = plank ? "#b18d6b" : "#b5b2ae";
  if (w * d < 860) {
    for (let u = step; u < w; u += step) B(x + u, m, 0, 0.014, d, 0.006, line);
    if (!plank)
      for (let v = step; v < d; v += step)
        B(c, z + v, 0, w, 0.014, 0.006, line);
    else
      for (let u = step / 2; u < w; u += step)
        for (let v = (u * 7.4) % 5; v < d; v += 6)
          B(x + u, z + v, 0, step, 0.013, 0.006, line);
  }
}
function stair(p: Parts, r: Room, f: number, cut: boolean, last: boolean,levelHeight:number,count:number) {
  const B = p.put;
  p.mark(f, r, "stairs");
  const { landing, w, d, x, z, riser, run } = stairFrame(r,levelHeight,count);const half=count/2;
  B(x + w / 2, z + d + landing / 2, -0.16, w, landing, 0.16, "#d7baa0");
  const lower = last && f > 0;
  const scale = cut ? 3.9/levelHeight : 1;
  const height = scale * levelHeight;
  const h = (i: number) =>
    i * riser * scale - (lower && !cut ? levelHeight : 0);
  B(x + w / 2, z + 1.22, h(half) - 0.32, w, 2.46, 0.32, wood);
  if(!cut){
   B(x+w/2,z+0.2,h(half)+2.83,w-0.3,0.13,0.12,wood);
   n(6,i=>B(x+0.2+i*(w-0.4)/5,z+0.2,h(half),0.06,0.06,2.84,ink));
  }
  n(half, (i) => {
    const forward = i + 1;
    const reverse = i + half+1;
    for (const j of [0, 1]) {
      const yy = h(j ? reverse : forward),
        v = z + (j ? 2.45 + (i + 0.5) * run : d - (i + 0.5) * run);
      if (!cut) {
        const railX = x + w * (j ? 0.96 : 0.04);
        B(railX, v, yy, 0.055, 0.055, 2.85, ink);
        B(railX, v, yy + 2.82, 0.12, run + 0.02, 0.1, wood);
        B(
          x + w * (j ? 0.75 : 0.25),
          v + (j ? -1 : 1) * run * 0.39,
          yy,
          0.36 * w,
          0.044,
          0.014,
          "#ffda9f",
          "glow",
        );
      }
      B(
        x + w * (j ? 0.75 : 0.25),
        v,
        yy - riser * scale - 0.14,
        w / 2 - 0.11,
        run + 0.01,
        riser * scale + 0.11,
        "#e1cdb2",
      );
      B(
        x + w * (j ? 0.75 : 0.25),
        v,
        yy - 0.045,
        w / 2 - 0.1,
        run + 0.04,
        0.045,
        wood,
      );
    }
  });
  B(
    x + w / 2,
    z + d / 2 + 1.1,
    lower && !cut ? -height : 0,
    0.11,
    d - 2.45,
    height,
    ink,
  );
}
export function makeBuilding(model: Building, opts: Settings) {
  const s = finishes[opts.finish] ?? finishes[0],
    p = new Parts(),
    B = p.put;
  const { width: W, depth: D } = model.brief;
  const b = box(model.brief);
  const out = opts.outside,
    cut = !out && !opts.tall;
  const edge=roofEdge(model), spec=model.brief.site;
  const last = model.floors.length - 1;
  if (out) {
    B(W / 2, D / 2, -0.86, W + 0.27, D + 0.27, 0.43, "#8d938c");
    B(W / 2, D / 2, -0.46, W, D, 0.35, "#a6b58d");
    B(W / 2, D + 3.15, -0.83, W + 0.32, 6.3, 0.58, "#777f85");
    for (let x = 2; x < W - 1; x += 5)
      B(x, D + 4.4, -0.25, 2.4, 0.124, 0.024, "#ebe7db");
  } else B(W / 2, D / 2, -0.76, W + 0.33, D + 0.33, 0.33, "#9caba9");
  if (model.brief.boundary || model.brief.taper) {
    const points = outline(model.brief);
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      B(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        out ? -0.105 : -0.425,
        Math.hypot(b.x - a.x, b.y - a.y),
        0.12,
        0.055,
        "#a04620",
        "box",
        Math.atan2(a.y - b.y, b.x - a.x),
      );
    });
  }
  const flight = opts.flight;
  model.floors.forEach((rooms, f) => {const levelHeight=riseAt(model,f),height=cut?3.88:levelHeight;
    if (flight !== undefined) {
      if (f !== flight && f !== flight + 1) return;
      p.offset = baseAt(model,f)-baseAt(model,flight);
    } else {
      if (!out && !opts.stack && f !== opts.floor) return;
      p.offset = out ? baseAt(model,f) : opts.stack ? stackGap(model) * f : 0;
    }
    if (opts.stack && f > 0) {
      p.hit = undefined;
      B(W / 2, D / 2, -0.76, W + 0.33, D + 0.33, 0.33, "#9caba9");
    }
    if(out && !f && spec?.plinth) B(b.x+b.w/2,b.y+b.h/2,-spec.plinth-0.12,b.w,b.h,spec.plinth,"#978c82");
    const parts = wallParts(model, f);
    if (opts.roomId && flight === undefined) {
      // Illustrative garden outside the room camera, excluded from plans and quantities.
      B(W / 2, D / 2, -1, W + 105, D + 105, 0.2, "#94ad7a");
      for (const j of [-1, 1])
        for (const axis of [true, false]) {
          const count = Math.ceil(((axis ? W : D) + 23) / 5);
          n(count, (i) => {
            const u = i * 5 - 10,
              v = (axis ? D : W) * (0.5 + j * 0.5) + j * (12 + 3 * Math.sin(i));
            const x = axis ? u : v,
              z = axis ? v : u;
            B(x, z, -1, 0.56, 0.56, 5, "#85664a", "pot");
            n(5, (k) =>
              B(
                x + Math.sin(k * 2) * 1.8,
                z + Math.cos(k * 2) * 1.5,
                1 + k * 0.85 + Math.cos(i) * 1.64,
                5,
                5,
                5,
                [green, "#699569", "#b5c185", "#8abd7d", "#89b27b"][k],
                "ball",
              ),
            );
          });
        }
    }
    for (const r of rooms) {
      const stairs = r.type === "Stairs";
      // During the guided flight, keep the adjacent rooms but skip the
      // off-camera furniture, trim, floor seams and individual light fixtures.
      if (flight !== undefined && !stairs) {
        const cx = r.x + r.w / 2,
          cz = r.y + r.h / 2;
        p.mark(f, r, "floor");
        B(cx, cz, -0.16, r.w, r.h, 0.16, s.deck);
        if (!exterior(r.type)) {
          p.mark(f, r, "roof");
          B(cx, cz, height-0.12, r.w, r.h, 0.12, "#fff8eb");
        }
        continue;
      }
      if (
        !stairs ||
        !f ||
        (flight === undefined && !out && (cut || f !== last))
      )
        surface(
          p,
          f,
          r,
          finishes[opts.rooms?.[f + "_" + r.id] ?? opts.finish] ?? s,
        );
      if (stairs) {
        if (flight !== undefined && f === flight + 1) {
          const { landing, x, z, w, d } = stairFrame(r);
          B(x + w / 2, z + d + landing / 2, -0.16, w, landing, 0.16, "#d7baa0");
          B(
            x + w / 2,
            z + (d + landing) / 2,
            height-0.15,
            w + 0.72,
            d + landing + 0.66,
            0.14,
            "#fff6e4",
          );
        } else if (!out || f < last || !last) stair(p,r,f,cut,f===last,riseAt(model, f===last && f>0?f-1:f),spec?.steps??18);
      } else if (
        opts.furniture &&
        (!out ||
          exterior(r.type) ||
          r.type === "Living" ||
          r.type === "Lounge" ||
          r.type === "Bedroom")
      ) {
        p.mark(f, r, "furniture");
        furnishing(B, r, parts, !!opts.roomId);
      }
      if (opts.roomId && !exterior(r.type) && !stairs) {
        p.mark(f, r, "roof");
        const cx = r.x + r.w / 2,
          cz = r.y + r.h / 2;
        B(cx, cz, height-0.12, r.w, r.h, 0.12, "#fff8eb");
        if (r.w >= 7 && r.h >= 7) {
          B(cx, cz, height-0.41, r.w - 2.05, r.h - 2.05, 0.2, "#ffe4ae", "glow");
          B(cx, cz, height-0.51, r.w - 2.26, r.h - 2.26, 0.17, "#fff9ee");
          for (const i of [-1, 1])
            for (const j of [-1, 1])
              B(
                cx + i * (r.w / 2 - 2),
                cz + j * (r.h / 2 - 2),
                height-0.57,
                0.44,
                0.44,
                0.08,
                "#fff8d4",
                "pot",
              );
          if (opts.furniture && r.type === "Dining")
            for (const j of [-1, 0, 1]) {
              B(cx, cz + j * 1.72, 6.4, 0.036, 0.036, height-6.9, ink);
              B(cx, cz + j * 1.72, 6.22, 0.83, 0.83, 0.64, wood, "pot");
              B(cx, cz + j * 1.72, 6.11, 0.58, 0.58, 0.14, "#fff2ad", "glow");
            }
        }
      }
      if (out && r.type === "Parking" && last > 0) {
        p.mark(f, r, "wall");
        for (const j of [0.39, r.w - 0.39])
          B(r.x + j, endY(r) - 0.45, 0, 0.61, 0.61, levelHeight, s.trim);
      }
      if (out && !exterior(r.type) && endY(r) === endY(b) && r.w >= 8) {
        p.mark(f, r, "wall");
        const door = parts.find((e) => e.room.id === r.id && e.entrance);
        const window = parts.find(
          (e) => e.room.id === r.id && e.kind === "window" && e.z === endY(r),
        );
        const x1 = door
          ? door.x - door.length / 2
          : window
            ? window.x - window.length / 2
            : endX(r) - 0.5;
        const width = Math.min(x1 - r.x - 0.74, Math.max(2.7, r.w * 0.28));
        if (width > 0.9) {
          B(
            r.x + 0.19 + width / 2,
            endY(r) + 0.27,
            0,
            width,
            0.12,
            height,
            s.accent,
          );
          n(Math.floor(width / 0.32), (i) =>
            B(
              r.x + 0.37 + i * 0.32,
              endY(r) + 0.36,
              0,
              0.104,
              0.14,
              height,
              "#794c34",
            ),
          );
        }
        const rightStart =
          (door
            ? door.x + door.length / 2
            : window
              ? window.x + window.length / 2
              : r.x + width) + 1.13;
        const free = endX(r) - rightStart - 0.7;
        if (free >= 3.75) {
          const xx = rightStart + free / 2,
            zz = endY(r);
          // An applied relief and light fixtures leave the actual opening schedule intact.
          const panelWidth = Math.min(free - 0.35, 8.5);
          B(xx, zz + 0.29, 4.31, panelWidth, 0.17, 3.78, s.trim);
          n(7, (i) =>
            B(
              xx,
              zz + 0.4,
              4.42 + i * 0.515,
              panelWidth - 0.19,
              0.17,
              0.34,
              s.accent,
            ),
          );
          B(xx, zz + 0.7, 4.11, panelWidth + 0.73, 1.2, 0.22, s.trim);
          for (const j of [-1, 1]) {
            const lamp = xx + j * (panelWidth * 0.39);
            B(lamp, zz + 0.61, 5.83, 0.46, 0.38, 1.09, ink);
            B(lamp, zz + 0.81, 6.02, 0.34, 0.08, 0.62, "#fff2bc");
          }
        }
      }
    }
    for (const wall of parts)
      walls(
        p,
        f,
        wall,
        height,
        out
          ? s
          : (finishes[opts.rooms?.[f + "_" + wall.room.id] ?? opts.finish] ??
              s),
        out,
        !!opts.roomId,
        opts.furniture,
      );
    if (out) {
      for (const r of rooms) {
        p.mark(f, r, "roof");
        if (f === last && !exterior(r.type)) {
          if(spec?.roof!=="plain")for (let k = 2; k < r.w; k += 2)
            B(
              r.x + k,
              r.y + r.h / 2,
              levelHeight + 0.42,
              0.018,
              r.h,
              0.012,
              "#a8a39e",
            );
          if(spec?.roof!=="plain")for (let k = 2; k < r.h; k += 2)
            B(
              r.x + r.w / 2,
              r.y + k,
              levelHeight + 0.42,
              r.w,
              0.018,
              0.012,
              "#a8a39e",
            );
          if (r.type === "Stairs")
            B(
              r.x + r.w / 2,
              r.y + r.h / 2,
              levelHeight + 0.43,
              r.w * 0.68,
              r.h * 0.4,
              0.13,
              "#7094a0",
            );

          B(
            r.x + r.w / 2,
            r.y + r.h / 2,
            levelHeight,
            r.w + 0.01,
            r.h + 0.01,
            0.42,
            spec?.roof==="cool"?"#f9faf8":spec?.roof==="tile"?"#c9845f":"#cbc7bb",
          );
        }
        if (exterior(r.type) && f === last) continue;
        for (const [z, sign] of [
          [r.y, -1],
          [endY(r), 1],
        ]) {
          if (sign === 1 ? z !== endY(b) : z !== b.y) continue;
          B(
            r.x + r.w / 2,
            z + sign * 0.36,
            height - 0.48,
            r.w + 1.18,
            1.33,
            0.69,
            s.wall,
          );
          B(
            r.x + r.w / 2,
            z + sign * 0.38,
            height - 0.59,
            r.w + 1.18,
            1.28,
            0.125,
            s.trim,
          );
        }
      }
      if (f === last) {
        for (const e of parts) {
          if (e.kind === "rail" || !e.outside) continue;
          p.mark(f, e.room, "roof");
          B(
            e.x,
            e.z,
            height + 0.16,
            e.alongX ? e.length + 0.08 : 0.51,
            e.alongX ? 0.51 : e.length + 0.08,
            edge+0.14,
            s.wall,
          );
          B(
            e.x,
            e.z,
            height + edge + 0.3,
            e.alongX ? e.length + 0.13 : 0.65,
            e.alongX ? 0.65 : e.length + 0.13,
            0.12,
            s.trim,
          );
        }
      }
    }
  });
  return p.build();
}
