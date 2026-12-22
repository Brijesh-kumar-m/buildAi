import { hindiLevel } from "../domain/plan";
import { finalChecks } from "../domain/release";
import { riseAt } from "../domain/walls";
import PlanDrawing from "../components/PlanDrawing";
import type { crewView } from "../server/db";
import type { FormEvent } from "react";
export default function EngineerDrawings({
  s,
  busy,
  submit,
}: {
  s: ReturnType<typeof crewView>;
  busy: boolean;
  submit: (op: string, e?: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <>
      {" "}
      {!s.drawings.length ? (
        <section className="panel crewFields">
          <h2>
            {s.samplePlan
              ? "नमूना नक्शा · सिर्फ़ देखने के लिए"
              : "नक्शा अभी सेव नहीं हुआ है"}
          </h2>
          {s.samplePlan && (
            <strong>
              डेमो · {s.samplePlan.brief.width} × {s.samplePlan.brief.depth} फुट ·
              इस पर मंज़ूरी नहीं दे सकते।
            </strong>
          )}
          <p>
            ठेकेदार से कहें कि डैशबोर्ड में “{s.site}” खोलें और 2D नक्शा → सेव करें → नक्शा सेव
            करें दबाएँ। फिर यहाँ ताज़ा करें।
          </p>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => submit("view")}
          >
            {busy ? "देख रहे हैं…" : "सेव किया नक्शा देखें"}
          </button>
          {s.samplePlan?.floors.map((_, i) => (
            <div key={i}>
              <b>नमूना · {hindiLevel(i)}</b>
              <PlanDrawing model={s.samplePlan!} floor={i} hi />
            </div>
          ))}
        </section>
      ) : (
        s.drawings.map((d) => {
          const checks = finalChecks(d.model);
          const released = s.currentRelease === d.id;
          return (
            <section className="panel crewFields" key={d.id}>
              <form
                className="crewFields"
                onSubmit={(e) => submit("review", e)}
              >
                <h2>
                  {d.name}
                  {d.kind === "design" ? " · v" + d.revision : ""}
                  {d.chosen && " · ग्राहक की पसंद"}
                  {released && (
                    <p className="releaseState">
                      {s.demo ? "डेमो · " : ""}निर्माण की अंतिम मंज़ूरी दर्ज है
                    </p>
                  )}
                </h2>
                {d.model.floors.map((_, i) => (
                  <div key={i}>
                    <b>
                      {hindiLevel(i)} · {riseAt(d.model, i)} फुट
                    </b>
                    <PlanDrawing model={d.model} floor={i} hi />
                  </div>
                ))}
                {d.last && (
                  <b>
                    पिछला फ़ैसला · {d.last === "Approved" ? "मंज़ूर" : "बदलाव चाहिए"}
                  </b>
                )}
                <input type="hidden" name="drawing" value={d.id} />
                <label>
                  शुरुआती राय
                  <select name="decision">
                    <option value="Changes">
                      {released ? "मंज़ूरी वापस लें और बदलाव माँगें" : "बदलाव चाहिए"}
                    </option>
                    {!released && (
                      <option value="Approved">प्रस्ताव ठीक है</option>
                    )}
                  </select>
                </label>
                <label>
                  जाँच में क्या मिला?
                  <textarea
                    required
                    name="notes"
                    minLength={3}
                    maxLength={450}
                  />
                </label>
                <small>
                  यह आंतरिक राय है। सरकारी अनुमति और स्ट्रक्चर की जाँच अलग हैं।
                </small>
                <button className="btn primary" disabled={busy}>
                  {released ? "मंज़ूरी वापस लें" : "राय दर्ज करें"}
                </button>
              </form>
              {!released && (
                <details className="finalReview">
                  <summary>निर्माण की अंतिम मंज़ूरी</summary>
                  {s.demo && <p>डेमो में केवल नमूना जानकारी और नमूना PDF डालें।</p>}
                  {checks.blocked.length ? (
                    <>
                      <b>पहले ये बदलाव करवाएँ</b>
                      <ul>
                        {checks.blocked.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <form
                      className="crewFields"
                      key={s.version}
                      onSubmit={(e) => submit("release", e)}
                    >
                      <input type="hidden" name="drawing" value={d.id} />
                      <input type="hidden" name="revision" value={d.revision} />
                      <input type="hidden" name="decision" value="Approved" />
                      <p>
                        {d.model.brief.site?.rules.authority} ·{" "}
                        {d.model.brief.site?.rules.source} ·{" "}
                        {d.model.brief.site?.rules.date}
                      </p>
                      {checks.pending.length > 0 && (
                        <strong>
                          इनकी जाँच ऐप में नहीं हुई है। हस्ताक्षर वाली रिपोर्ट में पुष्टि करें
                          या लागू न होने का कारण दें। {checks.pending.join(" · ")}
                        </strong>
                      )}
                      <label>
                        इंजीनियर का पंजीकरण नंबर
                        <input
                          required
                          minLength={3}
                          maxLength={90}
                          name="registration"
                        />
                      </label>
                      <label>
                        हस्ताक्षर वाली ड्रॉइंग का नंबर और वर्ज़न
                        <input
                          required
                          minLength={3}
                          maxLength={120}
                          name="drawingRef"
                        />
                      </label>
                      <label>
                        स्थानीय अनुमति का नंबर या छूट का आधार
                        <input
                          required
                          minLength={3}
                          maxLength={160}
                          name="permit"
                        />
                      </label>
                      <label>
                        जाँच की रिपोर्ट और शर्तें
                        <textarea
                          required
                          name="notes"
                          minLength={3}
                          maxLength={450}
                        />
                      </label>
                      <label>
                        हस्ताक्षर वाली ड्रॉइंग और रिपोर्ट · एक PDF, 3 MB तक
                        <input
                          name="photo"
                          type="file"
                          required
                          accept="application/pdf"
                        />
                      </label>
                      {Object.entries({
                        measured: "साइट के माप, सीमा और ऊँचाई मिलाई।",
                        structure: "नींव, ढाँचा, सीढ़ी और छत की ड्रॉइंग जाँची।",
                        services: "पानी, निकासी और बिजली की योजना जाँची।",
                        local: "स्थानीय नियम, अनुमति और बाकी जाँचों की पुष्टि की।",
                        signed:
                          "मैं नियुक्त इंजीनियर हूँ। मैंने इसी वर्ज़न के कागज़ पर हस्ताक्षर किए हैं।",
                      }).map(([name, label]) => (
                        <label key={name} className="attest">
                          <input
                            required
                            type="checkbox"
                            name={name}
                            value="yes"
                          />
                          {label}
                        </label>
                      ))}
                      <small>
                        ऐप पूरी जाँच और हस्ताक्षर का रिकॉर्ड रखता है। पंजीकरण, अनुमति या
                        हस्ताक्षर की असलियत की जाँच अलग से करें।
                      </small>
                      <button className="btn primary" disabled={busy}>
                        अंतिम मंज़ूरी दर्ज करें
                      </button>
                    </form>
                  )}
                </details>
              )}
            </section>
          );
        })
      )}{" "}
    </>
  );
}
