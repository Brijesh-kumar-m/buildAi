import { useState } from "react";
import {
  of,
  today,
  rupees as rs,
  payroll,
  type Project,
} from "../domain/model";
import { usage, warehouse } from "../domain/inventory";
import { useApp } from "./ui";
import { Warehouse, HardHat } from "lucide-react";

export function InventoryTools({ p }: { p: Project }) {
  const { l, v, busy, state, save } = useApp();
  const [id, pick] = useState(""),
    [type, set] = useState("To warehouse"),
    [msg, show] = useState("");
  const list = of(p, "material"),
    m = list.find((m) => m.id === id) ?? list[0];
  if (!m) return null;
  const { left, waste, week, days } = usage(p, m.id),
    stock = warehouse(state.projects, m),
    unit = " " + v(m.unit),
    loss = type === "Wastage";
  return (
    <details className="timeAdvice transferBox mt inventoryTools">
      <summary>
        <Warehouse size={18} />
        {l("Warehouse, waste & supply", "गोदाम, बर्बादी और अगली ज़रूरत")}
      </summary>
      <form
        className="buildStack"
        onChange={() => show("")}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form),
            quantity = Number(f.get("quantity"));
          if (
            !confirm(
              p.name +
                " · " +
                m.name +
                "\n" +
                v(type) +
                " · " +
                quantity +
                unit +
                "?",
            )
          )
            return;
          if (
            await save({
              projectId: p.id,
              action: loss ? "save" : "storeMove",
              kind: "movement",
              data: {
                date: today(),
                materialId: m.id,
                type,
                quantity,
                notes: f.get("notes"),
                own: f.has("own"),
              },
            })
          ) {
            form.reset();
            show("✓ " + m.name + " · " + v(type) + " " + quantity + unit);
          }
        }}
      >
        <label className="field">
          {l("Material", "सामान")}
          <select value={m.id} onChange={(e) => pick(e.target.value)}>
            {list.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <b>
          {l("Site", "साइट")} {left + unit} · {l("Warehouse", "गोदाम")}{" "}
          {stock + unit}
        </b>
        <small>
          {l("Waste so far", "अब तक बर्बाद")} {waste + unit} ·{" "}
          {l("Used in 7 days", "7 दिन में खपत")} {week + unit}
        </small>
        <small>
          {days === null
            ? l(
                "Log usage for a 7-day estimate.",
                "खपत लिखने पर अगले 7 दिन का अंदाज़ा मिलेगा।",
              )
            : l(
                "At this pace, full days left ",
                "ऐसे ही काम चला तो पूरे दिन चलेंगे ",
              ) +
              days +
              l(" · Short next week ", " · अगले 7 दिन में कमी ") +
              Math.max(0, Math.round((week - left) * 1000) / 1000) +
              unit}
        </small>
        <div className="buildFields" key={m.id}>
          <label className="field">
            {l("Action", "क्या करना है?")}
            <select
              name="operation"
              value={type}
              onChange={(e) => set(e.target.value)}
            >
              <option value="To warehouse">
                {l("Send to warehouse", "गोदाम भेजें")}
              </option>
              <option value="From warehouse">
                {l("Bring to site", "गोदाम से लाएँ")}
              </option>
              <option value="Wastage">{l("Record waste", "बर्बादी लिखें")}</option>
            </select>
          </label>
          <label className="field">
            {l("Quantity", "मात्रा") + unit}
            <input
              name="quantity"
              required
              type="number"
              step=".001"
              min=".001"
              max={type === "From warehouse" ? stock : left}
            />
          </label>
        </div>
        <label className="field">
          {loss ? l("Reason", "कैसे बर्बाद हुआ?") : l("Note", "पर्ची या नोट")}
          <input required={loss} name="notes" maxLength={500} />
        </label>
        {!loss && (
          <>
            <small>
              {l(
                "Match name and unit across sites. Cost stays at the buying site.",
                "सभी साइट पर सामान का नाम और माप एक जैसा रखें। खर्च खरीद वाली साइट पर रहेगा।",
              )}
            </small>
            <label className="supplyCheck">
              <input key={m.id + type} type="checkbox" name="own" required />
              {l("I own this stock.", "यह मेरा सामान है।")}
            </label>
          </>
        )}
        <button className="btn primary" disabled={busy}>
          {l("Update stock", "स्टॉक दर्ज करें")}
        </button>
        {msg && <b role="status">{msg}</b>}
      </form>
    </details>
  );
}

export function Trades({ p }: { p: Project }) {
  const { l, v, busy, save, open } = useApp();
  return (
    <details className="timeAdvice transferBox mt tradeDesk">
      <summary>
        <HardHat size={18} />
        {l("Subcontracts", "छोटे ठेकेदार का हिसाब")}
      </summary>
      <form
        className="buildStack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          if (
            await save({
              projectId: p.id,
              action: "save",
              kind: "worker",
              data: {
                name: f.get("name"),
                work: f.get("work"),
                rate: Number(f.get("rate")),
                role: "Subcontractor",
                model: "Contract",
                date: today(),
              },
            })
          )
            form.reset();
        }}
      >
        <div className="buildFields">
          <label className="field">
            {l("Contractor", "ठेकेदार का नाम")}
            <input name="name" required pattern=".*\S.*" maxLength={100} />
          </label>
          <label className="field">
            {l("Work", "क्या काम दिया?")}
            <input name="work" required pattern=".*\S.*" maxLength={100} />
          </label>
        </div>
        <label className="field">
          {l("Agreed total ₹", "कुल ठेका ₹")}
          <input name="rate" type="number" min=".01" step=".01" required />
        </label>
        <button className="btn primary" disabled={busy}>
          {l("Add subcontract", "ठेका जोड़ें")}
        </button>
      </form>
      <small>
        {l(
          "Approve only the new work. Record payments separately.",
          "जितना नया काम हुआ, उतनी ही रकम मंज़ूर करें। दिए हुए पैसे अलग लिखें।",
        )}
      </small>
      {of(p, "worker")
        .filter((w) => w.work)
        .map((w) => {
          const t = payroll(p, w);
          return (
            <section key={w.id} className="panel pad buildStack mt">
              <strong>
                {w.name} · {w.work} · {rs(w.rate)}
              </strong>
              <span>
                {l("Approved ", "मंज़ूर ") + rs(t.approved)} ·{" "}
                {l("Work left ", "काम बाकी ") + rs(t.remainingContract)}
              </span>
              <span>
                {l("Paid ", "दिया ") + rs(t.paid)} ·{" "}
                {l("Deducted ", "कटौती ") + rs(t.deductions)}
              </span>
              <b>
                {(t.balance < 0
                  ? l("Advance ", "एडवांस ")
                  : l("Due ", "देना बाकी ")) + rs(Math.abs(t.balance))}
              </b>
              <button
                className="btn"
                onClick={() => open({ type: "wage", p, refId: w.id })}
              >
                {l("Record work or payment", "काम या पैसे लिखें")}
              </button>
              <details>
                <summary>{l("History", "पुराना हिसाब")}</summary>
                {of(p, "wage")
                  .filter((r) => r.workerId === w.id)
                  .map((r) => (
                    <p key={r.id}>
                      {r.date} · {v(r.type)} {rs(r.amount)} {r.notes}
                    </p>
                  ))}
              </details>
            </section>
          );
        })}
    </details>
  );
}
