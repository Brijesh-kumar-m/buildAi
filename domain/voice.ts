import type { Worker, Material, Mark, StockEntry } from "./diary";
const digits: Record<string, string> = {};
for (const [
  i,
  word,
] of "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस"
  .split(" ")
  .entries())
  digits[word] = String(i);
for (const [
  i,
  word,
] of "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"
  .split(" ")
  .entries())
  digits[word] = String(i);
Object.assign(digits, {
  पांच: "5",
  छ: "6",
  छः: "6",
  पन्द्रह: "15",
  पच्चीस: "25",
  तीस: "30",
  चालीस: "40",
  पचास: "50",
  साठ: "60",
  सत्तर: "70",
  अस्सी: "80",
  नब्बे: "90",
  सौ: "100",
});
const aliases: Record<string, string> = {
  सीमेंट: "cement",
  सीमेन्ट: "cement",
  सरिया: "steel",
  लोहा: "iron",
  बालू: "sand",
  रेत: "sand",
  ईंट: "bricks",
  ईंटें: "bricks",
  गिट्टी: "gravel",
  रमेश: "ramesh",
  कुमार: "kumar",
  राजू: "raju",
  राम: "ram",
  मोहन: "mohan",
  सुरेश: "suresh",
  अमित: "amit",
  सिंह: "singh",
  मनोज: "manoj",
  लाल: "lal",
  मीना: "meena",
};
function clean(s: string) {
  return s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/[^\p{L}\p{M}\d.]+/gu, " ")
    .trim()
    .split(/\s+/)
    .map((w) => (Object.hasOwn(aliases, w) ? aliases[w] : w))
    .join(" ");
}
function match<T extends { name: string }>(s: string, options: T[]) {
  const has = (w: string) => (" " + s + " ").includes(" " + w + " ");
  const full = options.filter((x) => has(clean(x.name)));
  const matches = full.length
    ? full
    : options.filter((x) => has(clean(x.name).split(" ")[0]));
  return matches.length === 1 ? matches[0] : undefined;
}
export function markSpeech(text: string, workers: Worker[]): Mark | undefined {
  const s = clean(text),
    worker = match(s, workers);
  const status =
    /गैरहाजिर|गैरहाज़िर|छुट्टी|नहीं आया|नहीं आई|अनुपस्थित|absent|नदारद|नहीं आए/.test(s)
      ? "Absent"
      : /आध|half|aadha|aadhi/.test(s)
        ? "Half day"
        : /हाजिर|हाज़िर|पूरी|पूरा|present|full|हाजरी|हाज़िरी|आया|आई|आए|hazir/.test(
              s,
            )
          ? "Present"
          : undefined;
  if (!worker || !status) return;
  return { worker, status, units: 0 };
}
export function stockSpeech(
  text: string,
  materials: Material[],
): StockEntry | undefined {
  const s = clean(text),
    material = match(s, materials);
  if (!material) return;
  const kinds: StockEntry["type"][] = [];
  if (/खरीद|purchase|bought|kharid/.test(s)) kinds.push("Purchase");
  if (/लग[ाीे]|इस्तेमाल|खपत|खर्च|used|consumed|laga|lagi/.test(s))
    kinds.push("Consumption");
  if (/वापस|return/.test(s)) kinds.push("Return");
  if (!kinds.length && /आया|आई|आए|मिला|मिली|received|arrived|aayi|aaya/.test(s))
    kinds.push("Receipt");
  if (
    kinds.length !== 1 ||
    /नहीं|नही|मत | not | नहीं |minus|माइनस|आधा|साढ़े|पौने|सवा/.test(s) ||
    /-\s*[0-9०-९]/.test(text)
  )
    return;
  const type = kinds[0];
  const words = s
    .split(" ")
    .map((w) => (Object.hasOwn(digits, w) ? digits[w] : w));
  const values = words.filter((w) => /^\d+(?:\.\d+)?\.?$/.test(w)).map(Number);
  if (!values[0] || values.length > (type === "Purchase" ? 2 : 1)) return;
  if (
    type === "Purchase" &&
    values.length === 2 &&
    !/रेट|दर|rate|प्रति|हर |के हिसाब/.test(s)
  )
    return;
  return {
    material,
    type,
    quantity: values[0],
    rate: values[1] || 0,
    clientOwned: /ग्राहक|मालिक|customer|client/.test(s),
    supplier: "",
    notes: "",
  };
}
export function moneySpeech(text: string) {
  const s = clean(text);
  if (/[-−]|नहीं|आधा|साढ़े|पौने|सवा|\bminus\b|माइनस/i.test(text)) return;
  // Never merge separate amounts or malformed groupings into a larger amount.
  for (const value of text.match(/[0-9०-९]+(?:,[0-9०-९]+)+/g) ?? []) {
    if(!/^[0-9०-९]{1,3}(?:,[0-9०-९]{2})*,[0-9०-९]{3}$/.test(value) &&
       !/^[0-9०-९]{1,3}(?:,[0-9०-९]{3})+$/.test(value)) return;
  }
  const units: Record<string, number> = {
    सौ: 100,
    hundred: 100,
    हजार: 1000,
    हज़ार: 1000,
    thousand: 1000,
    लाख: 100000,
    lakh: 100000,
  };
  let total = 0,
    pending: number | undefined,
    previous = Infinity;
  for (const w of s.replace(/\.$/, "").split(" ")) {
    if (Object.hasOwn(units, w)) {
      const scale = units[w];
      if (scale >= previous || pending === 0 ||
          (pending === undefined && (total || scale !== 100 || !/^(सौ|hundred)( |$)/.test(s)))) return;
      total += (pending ?? 1) * scale;
      previous = scale;
      pending = undefined;
      continue;
    }
    const token = Object.hasOwn(digits, w) ? digits[w] : w;
    if (!/^\d+(?:\.\d+)?$/.test(token)) {
      if (/\d|करोड़|करोड|crore|million|डेढ़|ढाई|सवा|पौने|साढ़े/.test(token)) return;
      continue;
    }
    if (pending !== undefined || Number(token) >= previous) return;
    pending = Number(token);
  }
  const amount = total + (pending ?? 0);
  return amount > 0 ? amount : undefined;
}
