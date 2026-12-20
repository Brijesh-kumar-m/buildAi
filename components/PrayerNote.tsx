import { hindiLevel } from "../domain/plan";
import {
  directions,
  prayerChecks,
  prayerGap,
  type Building,
} from "../domain/plan";
import { prayerDirection } from "../domain/vastu";

export function PrayerNote({ model, hi }: { model: Building; hi: boolean }) {
  const l = (a: string, b: string) => (hi ? b : a);
  return (
    <>
      {prayerChecks(model).map(({ room, floor, near, stacked, gap }) => {
        const dir = prayerDirection(model.brief, room);
        const label = dir
          ? hi
            ? [
                "",
                "उत्तर",
                "उत्तर-पूर्व",
                "पूर्व",
                "दक्षिण-पूर्व",
                "दक्षिण",
                "दक्षिण-पश्चिम",
                "पश्चिम",
                "उत्तर-पश्चिम",
              ][directions.indexOf(dir)]
            : dir
          : undefined;
        const warn = near || stacked;
        return (
          <div
            className="prayerNote"
            data-warning={warn}
            key={floor + "-" + room.id}
          >
            <strong>
              {l("Pooja room", "पूजा घर")}
              {floor > 0 ? " · " + l("Floor " + floor, hindiLevel(floor)) : ""}
              {label ? " · " + label : ""}
            </strong>
            {near && (
              <span>
                {l(
                  "Move the bathroom at least " + prayerGap + " ft away.",
                  "बाथरूम कम से कम " + prayerGap + " फुट दूर रखें।",
                )}
              </span>
            )}
            {stacked && (
              <span>
                {l(
                  "Move the bathroom above or below this room.",
                  "पूजा घर के ठीक ऊपर या नीचे से बाथरूम हटाएँ।",
                )}
              </span>
            )}
            {!warn && (
              <span>
                {gap !== undefined
                  ? l(
                      "Nearest bathroom on this floor is " +
                        Math.floor(gap * 10 + 1e-8) / 10 +
                        " ft away.",
                      "इस मंज़िल पर सबसे पास का बाथरूम " +
                        Math.floor(gap * 10 + 1e-8) / 10 +
                        " फुट दूर है।",
                    )
                  : l("No bathroom on this floor.", "इस मंज़िल पर बाथरूम नहीं है।")}
                {model.floors.length > 1
                  ? " " +
                    l(
                      "None directly above or below.",
                      "ठीक ऊपर या नीचे भी नहीं है।",
                    )
                  : ""}
              </span>
            )}
            {model.brief.road === "Unspecified" && (
              <span>
                {l(
                  "Set the road direction to check north-east.",
                  "उत्तर-पूर्व देखने के लिए सड़क की दिशा चुनें।",
                )}
              </span>
            )}
            {model.brief.road !== "Unspecified" && dir !== "North East" && (
              <span>
                {l(
                  "Outside the preferred north-east sector.",
                  "यह उत्तर-पूर्व में नहीं है।",
                )}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
