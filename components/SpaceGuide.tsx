import { hindiLevel } from "../domain/plan";
import { useMemo } from "react";
import { Lightbulb, ChevronDown, PackagePlus } from "lucide-react";
import { useApp } from "./ui";
import { type Building, fmt, openings, area } from "../domain/plan";
import { wallParts } from "../domain/walls";
import { candidates } from "../domain/layout";
export const compact = (m: Building) =>
  m.floors.some((f) => f.some((r) => r.flow));
function stats(m: Building, floor: number) {
  const list = m.floors[floor];
  return {
    passage: fmt(
      list.reduce((n, r) => n + (r.type === "Passage" ? r.w * r.h : 0), 0),
    ),
    walls: fmt(
      wallParts(m, floor).reduce(
        (n, w) => n + (w.kind === "solid" && !w.outside ? w.length : 0),
        0,
      ),
    ),
    inside: fmt(area(list)),
    beds: list.filter((r) => r.type === "Bedroom").length,
  };
}
export function SpaceGuide({
  model,
  options,
  floor,
  start,
}: {
  model: Building;
  options: Building[];
  floor: number;
  start: (m: Building, options: Building[]) => void;
}) {
  const { l } = useApp();
  const b = model.brief,
    rooms = model.floors[floor];
  const { result } = openings(b, rooms, floor);
  const dining = rooms.find((r) => r.type === "Dining");
  const study = rooms.find((r) => r.type === "Study");
  const kitchen = rooms.find((r) => r.type === "Kitchen");
  const store = rooms.find((r) => r.type === "Store");
  const withStore = useMemo(
    () =>
      b.store
        ? []
        : candidates({ ...b, store: true }).filter((m) =>
            m.floors[0].some((r) => r.type === "Store"),
          ),
    [b],
  );
  const plans = options.filter((m) => m.floors[floor]);
  const comparison = plans.find(
    (m) => JSON.stringify(m.floors) !== JSON.stringify(model.floors),
  );
  const here = stats(model, floor);
  const difference = comparison
    ? fmt(stats(comparison, floor).passage - here.passage)
    : 0;
  const open = rooms.some((r) => result.get(r.id)?.door?.open);
  const alternate = plans.find((m) => stats(m, floor).passage < here.passage);
  const pitch =
    difference > 0
      ? l(
          difference +
            " ft² less dedicated passage than the other option. Keep a clear path through the shared space.",
          "दूसरे नक्शे के मुकाबले अलग गलियारे में " +
            difference +
            " वर्ग फुट कम लगते हैं। चलने का रास्ता खुला रखें।",
        )
      : alternate
        ? l(
            "Try " +
              "AB"[plans.indexOf(alternate)] +
              " for less space in corridors.",
            "छोटे गलियारे के लिए " + "AB"[plans.indexOf(alternate)] + " देखें।",
          )
        : open
          ? l(
              "Use furniture to define zones instead of adding partitions.",
              "खुली जगह में फ़र्नीचर से हिस्से अलग करें।",
            )
          : l(
              "See where storage and daylight can fit.",
              "स्टोरेज और रोशनी के सुझाव देखें।",
            );
  const bath = rooms.find(
    (r) =>
      r.type === "Bath" && result.get(r.id)?.door?.to === dining?.id && dining,
  );
  return (
    <details className="spaceGuide">
      <summary>
        <Lightbulb size={18} />
        <strong>{l("Space tips", "सुझाव")}</strong>
        <span>{pitch}</span>
        <ChevronDown size={16} />
      </summary>
      <div className="spaceBody">
        <strong>
          {l("This floor", "इस मंज़िल पर")} ·{" "}
          {floor ? l("Floor " + floor, hindiLevel(floor)) : l("Ground", "नीचे की मंज़िल")}
        </strong>
        <table>
          <thead>
            <tr>
              <th>{l("Plan", "नक्शा")}</th>
              <th>{l("Bedrooms", "बेडरूम")}</th>
              <th>{l("Indoor", "अंदर")} ft²</th>
              <th>{l("Passage", "गलियारा")} ft²</th>
              <th>{l("Partitions", "दीवारें")} ft</th>
            </tr>
          </thead>
          <tbody>
            {[
              model,
              ...plans.filter(
                (o) =>
                  o.variant !== model.variant ||
                  JSON.stringify(o.floors) !== JSON.stringify(model.floors),
              ),
            ].map((m, i) => {
              const row = stats(m, floor);
              return (
                <tr key={i}>
                  <th>{i ? "AB"[plans.indexOf(m)] : l("Current", "अभी")}</th>
                  <td>{row.beds}</td>
                  <td>{row.inside}</td>
                  <td>{row.passage}</td>
                  <td>{row.walls}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <small>
          {l(
            "Passage counts separate corridors only. Shared walkways still need space. Partition lengths exclude openings.",
            "गलियारे में सिर्फ़ अलग रास्ता गिना है। साझा जगह में भी चलने की जगह चाहिए। दीवारों की लंबाई में दरवाज़े और खिड़कियाँ शामिल नहीं हैं।",
          )}
        </small>
        <ul>
          {dining && (
            <li>
              {dining.w < 12
                ? l(
                    "A compact four-seat table reduces the furniture footprint. Keep a side free for walking.",
                    "चार कुर्सियों वाली छोटी मेज़ रखें और एक तरफ़ चलने का रास्ता खुला छोड़ें।",
                  )
                : dining.w >= 13.5
                  ? l(
                      "A six-seat table can work in the " +
                        dining.w +
                        " ft width. Aim for 3 ft clear behind the chairs on the main route.",
                      dining.w +
                        " फुट चौड़ी खाने की जगह में छह कुर्सियों वाली मेज़ रख सकते हैं। मुख्य रास्ते में कुर्सियों के पीछे करीब 3 फुट खाली रखने की कोशिश करें।",
                    )
                  : l(
                      "Try a folding table or wall bench to keep the main path open.",
                      "रास्ता खुला रखने के लिए फोल्डिंग मेज़ या दीवार के साथ बेंच रखें।",
                    )}
            </li>
          )}
          {bath && (
            <li>
              {l(
                "The bath opens to dining. Consider a short privacy screen without blocking access.",
                "बाथरूम खाने की जगह में खुलता है। रास्ता खुला रखते हुए दरवाज़े के पास छोटी जाली लगाएँ।",
              )}
            </li>
          )}
          {study && (
            <li>
              {l(
                "Use a wall desk in the " +
                  study.w +
                  " × " +
                  study.h +
                  " ft study and fit shelves above it. Keep window and door swings free.",
                study.w +
                  " × " +
                  study.h +
                  " फुट के पढ़ाई वाले कमरे में दीवार से सटी मेज़ और ऊपर शेल्फ़ रखें। खिड़की और दरवाज़े खुलने की जगह छोड़ें।",
              )}
            </li>
          )}
          {kitchen && (
            <li>
              {kitchen.flow
                ? l(
                    "Vent cooking fumes directly outdoors. For more privacy, try an enclosed kitchen.",
                    "खुली रसोई का धुआँ सीधे बाहर निकालें। ज़्यादा निजता के लिए अलग रसोई वाला विकल्प देखें।",
                  )
                : l(
                    "Try a sliding kitchen door to save swing space. Keep the exhaust clear.",
                    "रसोई में स्लाइडिंग दरवाज़े से जगह बच सकती है। एग्ज़ॉस्ट खुला रखें।",
                  )}
            </li>
          )}
          {!!(rooms.some((r) => r.type === "Stairs") && !store) && (
            <li>
              {l(
                "Consider drawers below the stairs after checking headroom and structure.",
                "सीढ़ी के नीचे ऊँचाई और ढाँचा जाँचकर दराज़ बनवा सकते हैं।",
              )}
            </li>
          )}
          {(!b.left || !b.right || !b.rear) && (
            <li>
              {l(
                "A boundary has zero setback. Verify legal window openings, ventilation and required clearances on site.",
                "एक तरफ़ खाली जगह नहीं छोड़ी है। साइट पर खिड़कियों की अनुमति, हवा और ज़रूरी दूरी जाँचें।",
              )}
            </li>
          )}
        </ul>
        {!floor && !store && withStore.length > 0 ? (
          <button
            className="btn"
            onClick={() =>
              start(
                withStore.find((m) => m.variant === model.variant) ??
                  withStore[0],
                withStore,
              )
            }
          >
            <PackagePlus size={16} />
            {l("Generate with a store", "स्टोर वाला नक्शा बनाएँ")}
          </button>
        ) : null}
      </div>
    </details>
  );
}
