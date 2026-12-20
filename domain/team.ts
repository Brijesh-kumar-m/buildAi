export async function teamRequest<T>(
  path: string,
  body: object = {},
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-buildai": "1" },
    body: JSON.stringify(body),
  });
  const out = await r.json();
  if (!r.ok) throw Error(out.error);
  return out;
}
export const teamMessage = (err: unknown) =>
  (
    ({
      CLOUD: "डेटा नहीं मिला। इंटरनेट जाँचें और सेव करने से पहले ताज़ा करें।",
      AUTH: "लॉगिन या साइट की पहुँच जाँचें।",
      LOGIN: "लॉगिन या पासवर्ड जाँचें। पहला पासवर्ड 24 घंटे चलता है।",
      NEW_PASSWORD: "नीचे अपना नया पासवर्ड बनाएँ।",
      CONFLICT: "साइट पर बदलाव हुआ है। ताज़ा जानकारी लेकर दोबारा कोशिश करें।",
      MARKED: "आज की हाज़िरी पहले दर्ज हो चुकी है।",
      DUPLICATE: "यह नाम पहले से है।",
      STOCK: "इतना सामान बाकी नहीं है।",
      DEPENDENCY: "पहले पिछला काम पूरा कराएँ।",
      PLAN: "पहले नक्शे की सभी बताई गई कमियाँ ठीक करें।",
      FILE: "फ़ोटो 6 MB तक या हस्ताक्षर वाली PDF 3 MB तक चुनें।",
      WAIT: "एक मिनट रुककर कोशिश करें।",
      INVALID: "भरी हुई जानकारी जाँचें।",
    }) as Record<string, string>
  )[(err as Error).message] || "सेव नहीं हुआ। इंटरनेट और जानकारी जाँचें।";
