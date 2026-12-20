import { of, round, today, type Project } from "./model";
import { supplierBills } from "./accounts";
import { markSpeech, moneySpeech, stockSpeech } from "./voice";

function commandParts(text: string) {
  return text
    .split(/(?:और|फिर|;|।|\r?\n|\band\b|\bthen\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function checkCommands(p: Project, text: string) {
  const workers = of(p, "worker").filter((x) => !x.work && x.model === "Daily");
  const seen = new Set<string>();
  return commandParts(text).map((source) => {
    const invalid = (error: string) => ({ source, error, entry: undefined });
    if (
      /कल|परसों|yesterday|tomorrow|बकाया|उधार|बाकी|pending|refund|वापस|रद्द|मत |cancel|[?？]|कितन|\bnot\b/i.test(
        source,
      )
    )
      return invalid("today");
    if (
      /upi|यू\s*पी\s*आई|बैंक|ऑनलाइन|चेक|bank|online|cheque|card|paytm|phonepe|gpay/i.test(
        source,
      )
    )
      return invalid("cash");
    const mark = markSpeech(source, workers);
    const expense = /खर्च|expense|spent/i.test(source);
    const receipt = /मिले|मिला|प्राप्त|received/i.test(source);
    if (mark && !expense && !receipt && !/[\d०-९]/.test(source)) {
      if (mark.status !== "Absent" && /नही|नहीं/.test(source))
        return invalid("details");
      if (seen.has(mark.worker.id)) return invalid("duplicate");
      seen.add(mark.worker.id);
      return {
        source,
        error: "",
        entry: {
          kind: "attendance" as const,
          workerId: mark.worker.id,
          status: mark.status,
          label: mark.worker.name,
        },
      };
    }
    const amount = moneySpeech(source);
    if (
      mark ||
      expense === receipt ||
      !amount ||
      amount > 1e11 ||
      Math.abs(Math.round(amount * 100) - amount * 100) > 0.001 ||
      /नही|नहीं|बाकी|बार |times|minus/i.test(source)
    )
      return invalid("details");
    return {
      source,
      error: "",
      entry: {
        kind: expense ? ("expense" as const) : ("payment" as const),
        amount,
        label: expense ? "नकद खर्च" : "ग्राहक से नकद मिला",
      },
    };
  });
}

export function commands(p: Project, text: string) {
  const rows = checkCommands(p, text);
  if (rows.length > 8 || rows.some((x) => !x.entry)) return [];
  return rows.map((x) => x.entry!);
}
// Generate proposals only. Recompute on the server before the contractor's write.
export function proposals(p:Project,text:string){
 const lines=text.trim().split(/\s*(?:और|फिर|;|।|\band\b|\bthen\b)\s*/i);
 if(p.archived||lines.length>8||lines.some(x=>!x||/[?？]|मत |नहीं करना|रद्द|cancel|delete|remove|refund|not now/i.test(x)))return [];
 const out:{label:string;kind:"task"|"log"|"movement"|"attendance"|"payment"|"expense";value:Record<string,unknown>}[]=[];
 for(const line of lines){
   const task=line.match(/^(काम|टास्क|task|डायरी|नोट|note|diary)\s*[-:]?\s+(.{2,90})$/i);
   if(task){
     const name=task[2].trim(),job=/काम|टास्क|task/i.test(task[1]);
     if(!name)return [];
     out.push({kind:job?"task":"log",label:(job?"काम · ":"डायरी · ")+name,
       value:job?{name,stage:"Site",status:"Pending",due:""}:{name,section:"Diary",status:"Recorded",topic:"work",due:""}});
     continue;
   }
   if(/^(माल|स्टॉक|stock)\s/i.test(line)){
     const item=stockSpeech(line,of(p,"material"));
     if(!item||!["Receipt","Consumption","Return"].includes(item.type))return [];
     const {material,type,quantity,clientOwned}=item;
     out.push({kind:"movement",label:material.name+" · "+quantity+" "+material.unit+" · "+({Receipt:"आया",Consumption:"लगा",Return:"वापस"} as Record<string,string>)[type]+(clientOwned?" · ग्राहक":""),value:{materialId:material.id,type,quantity,clientOwned}});
     continue;
   }
   if(/कितन|कब|बचा|how |when |show |बताओ|बाकी|बिल|invoice|upi|bank|बैंक|कल|tomorrow|yesterday/i.test(line))return [];
   const batch=commands(p,line);
   if(batch.length!==1)return [];
   const entry=batch[0];
   if(entry.kind==="attendance"){
    if(out.some(x=>x.kind==="attendance"&&x.value.workerId===entry.workerId))return [];
    out.push({kind:"attendance",label:entry.label+" · "+entry.status,value:{workerId:entry.workerId,status:entry.status}});
   }else{
    out.push({kind:entry.kind==="payment"?"payment":"expense",label:entry.label+" · ₹"+entry.amount,value:{amount:entry.amount,method:"Cash",category:"Other"}});
   }
 }
 return out;
}
export function productivity(p: Project) {
  const workers = of(p, "worker").filter((x) => !x.work);
  const groups = [...new Set(workers.map((w) => w.group || w.role))];
  return groups.map((group) => {
    const ids = new Set(
      workers.filter((w) => (w.group || w.role) === group).map((w) => w.id),
    );
    const marks = of(p, "attendance").filter(
      (r) => ids.has(r.workerId) && r.date <= today() && r.status !== "Absent",
    );
    const days = marks.reduce(
      (n, r) => n + (r.status === "Present" ? 1 : 0.5),
      0,
    );
    const units = marks.reduce((n, r) => n + r.units, 0);
    return { group, days, units, rate: days ? units / days : 0 };
  });
}
export function gst(total: number, rate: number, interstate = false) {
  const base = round((total * 100) / (100 + rate)),
    tax = round(total - base),
    cgst = interstate ? 0 : round(tax / 2);
  return {
    base,
    cgst,
    sgst: interstate ? 0 : round(tax - cgst),
    igst: interstate ? tax : 0,
  };
}
export function ledger(p: Project) {
  const bills = supplierBills(p);
  const lines = [
    ...of(p, "payment").map((r) => ({
      date: r.date,
      label: r.reference || r.method,
      value: r.amount,
    })),
    ...of(p, "supplierPay").map((r) => ({
      date: r.date,
      label: r.reference || "सप्लायर",
      value: -r.amount,
    })),
    ...p.totals.costs.map((c) => ({
      date: c.date,
      label: c.category,
      value: -(bills.find((b) => b.purchase.id === c.id)?.initial ?? c.amount),
    })),
  ]
    .filter((x) => x.value !== 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  let balance = 0;
  return lines.map((r) => ({
    ...r,
    balance: (balance = round(balance + r.value)),
  }));
}
export function reconcile(p: Project, raw: string) {
  const book = ledger(p);
  const lines = raw.trim().split(/\r?\n/).filter(Boolean);
  const keys = lines.map((s) =>
    s
      .trim()
      .split(/[,\t]/)
      .map((v) => v.trim()),
  );
  return keys.map(([date, amount, ref, ...extra]) => {
    const value = Number(amount);
    if (
      extra.length ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !/^[-+]?\d+(\.\d{1,2})?$/.test(amount) ||
      !value
    )
      return "फ़ॉर्मेट जाँचें";
    const matches = book.filter(
      (x) => x.date === date && x.value === value && (!ref || ref === x.label),
    );
    if (!matches.length) return "नहीं मिला";
    if (
      matches.length !== 1 ||
      keys.filter(
        ([d, a, r]) =>
          d === date && Number(a) === value && (!r || r === matches[0].label),
      ).length !== 1
    )
      return "एक जैसे लेनदेन जाँचें";
    return "संभावित मिलान · " + matches[0].label;
  });
}

// One pair per posting, including split sales taxes and supplier credit.
export function journal(p: Project) {
  const rows: {
    date: string;
    debit: string;
    credit: string;
    amount: number;
  }[] = [];
  const add = (date: string, debit: string, credit: string, amount: number) => {
    if (amount > 0) rows.push({ date, debit, credit, amount });
  };
  const cash = "नकद और बैंक",
    client = "ग्राहक",
    wages = "लेबर देना है";
  for (const r of of(p, "invoice")) {
    const tax = gst(r.amount, r.gst ?? 0, r.interstate);
    add(r.date, client, "काम के बिल", tax.base);
    for (const k of ["cgst", "sgst", "igst"] as const)
      add(r.date, client, k.toUpperCase(), tax[k]);
  }
  for (const r of of(p, "payment")) add(r.date, cash, client, r.amount);
  for (const r of of(p, "expense")) add(r.date, r.category, cash, r.amount);
  for (const b of supplierBills(p)) {
    const supplier = "सप्लायर · " + b.purchase.supplier;
    add(b.purchase.date, "सामान", cash, b.initial);
    add(b.purchase.date, "सामान", supplier, round(b.amount - b.initial));
    for (const r of b.instalments) add(r.date, supplier, cash, r.amount);
  }
  for (const w of of(p, "worker")) {
    const account = wages + " · " + w.name;
    if (w.model === "Contract" && !w.work) add(w.date, "लेबर", account, w.rate);
    for (const a of of(p, "attendance").filter(
      (a) =>
        a.workerId === w.id && a.status !== "Absent" && w.model !== "Contract",
    )) {
      add(
        a.date,
        "लेबर",
        account,
        round(
          w.rate *
            (w.model === "Daily"
              ? a.status === "Present"
                ? 1
                : 0.5
              : a.units),
        ),
      );
    }
    for (const r of of(p, "wage").filter((x) => x.workerId === w.id)) {
      if (r.type === "Work approved") add(r.date, "लेबर", account, r.amount);
      else
        add(r.date, account, r.type === "Deduction" ? "लेबर" : cash, r.amount);
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}
