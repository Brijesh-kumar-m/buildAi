import { accounts, remaining } from "./accounts";
import {
  line,
  of,
  openTask,
  payroll,
  today,
  rupees as rs,
  sum,
  type Project,
} from "./model";
// A local nearest-example classifier. Only the selected intent can reach a read-only calculation.
const samples = {
  risk: "risk|risks|risks today|site risks|alerts|delay|delayed work|साइट की चेतावनी|देरी|क्या दिक्कत है|जाँच बाकी|जोखिम",
  orders:
    "order|orders|delivery|supplier|supplier order|purchase orders|सप्लायर|डिलीवरी|ऑर्डर",
  profit: "मुनाफ़ा|मुनाफा|कितना बचेगा|नुकसान|profit|profit margin|munafa",
  supplierDue:
    "सप्लायर का उधार|सप्लायर को कितना देना है|supplier dues|supplier balance|udhar|उधार",
  cash: "cash|cash flow|cash balance|नकद शेष|हाथ में कितना पैसा है|कैश|कैश बैलेंस",
  stock:
    "stock|remaining stock|kitna cement remaining hai|cement balance|kitna saman bacha|सामान कितना बचा है|स्टॉक|सीमेंट कितना बचा है|materials|inventory|मटेरियल|material stock|site ka material",
  payments:
    "payment pending|पेमेंट|बाकी पेमेंट|कितनी पेमेंट बाकी है|kitni payment baki hai|client ka kitna payment pending hai|payment received|बकाया|कितना भुगतान बाकी है|भुगतान|कितने पैसे मिले|received|balance|क्लाइंट से कितना लेना है",
  expense:
    "expenses|expense summary|spent|cost so far|kharcha|is month kitna kharcha hua|कितना खर्च हुआ|खर्चा|खर्च|इस महीने का खर्च",
  task: "काम|काम बाकी है|tasks|today tasks|pending tasks|कल का काम|आज के काम|kal ka site work kya hai|aaj ka kaam|schedule|काम की लिस्ट",
  progress:
    "progress|साइट प्रोग्रेस|site progress|site par kitna kaam hua|kitna kaam hua|कितना काम हुआ|कितना बना|project progress|प्रगति|कितना काम पूरा हुआ|stage",
  estimate:
    "boq|estimate|estimate explanation|estimated cost|लागत|अनुमान|एस्टीमेट|अंदाज़ा|budget|बजट",
  requirements:
    "requirements|plot|rooms|bedrooms|size|ज़रूरतें|जरूरत|कमरे|प्लॉट|कितने कमरे|dimensions|फ्लोर|requirement summary",
  labour:
    "labour|lebar|labor|labour attendance|aaj ki lebar|लेबर की हाज़िरी|साइट पर लेबर|मज़दूर|wages|attendance|workers|हाज़िरी|मजदूर|मज़दूरी|हाजिरी|लेबर|mazdoor",
  wages:
    "लेबर का हिसाब|लेबर की पेमेंट|लेबर का कितना बाकी है|मज़दूरी कितनी बाकी है|labour dues|labour payment|lebar ka hisab|lebar payment|labor payment|labour ka kitna baki hai",
  summary:
    "site|साइट|साइट का हाल|site ka haal|summary|overview|project summary|सारांश|पूरी जानकारी|प्रोजेक्ट की जानकारी|project details",
};
function vector(s: string) {
  const tokens = s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M} ]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const v = new Set<string>();
  for (const word of tokens) {
    v.add(word);
    v.add("=" + word);
    const w = " " + word + " ";
    for (let i = 0; i < w.length - 2; i++) v.add(w.slice(i, i + 3));
  }
  return v;
}
const training = Object.entries(samples).flatMap(([intent, list]) =>
  list.split("|").map((s) => ({ intent, v: vector(s) })),
);
function classify(q: string) {
  const words = vector(q);
  let label = "",
    score = 0.38;
  for (const { intent, v } of training) {
    const similarity =
      [...v].filter((x) => words.has(x)).length /
      Math.sqrt(v.size * words.size);
    if (similarity > score) {
      score = similarity;
      label = intent;
    }
  }
  return label;
}
export function answer(p: Project, question: string, hi: boolean) {
  const l = (a: string, b: string) => (hi ? b : a),
    q = question.toLowerCase().replace(p.name.toLowerCase(), "").trim(),
    t = p.totals;
  const missing = l(
    "No matching record in this project.",
    "इस प्रोजेक्ट में इसकी जानकारी दर्ज नहीं है।",
  );
  const named = of(p, "material").filter((m) =>
    q.includes(m.name.toLowerCase()),
  );
  const intent = classify(q) || (named.length ? "stock" : "");
  const month = /month|mahine|महीन/.test(q);
  const money =
    l("Received ", "मिले ") +
    rs(t.received) +
    (p.contractValue
      ? " · " + l("Balance ", "बाकी ") + rs(t.pending)
      : l(" · Contract amount not entered", " · ठेका राशि दर्ज नहीं है"));
  const stage = l("Progress ", "साइट प्रोग्रेस ") + t.progress + "% · " + t.stage;
  switch (intent) {
    case "risk": {
      const messages = [
        ...of(p, "task")
          .filter((x) => openTask(x) && x.due && x.due < today())
          .map((r) => l("Delayed", "देर") + " · " + r.name),
        ...of(p, "log")
          .filter((x) => x.status === "Open" || x.status === "Fixed")
          .map((r) => l("Check", "जाँच") + " · " + r.name),
        ...t.stock
          .filter((x) => x.low)
          .map(
            (x) =>
              l("Low stock", "स्टॉक कम") +
              " · " +
              of(p, "material").find((m) => m.id === x.id)?.name,
          ),
      ];
      if (p.budget && p.budget < t.spent)
        messages.push(
          l("Over budget ", "बजट से अधिक ") + rs(t.spent - p.budget),
        );
      return (
        messages.join("\n") ||
        l(
          "No flags in the current records.",
          "दर्ज रिकॉर्ड में अभी कोई चेतावनी नहीं है।",
        )
      );
    }
    case "orders":
      return (
        of(p, "order")
          .filter((o) => !o.received)
          .map(
            (o) =>
              o.name +
              " · " +
              remaining(o) +
              " × " +
              rs(o.rate) +
              " = " +
              rs(line({ quantity: remaining(o), rate: o.rate })) +
              " · " +
              o.due,
          )
          .join("\n") || l("No open orders.", "कोई ऑर्डर बाकी नहीं है।")
      );
    case "profit": {
      const a = accounts(p);
      return a.profit === undefined
        ? l(
            "Enter the contract and estimate remaining costs under Site book → Accounts.",
            "ठेका राशि और साइट डायरी → हिसाब में बाकी खर्च भरें।",
          )
        : l(
            a.completed
              ? "Recorded profit or loss "
              : "Expected profit or loss ",
            a.completed ? "दर्ज मुनाफ़ा या नुकसान " : "अनुमानित मुनाफ़ा या नुकसान ",
          ) + rs(a.profit);
    }
    case "supplierDue":
      return (
        l("Supplier dues ", "सप्लायर को देने हैं ") + rs(accounts(p).supplierDue)
      );
    case "cash":
      return (
        l("Cash balance ", "कैश बैलेंस ") +
        rs(accounts(p).cash) +
        l(" · Unpaid obligations excluded", " · बाकी देनदारी शामिल नहीं")
      );
    case "stock": {
      let list = named.length ? named : of(p, "material");
      for (const pattern of [
        /cement|सीमेंट/,
        /steel|सरिया/,
        /brick|ईंट/,
        /sand|रेत/,
      ])
        if (pattern.test(q))
          list = list.filter((m) => pattern.test(m.name.toLowerCase()));
      return (
        list
          .map(
            (m) =>
              m.name +
              " · " +
              t.stock.find((x) => x.id === m.id)?.left +
              " " +
              m.unit,
          )
          .join("\n") || missing
      );
    }
    case "payments":
      return money;
    case "progress":
      return of(p, "progress").length ||
        of(p, "task").length ||
        p.status === "Completed"
        ? stage
        : missing;
    case "expense": {
      const costs = t.costs.filter(
        (x) => !month || x.date.startsWith(today().slice(0, 7)),
      );
      return costs.length
        ? (month ? l("This month", "इस महीने") : l("Expenses", "खर्च")) +
            " · " +
            rs(sum(costs, (x) => x.amount)) +
            "\n" +
            [...new Set(costs.map((x) => x.category))]
              .map(
                (cat) =>
                  cat +
                  " · " +
                  rs(
                    sum(
                      costs.filter((x) => x.category === cat),
                      (x) => x.amount,
                    ),
                  ),
              )
              .join("\n")
        : missing;
    }
    case "task": {
      const date = /kal|tomorrow|कल/.test(q)
        ? today(1)
        : /आज|today|aaj/.test(q)
          ? today()
          : "";
      return (
        of(p, "task")
          .filter((x) => openTask(x) && (!date || x.due === date))
          .map((x) => x.name + " · " + (x.due || x.stage))
          .join("\n") || missing
      );
    }
    case "wages":
      return (
        of(p, "worker")
          .map((w) => {
            const pay = payroll(p, w);
            return (
              w.name +
              " · " +
              l("Earned ", "मज़दूरी ") +
              rs(pay.earned) +
              " · " +
              l("Paid ", "दिए ") +
              rs(pay.paid) +
              " · " +
              (pay.balance < 0 ? l("Advance ", "एडवांस ") : l("Due ", "बाकी ")) +
              rs(Math.abs(pay.balance))
            );
          })
          .join("\n") || missing
      );
    case "labour":
      return (
        of(p, "worker")
          .map((w) => {
            const status = of(p, "attendance").find(
              (a) => a.workerId === w.id && a.date === today(),
            )?.status;
            const label = status
              ? hi
                ? {
                    Present: "हाज़िर",
                    Absent: "गैरहाज़िर",
                    "Half day": "आधा दिन",
                  }[status]
                : status
              : l("Unmarked today", "आज हाज़िरी नहीं लगी");
            return w.name + " · " + label;
          })
          .join("\n") || missing
      );
    case "requirements":
      return [
        p.width + " × " + p.length + " " + p.unit,
        p.floors + l(" floors", " मंज़िल"),
        p.bedrooms + l(" bedrooms", " बेडरूम"),
        p.bathrooms + l(" bathrooms", " बाथरूम"),
        ...p.features,
        p.preferences,
      ]
        .filter(Boolean)
        .join(" · ");
    case "estimate":
      return (
        (p.budget ? l("Budget ", "बजट ") + rs(p.budget) + "\n" : "") +
        (of(p, "boq").length
          ? "BOQ " +
            rs(t.sub) +
            " − " +
            rs(t.discount) +
            l(" discount + ", " छूट + ") +
            rs(t.taxes) +
            l(" tax = ", " टैक्स = ") +
            rs(t.estimate)
          : missing)
      );
    case "summary":
      return [
        stage,
        money,
        l("Recorded expenses ", "दर्ज खर्च ") + rs(t.spent),
        l("Open tasks ", "बाकी काम ") + of(p, "task").filter(openTask).length,
      ].join("\n");
    default:
      return l(
        "Try asking about progress, stock, payments, expenses, tasks, or the BOQ.",
        "साइट प्रोग्रेस, लेबर, मटेरियल, पेमेंट या खर्च के बारे में पूछें।",
      );
  }
}
