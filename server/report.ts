import { accounts } from "../domain/accounts";
import PDFDocument from "pdfkit";
import { join } from "node:path";
import {
  of,
  line,
  rupees as rs,
  sum,
  today,
  type Project,
  type State,
} from "../domain/model";
export function report(
  state: State,
  p: Project,
  full: boolean,
  statement = false,
  handover = false,
) {
  const d = new PDFDocument({
    size: "A4",
    margin: 38,
    info: { Title: p.name + " · BuildAI" },
  });
  const pieces: Buffer[] = [];
  const out = new Promise<Buffer>((resolve, reject) => {
    d.on("data", (b) => pieces.push(b));
    d.on("end", () => resolve(Buffer.concat(pieces)));
    d.on("error", reject);
  });
  d.registerFont("latin", join(process.cwd(), "fonts/NotoSans-Regular.ttf"));
  d.registerFont(
    "hi",
    join(process.cwd(), "fonts/NotoSansDevanagari-Regular.ttf"),
  );
  const font = (s: string) => (/[\u0900-\u097f]/.test(s) ? "hi" : "latin");
  let y = 38;
  const txt = (
    s: string,
    x: number,
    w: number,
    size = 10,
    align: "left" | "right" = "left",
    color = "#232932",
  ) => {
    d.font(font(s))
      .fontSize(size)
      .fillColor(color)
      .text(s, x, y, { width: w, align });
  };
  const space = (n: number) => {
    if (y + n > 778) {
      d.addPage();
      y = 45;
    }
  };
  function row(cells: string[], widths: number[], highlight = false) {
    const height = Math.max(
      26,
      ...cells.map(
        (s, i) =>
          d
            .font(font(s))
            .fontSize(10)
            .heightOfString(s, { width: widths[i] - 14 }) + 12,
      ),
    );
    space(height);
    if (highlight) d.rect(38, y, 519, height).fill("#fff0e2");
    let x = 38;
    y += 6;
    cells.forEach((s, i) => {
      txt(
        s,
        x + 7,
        widths[i] - 14,
        10,
        i === cells.length - 1 ? "right" : "left",
      );
      x += widths[i];
    });
    y += height - 6;
    d.moveTo(38, y).lineTo(557, y).strokeColor("#e5e7eb").stroke();
  }
  const pair = (a: string, b: string, high = false) =>
    row([a, b], [285, 234], high);
  txt("BuildAI", 38, 140, 22, "left", "#db581a");
  txt(today(), 350, 204, 11, "right");
  y += 47;
  txt(
    handover
      ? "Handover checklist"
      : statement
        ? "Client statement"
        : full
          ? "Project report"
          : "Estimate & Bill of Quantities",
    38,
    515,
    20,
  );
  y += 43;
  pair("Contractor", state.user.org);
  pair("Project", p.name);
  pair("Client", state.clients.find((x) => x.id === p.clientId)?.name || "");
  pair(
    "Plot",
    p.width +
      " × " +
      p.length +
      " " +
      p.unit +
      "   /   " +
      p.floors +
      " floor(s)",
  );
  const t = p.totals;
  if (handover) {
    const records = of(p, "log").filter((r) => r.section !== "Diary");
    const pending = of(p, "task").filter(
      (r) => r.status !== "Completed" && r.status !== "Skipped",
    );
    pair("Reported progress", t.progress + "%");
    pair("Tasks still open", String(pending.length), true);
    for (const task of pending) pair(task.name, task.status + " " + task.due);
    pair("Checks recorded", String(records.length), true);
    for (const r of records) {
      pair(r.name + " / " + r.date, r.status, true);
      for (const check of r.checks) pair("Checked", check);
    }
    pair(
      "Note",
      "Review open items with the owner and engineer. This is not a completion certificate.",
    );
    pair("Owner / date", "____________________________");
    pair("Contractor / date", "____________________________");
  } else if (statement) {
    pair("Agreed contract", rs(p.contractValue));
    pair("Payments received", rs(t.received));
    pair("Contract balance", p.contractValue ? rs(t.pending) : "Not set", true);
    if (p.contractValue && t.received > p.contractValue)
      pair("Excess received", rs(t.received - p.contractValue));
    pair("Date / payment method", "Amount", true);
    for (const r of of(p, "payment"))
      pair(r.date + " · " + r.method, rs(r.amount));
    pair("Project progress", t.progress + "%");
    pair("Note", "Contract balance is not a payment demand.");
  } else if (full) {
    pair("Current stage", t.stage + "  ·  " + t.progress + "%", true);
    pair("Contract value", rs(p.contractValue));
    pair("Payments received", rs(t.received));
    pair("Balance on contract", rs(t.pending));
    pair("Actual expenses", rs(t.spent));
    pair("Estimated cost", rs(t.estimate));
    const a = accounts(p);
    pair("Cash paid out", rs(a.paidOut));
    pair("Cash balance", rs(a.cash));
    pair("Supplier balance", rs(a.supplierDue));
    pair("Wages due", rs(a.wageDue));
    pair("Unadjusted advances", rs(a.advance));
    pair("Cost including earned wages", rs(a.incurred));
    pair("Pending orders and contracts", rs(a.commitments));
    pair(
      "Other future cost",
      a.extra === undefined ? "Not estimated" : rs(a.extra),
    );
    pair(
      a.completed ? "Recorded profit / loss" : "Projected profit / loss",
      a.profit === undefined
        ? "Not calculated"
        : rs(a.profit) + "  (" + a.margin + "%)",
      true,
    );
    pair("Supplier / date", "Bill · paid · due", true);
    for (const b of a.bills)
      pair(
        b.purchase.supplier + " · " + b.purchase.date,
        [b.amount, b.paid, b.due].map((n) => rs(n)).join(" / "),
      );

    pair("Worker", "Earned / paid / balance", true);
    for (const w of a.workers)
      pair(w.name, [w.earned, w.paid, w.balance].map((n) => rs(n)).join(" / "));
    pair("Material", "Remaining stock", true);
    of(p, "material").forEach((m) =>
      pair(m.name, t.stock.find((s) => s.id === m.id)!.left + " " + m.unit),
    );
    pair("Task", "Status / due date", true);
    of(p, "task").forEach((r) => pair(r.name, r.status + "  " + r.due));
    pair("Payments", "Received", true);
    of(p, "payment").forEach((r) =>
      pair(r.date + "  " + r.milestone, rs(r.amount)),
    );
    pair("Expenses", "Amount", true);
    t.costs.forEach((r) => pair(r.date + "  " + r.category, rs(r.amount)));
  } else {
    const items = of(p, "boq"),
      widths = [208, 67, 54, 83, 107];
    row(["Description", "Quantity", "Unit", "Rate", "Amount"], widths, true);
    for (const cat of new Set(items.map((i) => i.category))) {
      const lines = items.filter((x) => x.category === cat);
      lines.forEach((x) =>
        row(
          [x.name, String(x.quantity), x.unit, rs(x.rate), rs(line(x))],
          widths,
        ),
      );
      pair(cat + " subtotal", rs(sum(lines, line)), true);
    }
    y += 12;
    pair("Subtotal", rs(t.sub));
    pair("Discount", rs(t.discount));
    pair("Tax (" + t.tax + "%)", rs(t.taxes));
    pair("Total estimate", rs(t.estimate), true);
    if (items.some((x) => !x.approved))
      pair("Status", "Draft · items pending review");
  }
  space(50);
  y += 22;
  txt("BuildAI   /   " + today(), 38, 500, 9, "left", "#646970");
  d.end();
  return out;
}
