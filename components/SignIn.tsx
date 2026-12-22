import type { State } from "../domain/model";
import { Logo, useApp } from "./ui";
export async function api(path: string, body?: object) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json", "X-BuildAI": "1" },
        }
      : { cache: "no-store" },
  );
  const res = await r.json();
  if (!r.ok) throw Error(res.error);
  return res as {
    state?: State;
    answer?: string;
    code?: string;
    id?: string;
    demo?: boolean;
    registration?: boolean;
    setup?: boolean;
  };
}
export function AuthForm({ demo = false }: { demo?: boolean }) {
  const { l, modal, open, auth, busy, canRegister, needsSetup } = useApp();
  const register = modal?.type === "register",
    recover = modal?.type === "recover";
  const action = register ? "register" : recover ? "recover" : "login";
  const title = register
    ? l("Create account", "अपना खाता बनाएँ")
    : recover
      ? l("Reset password", "पासवर्ड बदलें")
      : l("Sign in", "लॉग इन करें");
  return (
    <form
      className="login"
      onSubmit={(e) => {
        e.preventDefault();
        auth(action, Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <Logo />
      <h2>{title}</h2>
      {needsSetup && canRegister && !recover && (
        <div className="crewHelp">
          {register ? (
            l(
              "Use the one-time code from your hosting settings.",
              "अपनी होस्टिंग की सेटिंग से पहली बार का सेटअप कोड लें।",
            )
          ) : (
            <button
              type="button"
              className="textlink"
              onClick={() => open({ type: "register" })}
            >
              {l(
                "First time? Create the contractor account",
                "पहली बार यहाँ से ठेकेदार का खाता बनाएँ",
              )}
            </button>
          )}
        </div>
      )}
      {!register && !recover && (
        <a href="/customer" className="textlink">
          {l("Customer sign-in", "अपने घर का काम देखने के लिए ग्राहक लॉगिन")}
        </a>
      )}
      {register && (
        <>
          <label className="field">
            {l("Your name", "आपका नाम")}
            <input required name="name" />
          </label>
          <label className="field">
            {l("Business name", "फर्म का नाम (कारोबार का नाम)")}
            <input
              name="org"
              required
              placeholder={l(
                "Example: Manohar Babu Construction",
                "जैसे मनोहर बाबू कंस्ट्रक्शन",
              )}
            />
          </label>
          {needsSetup && (
            <label className="field">
              {l("One-time setup code", "पहली बार का सेटअप कोड")}
              <input
                type="password"
                name="setup"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={l("Paste the setup code", "यहाँ सेटअप कोड पेस्ट करें")}
                autoComplete="off"
                required
                minLength={24}
                maxLength={512}
              />
              <small>
                {l(
                  "Paste the code or the full BUILDAI_SETUP_CODE=… line.",
                  "सिर्फ़ कोड या BUILDAI_SETUP_CODE= से शुरू होने वाली पूरी लाइन डालें।",
                )}
              </small>
            </label>
          )}
        </>
      )}
      <label className="field">
        {l("Email", "ईमेल")}
        <input type="email" required name="email" autoComplete="email" />
      </label>
      {recover && (
        <label className="field">
          {l("Recovery code", "रिकवरी कोड")}
          <input name="recovery" required />
        </label>
      )}
      <label className="field">
        {recover ? l("New password", "नया पासवर्ड") : l("Password", "पासवर्ड")}
        <input
          required
          type="password"
          autoComplete={
            register || recover ? "new-password" : "current-password"
          }
          name="password"
          minLength={10}
          placeholder={l("At least 10 characters", "कम से कम 10 अक्षर")}
        />
      </label>
      {register && (
        <small>
          {l(
            "Opens a clean workspace without any demo records.",
            "नया खाता खाली होगा। डेमो का डेटा इसमें नहीं आएगा।",
          )}
        </small>
      )}
      <button className="btn primary" disabled={busy}>
        {title}
      </button>
      <div className="between">
        {(canRegister || register || recover) && (
          <button
            className="textlink"
            type="button"
            onClick={() =>
              open({ type: register || recover ? "login" : "register" })
            }
          >
            {register || recover
              ? l("Sign in", "लॉग इन")
              : l("Create account", "खाता बनाएँ")}
          </button>
        )}
        {!recover && !register && (
          <button
            className="textlink"
            type="button"
            onClick={() => open({ type: "recover" })}
          >
            {l("Forgot password?", "पासवर्ड भूल गए?")}
          </button>
        )}
      </div>
      {demo && (
        <button
          className="btn"
          type="button"
          disabled={busy}
          onClick={() => auth("demo")}
        >
          {l("Explore demo", "डेमो देखें")}
        </button>
      )}
    </form>
  );
}
