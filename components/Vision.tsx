import { useState } from "react";
import { toFile } from "../domain/photo";
import { teamRequest } from "../domain/team";
type Result = {
  summary: string;
  amount: number | null;
  stage: string | null;
  unavailable?: boolean;
};
export function Vision({
  file,
  projectId,
  bill,
  apply,
}: {
  file: File;
  projectId: string;
  bill: boolean;
  apply: (r: Result) => void;
}) {
  const [result, set] = useState<Result>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <div className="full buildStack">
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          if (
            !confirm(
              "क्या इस फ़ोटो को जाँच के लिए Google Gemini पर भेजने की अनुमति है? निजी जानकारी पहले छिपा लें।",
            )
          )
            return;
          wait(true);
          fail("");
          set(undefined);
          try {
            const r = await teamRequest<Result>("vision", {
              projectId,
              kind: bill ? "bill" : "site",
              image: (await toFile(file)).data,
              consent: true,
            });
            if (r.unavailable)
              fail("डेमो में बंद है। निजी सर्वर पर Gemini की सेटिंग चाहिए।");
            else set(r);
          } catch {
            fail("फ़ोटो पढ़ी नहीं गई। जानकारी खुद भरें।");
          } finally {
            wait(false);
          }
        }}
      >
        {busy
          ? "जाँच चल रही है…"
          : bill
            ? "AI से हाथ का लिखा बिल पढ़ें"
            : "AI से फ़ोटो में काम पहचानें"}
      </button>
      {error && <small role="status">{error}</small>}
      {result && (
        <>
          <p>
            {result.stage} {result.summary}{" "}
            {result.amount && "₹" + result.amount}
          </p>
          <small>अनुमान है। रकम और काम खुद जाँचें।</small>
          <button
            type="button"
            className="btn"
            onClick={() => {
              apply(result);
              set(undefined);
            }}
          >
            फ़ॉर्म में भरें
          </button>
        </>
      )}
    </div>
  );
}
