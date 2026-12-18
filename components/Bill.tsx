import { useState } from "react";
import { ScanLine } from "lucide-react";
import { toFile } from "../domain/photo";
import { of, line, rupees as rs, today, type Project } from "../domain/model";
import { useApp } from "./ui";
type Result = {
  amount?: number;
  reviewAmount?: boolean;
  date: string;
  reference: string;
  confidence: number;
};
export function Bill({
  file,
  p,
  apply,
}: {
  file: File;
  p: Project;
  apply: (r: Result) => void;
}) {
  const { l } = useApp(),
    [hindi, choose] = useState(false),
    [result, set] = useState<Result>(),
    [state, change] = useState("");
  const duplicate =
    result &&
    result.amount &&
    result.date &&
    (of(p, "expense").some(
      (e) => e.amount === result.amount && e.date === result.date,
    ) ||
      of(p, "movement").some(
        (m) =>
          m.type === "Purchase" &&
          line(m) === result.amount &&
          m.date === result.date,
      ));
  return (
    <section className="full scanBill buildStack">
      <label className="field">
        {l("Printed bill language", "बिल की भाषा")}
        <select
          name="billLanguage"
          disabled={state === "busy"}
          value={hindi ? "hin" : "eng"}
          onChange={(e) => {
            choose(e.target.value === "hin");
            set(undefined);
            change("");
          }}
        >
          <option value="eng">{l("English", "अंग्रेज़ी")}</option>
          <option value="hin">{l("Hindi or mixed", "हिंदी या मिली-जुली")}</option>
        </select>
      </label>
      <button
        type="button"
        className="btn"
        disabled={state === "busy"}
        onClick={async () => {
          change("busy");
          set(undefined);
          try {
            const img = await toFile(file);
            const res = await fetch("/api/scan", {
              method: "POST",
              headers: { "x-buildai": "1", "content-type": "application/json" },
              body: JSON.stringify({ data: img.data, hindi }),
            });
            if (!res.ok) throw Error();
            const data = await res.json();
            if (
              !data.amount &&
              !data.date &&
              !data.reference &&
              !data.reviewAmount
            )
              throw Error();
            set(data);
            change("ready");
          } catch {
            change("failed");
          }
        }}
      >
        <ScanLine size={18} />
        {state === "busy"
          ? l("Reading…", "पढ़ रहे हैं…")
          : l("Read bill photo", "बिल की फ़ोटो पढ़ें")}
      </button>
      <small>
        {l(
          "Printed bills only. Read locally on this server. Check all numbers.",
          "छपा बिल इस सर्वर पर पढ़ा जाएगा। सारे अंक खुद जाँचें।",
        )}
      </small>
      {state === "failed" && (
        <p role="alert">
          {l(
            "Could not read the bill. Enter it by hand.",
            "बिल पढ़ नहीं पाए। जानकारी खुद भरें।",
          )}
        </p>
      )}
      {result && (
        <>
          <strong>
            {[result.reference, result.date, result.amount && rs(result.amount)]
              .filter(Boolean)
              .join(" · ")}
          </strong>
          <small>
            {l("Average text recognition score", "लिखावट पढ़ने का औसत स्कोर")}{" "}
            {result.confidence}/100 ·{" "}
            {l("Values can be wrong.", "अंक गलत हो सकते हैं।")}
          </small>
          {result.reviewAmount && (
            <p role="alert">
              {l(
                "Could not confirm the amount. Check the bill and enter it yourself.",
                "रकम साफ़ नहीं पढ़ी गई। बिल देखकर रकम खुद भरें।",
              )}
            </p>
          )}
          {!!duplicate && (
            <p role="alert">
              {l(
                "Same date and amount already recorded. Check for a duplicate before saving.",
                "इसी तारीख और रकम की एंट्री पहले से है। एक बिल दो बार न जोड़ें।",
              )}
            </p>
          )}
          {result.date > today() && (
            <p role="alert">
              {l("Future date ignored.", "आगे की तारीख नहीं जोड़ी गई।")}
            </p>
          )}
          {(result.date || result.reference || result.amount) && (
            <button
              className="btn"
              type="button"
              disabled={state === "filled"}
              onClick={() => {
                apply(result);
                change("filled");
              }}
            >
              {state === "filled"
                ? l("Check the fields before saving", "सेव करने से पहले जाँचें")
                : l("Fill in for review", "जाँचने के लिए भरें")}
            </button>
          )}
        </>
      )}
    </section>
  );
}
