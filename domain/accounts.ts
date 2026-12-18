import { of, payroll, line, sum, round, type Project, type Row } from "./model";

export function remaining(o: Row<"order">) {
  return o.received
    ? 0
    : (Math.round(o.quantity * 1000) -
        Math.round((o.receivedQty ?? 0) * 1000)) /
        1000;
}
export function supplierBills(p: Project) {
  const payments = of(p, "supplierPay");
  return of(p, "movement")
    .filter((m) => m.type === "Purchase" && !m.clientOwned)
    .map((m) => {
      const amount = line(m);
      const instalments = payments.filter((x) => x.purchaseId === m.id);
      // Older purchases were recorded as paid in full.
      const initial = m.paidNow ?? amount;
      const paid = round(initial + sum(instalments, (x) => x.amount));
      return {
        purchase: m,
        amount,
        initial,
        instalments,
        paid,
        due: round(amount - paid),
      };
    });
}
export function accounts(p: Project) {
  const t = p.totals,
    bills = supplierBills(p);
  const supplierDue = sum(bills, (b) => b.due);
  const workers = of(p, "worker").map((w) => ({
    ...payroll(p, w),
    name: w.name,
  }));
  const wageDue = sum(workers, (w) => Math.max(0, w.balance));
  const advance = sum(workers, (w) => Math.max(0, -w.balance));
  const commitments = round(
    sum(workers, (w) => w.remainingContract) +
      sum(of(p, "order"), (o) =>
        line({ quantity: remaining(o), rate: o.rate }),
      ),
  );
  const paidOut = round(t.spent - supplierDue);
  const cash = round(t.received - paidOut);
  // Replace cash paid to workers (including advances) with earned wages.
  const incurred = round(t.spent + wageDue - advance);
  const forecast = of(p, "forecast")[0];
  const completed = p.status === "Completed" && !commitments;
  const extra = completed ? 0 : forecast?.remaining;
  const total =
    extra === undefined ? undefined : round(incurred + commitments + extra);
  const profit =
    total !== undefined && p.contractValue > 0
      ? round(p.contractValue - total)
      : undefined;
  const margin =
    profit === undefined ? undefined : round((100 * profit) / p.contractValue);
  const need = Math.max(
    0,
    round(
      supplierDue +
        wageDue +
        commitments -
        sum(workers, (w) =>
          Math.min(w.remainingContract, Math.max(0, -w.balance)),
        ) -
        cash,
    ),
  );
  return {
    bills,
    supplierDue,
    wageDue,
    advance,
    workers,
    commitments,
    paidOut,
    cash,
    incurred,
    forecast,
    extra,
    completed,
    total,
    profit,
    margin,
    need,
  };
}
export function indiaNumber(phone: string) {
  const s = phone.replace(/[\s()+-]/g, "");
  const match = s.match(/^(?:91|0)?([6-9]\d{9})$/);
  return match ? "91" + match[1] : "";
}
export function updateText(
  p: Project,
  mode: "progress" | "payment",
  hi: boolean,
) {
  const money = (n: number) =>
    "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const name = p.name;
  if (mode === "payment") {
    if (!p.contractValue || !p.totals.pending) return "";
    return hi
      ? "नमस्ते जी, " +
          name +
          " के लिए तय रकम " +
          money(p.contractValue) +
          " है। " +
          money(p.totals.received) +
          " मिल गए हैं। ठेके की बाकी रकम " +
          money(p.totals.pending) +
          " है। अगली किस्त की तारीख बता दें। धन्यवाद।"
      : "Hello, for " +
          name +
          " the contract is " +
          money(p.contractValue) +
          ". Received " +
          money(p.totals.received) +
          ". Contract balance " +
          money(p.totals.pending) +
          ". Please confirm the next instalment date. Thank you.";
  }
  return hi
    ? "नमस्ते जी, " +
        name +
        " का काम करीब " +
        p.totals.progress +
        "% पूरा हुआ है। कोई सवाल हो तो बताइए। धन्यवाद।"
    : "Hello, work on " +
        name +
        " is approximately " +
        p.totals.progress +
        "% complete. Please let me know if you have any questions. Thank you.";
}
