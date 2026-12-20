import { type Building, area, fmt, exterior } from "./plan";
import { wallParts, riseAt } from "./walls";
import { type Row, line, sum } from "./model";
export const themes = [
  {
    en: "Contemporary",
    hi: "मॉडर्न",
    wall: "#fff4de",
    floor: "#deb889",
    accent: "#995332",
    dark: "#37434c",
    detail: ["Oak · warm white · recessed lights", "ओक · क्रीम · धँसी लाइटें"],
  },
  {
    en: "Minimal",
    hi: "सादा",
    wall: "#e2efef",
    floor: "#bdc9cb",
    accent: "#426974",
    dark: "#293e51",
    detail: [
      "Stone tile · cool white · track lights",
      "स्टोन टाइल · सफ़ेद · ट्रैक लाइटें",
    ],
  },
  {
    en: "Heritage",
    hi: "पारंपरिक",
    wall: "#f3d8bf",
    floor: "#cc906a",
    accent: "#a7482c",
    dark: "#5f3b31",
    detail: [
      "Terracotta · lime finish · pendant lights",
      "टेराकोटा · चूना फ़िनिश · लटकती लाइटें",
    ],
  },
];
export const roomKey = (f: number, id: string) => f + "_" + id;
export function takeoff(m: Building) {
  const parts = m.floors.flatMap((_, f) => wallParts(m, f).map(w=>({...w,rise:riseAt(m,f)})));
  const inside = fmt(m.floors.reduce((a, r) => a + area(r), 0));
  const flooring = fmt(
    m.floors
      .flat()
      .reduce(
        (a, r) => a + (exterior(r.type) || r.type === "Stairs" ? 0 : r.w * r.h),
        0,
      ),
  );
  const painted = fmt(
    parts.reduce(
      (n, w) =>
        n +
        (w.kind === "rail"
          ? 0
          : w.length *
            (w.rise -
              (w.kind === "window" ? 5.23 : w.kind === "door" ? 7.35 : 0)) *
            (w.outside ? 1 : 2)),
      0,
    ),
  );
  const doors = parts.filter(
    (e) => e.kind === "door" && e.room.type !== "Passage",
  ).length;
  const glass = fmt(
    parts
      .filter((e) => e.kind === "window")
      .reduce((n, w) => n + w.length * 5.23, 0),
  );
  const baths = m.floors.flat().filter((r) => r.type === "Bath").length;
  function item(
    code: string,
    en: string,
    hi: string,
    category: Row<"boq">["category"],
    quantity: number,
    unit: string,
    formula: string,
    rate: number,
  ) {
    return { code, en, hi, category, quantity, unit, formula, rate };
  }
  return [
    item(
      "core",
      "Civil shell · material",
      "ढाँचा · सामान",
      "Civil work",
      inside,
      "ft²",
      "Σ enclosed room area",
      780,
    ),
    item(
      "labour",
      "Civil labour",
      "ढाँचा · मज़दूरी",
      "Labour",
      inside,
      "ft²",
      "Σ enclosed room area",
      290,
    ),
    item(
      "floor",
      "Floor finish",
      "फ़र्श",
      "Flooring",
      flooring,
      "ft²",
      "Enclosed area − stairs",
      90,
    ),
    item(
      "paint",
      "Interior wall paint",
      "अंदर की पुताई",
      "Painting",
      painted,
      "ft²",
      "Σ inside faces × floor height − openings",
      18,
    ),
    item(
      "door",
      "Door sets",
      "दरवाज़े",
      "Doors & windows",
      doors,
      "nos",
      "Doors excl. passage & gates",
      7800,
    ),
    item(
      "window",
      "Window assemblies",
      "खिड़कियाँ",
      "Doors & windows",
      glass,
      "ft²",
      "Σ window widths × 5.23 ft",
      480,
    ),
    item(
      "bath",
      "Bath fittings",
      "बाथरूम फिटिंग",
      "Plumbing",
      baths,
      "set",
      "Σ bathrooms",
      22500,
    ),
    item(
      "wire",
      "Basic wiring",
      "बिजली वायरिंग",
      "Electrical",
      inside,
      "ft²",
      "Σ enclosed room area",
      68,
    ),
  ].filter((t) => t.quantity > 0);
}
export const designValue = (d: Pick<Row<"design">, "prices">) =>
  sum(d.prices, line);
export type ReviewData = {
  name: string;
  model: Building;
  finish: number;
  rooms: Record<string, number>;
  revision: number;
  progress: number;
  estimate?: number;
  paid?: number;
  status: string;
};
export const inspections = [
  [
    "Foundation",
    "नींव",
    "Engineer review recorded",
    "इंजीनियर की समीक्षा दर्ज",
    "Inspection record attached",
    "जाँच रिकॉर्ड संलग्न",
  ],
  [
    "Waterproofing",
    "वॉटरप्रूफिंग",
    "Test report received",
    "टेस्ट रिपोर्ट मिली",
    "Leak repairs verified",
    "रिसाव की मरम्मत जाँची",
  ],
  [
    "Electrical",
    "बिजली",
    "Electrician sign-off",
    "इलेक्ट्रीशियन की पुष्टि",
    "Safety report received",
    "सुरक्षा रिपोर्ट मिली",
  ],
  [
    "Finishes",
    "फ़िनिशिंग",
    "Snags checked",
    "कमियाँ जाँचीं",
    "Client review recorded",
    "ग्राहक की समीक्षा दर्ज",
  ],
  [
    "Handover",
    "घर सौंपना",
    "Keys delivered",
    "चाबी दी",
    "Bills & warranties handed over",
    "बिल और वारंटी दी",
    "Open issues reviewed",
    "बाकी कमियाँ देखीं",
    "Final account checked",
    "अंतिम हिसाब जाँचा",
  ],
];
