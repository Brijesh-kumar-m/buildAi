import { useState } from "react";
import {
  MessageCircle,
  Download,
  Wallet,
  Truck,
  ChevronDown,
} from "lucide-react";
import {
  accounts,
  remaining,
  indiaNumber,
  updateText,
} from "../domain/accounts";
import {
  of,
  rupees as rs,
  today,
  round,
  line,
  type Row,
  type Project,
} from "../domain/model";
import { useApp } from "./ui";
import { unit } from "./FieldPads";
function RowLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="buildLine">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
export function WhatsAppUpdate({ p }: { p: Project }) {
  const { state, l, hi } = useApp();
  const client = state.clients.find((c) => c.id === p.clientId);
  const [mode, choose] = useState<"progress" | "payment">("progress"),
    [draft, edit] = useState<string>(),
    [number, change] = useState(client?.phone || ""),
    [copied, copy] = useState(false);
  const text = draft ?? updateText(p, mode, hi),
    phone = indiaNumber(number);
  const msg = updateText(p, "payment", hi);
  return (
    <details className="panel shareUpdate">
      <summary>
        <MessageCircle size={19} />
        {l("WhatsApp update", "ग्राहक को WhatsApp अपडेट")}
        <ChevronDown size={16} />
      </summary>
      <div className="buildStack">
        <p>
          {l(
            "Check the recipient and message. Send it yourself in WhatsApp.",
            "नाम, नंबर और संदेश जाँच लें। भेजने के लिए WhatsApp में भेजें दबाएँ।",
          )}
        </p>
        <div className="shareTypes">
          <button
            className="btn"
            aria-pressed={mode === "progress"}
            onClick={() => {
              choose("progress");
              edit(undefined);
              copy(false);
            }}
          >
            {l("Work update", "काम की जानकारी")}
          </button>
          {msg && (
            <button
              className="btn"
              aria-pressed={mode === "payment"}
              onClick={() => {
                choose("payment");
                edit(undefined);
                copy(false);
              }}
            >
              {l("Payment reminder", "पेमेंट की याद")}
            </button>
          )}
        </div>
        <label className="field">
          {client?.name} · {l("WhatsApp number", "WhatsApp नंबर")}
          <input
            type="tel"
            value={number}
            onChange={(e) => change(e.target.value)}
            maxLength={20}
          />
        </label>
        <label className="field">
          {l("Message", "संदेश")}
          <textarea
            maxLength={900}
            rows={5}
            value={text}
            onChange={(e) => {
              edit(e.target.value);
              copy(false);
            }}
          />
        </label>
        {!phone && (
          <small>
            {l(
              "Enter an Indian mobile number or copy the message.",
              "भारत का 10 अंकों का मोबाइल नंबर भरें या संदेश कॉपी करें।",
            )}
          </small>
        )}
        <div className="actions">
          {phone && text.trim() && (
            <a
              className="btn waButton"
              href={
                "https://wa.me/" + phone + "?text=" + encodeURIComponent(text)
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {l("Open WhatsApp", "WhatsApp खोलें")}
            </a>
          )}
          <button
            className="btn"
            disabled={!text.trim()}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                copy(true);
              } catch {
                alert(l("Select and copy the message.", "संदेश चुनकर कॉपी करें।"));
              }
            }}
          >
            {copied
              ? l("Copied", "कॉपी हो गया")
              : l("Copy message", "संदेश कॉपी करें")}
          </button>
        </div>
        <a
          className="textlink"
          download
          href={"/api/report/" + p.id + "?statement=1"}
        >
          <Download size={16} />{" "}
          {l("Client statement PDF", "ग्राहक का हिसाब PDF")}
        </a>
      </div>
    </details>
  );
}
export function OrderCard({ p, o }: { p: Project; o: Row<"order"> }) {
  const { l, day, hi, busy, save } = useApp();
  const material = of(p, "material").find((x) => x.id === o.materialId)!;
  const left = remaining(o),
    measure = unit(material.unit, hi);
  const [amount, Q] = useState(""),
    [paid, P] = useState("");
  const qty = Number(amount || left),
    total =
      Number.isFinite(qty) && qty <= 1e6 && qty > 0
        ? line({ quantity: qty, rate: o.rate })
        : 0;
  const upfront = paid === "" ? total : Number(paid);
  const rows = of(p, "movement").filter(
    (m) => m.orderRef === o.id || m.id === o.movementId,
  );
  return (
    <section className="panel buildCard orderCard">
      <div className="buildRow">
        <strong>
          {o.name} · {material.name}
        </strong>
        <b>{rs(line(o))}</b>
      </div>
      <p>
        {o.quantity} {measure} × {rs(o.rate)} · {l("Due", "डिलीवरी")}{" "}
        {day(o.due, true)} {o.phone && " · " + o.phone} {o.notes}
      </p>
      <div className="receiptTrack">
        <Truck size={17} />
        {l("Received", "मिला")} {round3(o.quantity - left)} {measure} ·{" "}
        {l("Remaining", "आना बाकी")} {left} {measure}
      </div>
      {o.received ? (
        <small>✓ {l("Received", "मिल गया")}</small>
      ) : (
        <form
          className="buildStack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = new FormData(form);
            if (
              !confirm(
                o.name +
                  " · " +
                  qty +
                  " " +
                  measure +
                  "\n" +
                  l("Purchase ", "खरीद ") +
                  rs(total) +
                  " · " +
                  l("Paid ", "दिए ") +
                  rs(upfront) +
                  " · " +
                  l("Due ", "उधार ") +
                  rs(round(total - upfront)) +
                  "\n" +
                  l("Save this delivery?", "डिलीवरी दर्ज करें?"),
              )
            )
              return;
            if (
              await save({
                action: "receiveOrder",
                id: o.id,
                projectId: p.id,
                data: {
                  quantity: qty,
                  date: d.get("date"),
                  paidNow: upfront,
                  reference: d.get("reference"),
                },
              })
            ) {
              Q("");
              P("");
              form.reset();
            }
          }}
        >
          <div className="buildFields">
            <label className="field">
              {l("Received now", "अभी कितना आया?") + " (" + measure + ")"}
              <input
                type="number"
                name="delivered"
                min=".001"
                max={left}
                step=".001"
                value={amount}
                onChange={(e) => {
                  Q(e.target.value);
                  P("");
                }}
                placeholder={String(left)}
              />
            </label>
            <label className="field">
              {l("Paid now ₹", "अभी कितने दिए? ₹")}
              <input
                type="number"
                min={0}
                max={total}
                step=".01"
                name="paidNow"
                placeholder={String(total)}
                value={paid}
                onChange={(e) => P(e.target.value)}
              />
            </label>
            <label className="field">
              {l("Delivery date", "आने की तारीख")}
              <input
                type="date"
                name="date"
                min={o.date}
                max={today()}
                defaultValue={today()}
                required
              />
            </label>
            <label className="field">
              {l("Bill no. (optional)", "बिल नंबर (चाहें तो)")}
              <input name="reference" maxLength={180} />
            </label>
          </div>
          <small>
            {l(
              "Blank means all remaining goods and full payment. Enter 0 for unpaid.",
              "खाली छोड़ने पर पूरा बाकी माल और पूरा भुगतान दर्ज होगा। उधार लिया हो तो दिए पैसे में 0 लिखें।",
            )}
          </small>
          <div className="buildNotice">
            {l("Purchase ", "खरीद ") +
              rs(total) +
              " · " +
              l("Supplier due ", "उधार ") +
              rs(round(total - upfront))}
          </div>
          <button
            disabled={busy || qty > left || upfront > total || qty <= 0}
            className="btn primary"
          >
            {l("Receive stock", "डिलीवरी मिली")}
          </button>
        </form>
      )}
      {!!rows.length && (
        <details>
          <summary>
            {l("Deliveries", "आई हुई डिलीवरी")} · {rows.length}
          </summary>
          {rows.map((m) => (
            <RowLine
              key={m.id}
              label={
                day(m.date, true) +
                " · " +
                m.quantity +
                " " +
                measure +
                (m.notes ? " · " + m.notes : "")
              }
              value={rs(line(m))}
            />
          ))}
        </details>
      )}
    </section>
  );
}
const round3 = (n: number) => Math.round(n * 1000) / 1000;
export function Accounts({ p }: { p: Project }) {
  const { l, day, busy, save } = useApp();
  const a = accounts(p),
    t = p.totals;
  const pair = (label: string, n: number) => (
    <RowLine label={label} value={rs(n)} />
  );
  const profit = a.profit;
  return (
    <div className="buildStack bookAccounts">
      <section className="panel buildCard">
        <h2>{l("Project accounts", "साइट का हिसाब")}</h2>
        <div className="moneySplit">
          <div>
            <small>{l("Cash balance", "हाथ में बचे")}</small>
            <strong>{rs(a.cash)}</strong>
          </div>
          <div>
            <small>{l("Still to pay", "अभी देने हैं")}</small>
            <strong>{rs(round(a.supplierDue + a.wageDue))}</strong>
          </div>
        </div>
        <div>
          {pair(l("Contract", "ठेका राशि"), p.contractValue)}
          {pair(l("Received from customer", "ग्राहक से मिले"), t.received)}
          {pair(l("Paid out", "अब तक दिए"), a.paidOut)}
          {pair(l("Still to collect", "ग्राहक से लेने हैं"), t.pending)}
          {pair(l("Suppliers due", "सप्लायर को देने हैं"), a.supplierDue)}
          {pair(l("Wages due", "लेबर को देने हैं"), a.wageDue)}
          {a.advance > 0 &&
            pair(
              l("Unadjusted labour advances", "लेबर को ज़्यादा दिए / एडवांस"),
              a.advance,
            )}
        </div>
        <small>
          {l(
            "Purchases with no payment split are treated as fully paid.",
            "जिन खरीद में दिए पैसे अलग नहीं लिखे, उनका पूरा भुगतान माना है।",
          )}
        </small>
      </section>
      <section className="panel buildCard" id="supplierDues">
        <h2>
          <Wallet size={19} /> {l("Supplier ledger", "सप्लायर का उधार")}
        </h2>
        {!a.supplierDue && (
          <p>{l("No recorded balance due.", "अभी कोई उधार बाकी नहीं है।")}</p>
        )}
        {a.bills
          .filter((x) => x.due > 0)
          .map((b) => {
            const m = b.purchase;
            return (
              <article className="supplierDue" key={m.id}>
                <div className="buildRow">
                  <strong>
                    {m.supplier} ·{" "}
                    {of(p, "material").find((r) => r.id === m.materialId)?.name}
                  </strong>
                  <b>
                    {rs(b.due)} {l("due", "बाकी")}
                  </b>
                </div>
                <p>
                  {day(m.date, true)} · {l("Bill", "बिल")} {rs(b.amount)} ·{" "}
                  {l("Paid", "दिए")} {rs(b.paid)} {m.notes && " · " + m.notes}
                </p>
                <form
                  className="buildStack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      d = new FormData(form),
                      amount = Number(d.get("payment"));
                    if (
                      !confirm(
                        m.supplier +
                          " · " +
                          rs(amount) +
                          "\n" +
                          l("Record money already paid?", "दिए हुए पैसे दर्ज करें?"),
                      )
                    )
                      return;
                    if (
                      await save({
                        action: "save",
                        kind: "supplierPay",
                        projectId: p.id,
                        data: {
                          date: d.get("date"),
                          purchaseId: m.id,
                          amount,
                          reference: d.get("reference"),
                        },
                      })
                    )
                      form.reset();
                  }}
                >
                  <div className="buildFields">
                    <label className="field">
                      {l("Amount paid ₹", "कितने दिए? ₹")}
                      <input
                        name="payment"
                        type="number"
                        max={b.due}
                        min=".01"
                        step=".01"
                        required
                      />
                    </label>
                    <label className="field">
                      {l("Date", "तारीख")}
                      <input
                        name="date"
                        type="date"
                        min={m.date}
                        max={today()}
                        defaultValue={today()}
                        required
                      />
                    </label>
                  </div>
                  <label className="field">
                    {l(
                      "Receipt / reference (optional)",
                      "रसीद या UPI नंबर (चाहें तो)",
                    )}
                    <input name="reference" maxLength={180} />
                  </label>
                  <button className="btn" disabled={busy}>
                    {l("Record supplier payment", "दिए पैसे दर्ज करें")}
                  </button>
                </form>
              </article>
            );
          })}
        <details className="supplierHistory">
          <summary>
            {l("All purchase bills and payments", "खरीद और दिए पैसों की सूची")} ·{" "}
            {a.bills.length}
          </summary>
          {a.bills.map(({ purchase: m, amount, initial, instalments, due }) => (
            <article key={m.id}>
              <strong>
                {m.supplier || "—"} · {day(m.date, true)} ·{" "}
                {of(p, "material").find((r) => r.id === m.materialId)?.name}
              </strong>
              {m.notes && <small> · {m.notes}</small>}
              {pair(l("Bill", "बिल"), amount)}
              {pair(l("Paid on delivery", "माल आने पर दिए"), initial)}
              {instalments.map((x) => (
                <RowLine
                  key={x.id}
                  label={day(x.date, true) + " · " + x.reference}
                  value={rs(x.amount)}
                />
              ))}
              {pair(l("Remaining", "बाकी"), due)}
            </article>
          ))}
        </details>
      </section>
      <section className="panel buildCard profitSheet">
        <h2>
          {a.completed
            ? l("Result from records", "दर्ज हिसाब का नतीजा")
            : l("Expected profit or loss", "कितना बचेगा?")}
        </h2>
        <div>
          {pair(
            l("Cost including earned wages", "अब तक की लागत, मज़दूरी समेत"),
            a.incurred,
          )}
          {pair(
            l("Pending orders and contracts", "बाकी ऑर्डर और ठेके"),
            a.commitments,
          )}
          {pair(l("Estimate", "खर्च का पुराना अंदाज़ा"), t.estimate)}
          {a.extra !== undefined &&
            pair(l("Other costs still ahead", "बाकी काम का अलग खर्च"), a.extra)}
          {a.total !== undefined && pair(l("Total cost", "कुल लागत"), a.total)}
          {a.need > 0 &&
            pair(
              l(
                "Cash shortfall incl. orders and contracts",
                "उधार, ठेके और ऑर्डर के लिए कम पड़ेंगे",
              ),
              a.need,
            )}
        </div>
        {profit !== undefined ? (
          <div className={"profitResult" + (profit < 0 ? " loss" : "")}>
            <b>
              {profit < 0 ? l("Loss", "नुकसान") : l("Profit", "मुनाफ़ा")} ·{" "}
              {rs(Math.abs(profit))} ({a.margin}%)
            </b>
            <small>
              {l(
                "Contract less total cost. Verify figures before settlement.",
                "ठेका राशि में से कुल लागत घटाई है। फाइनल हिसाब से पहले खर्च जाँचें।",
              )}
            </small>
          </div>
        ) : (
          <p>
            {!p.contractValue
              ? l("Enter the contract amount first.", "पहले ठेके की रकम लिखें।")
              : l(
                  "Enter the remaining cost below.",
                  "नीचे बाकी काम का खर्च लिखें।",
                )}
          </p>
        )}
        {!a.completed && (
          <form
            key={a.forecast?.id || "first"}
            className="buildStack"
            onSubmit={async (e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              await save({
                action: "save",
                kind: "forecast",
                projectId: p.id,
                data: { date: today(), remaining: Number(d.get("remaining")) },
              });
            }}
          >
            <label className="field">
              {l("Other work still to pay for ₹", "बाकी काम पर और कितने लगेंगे? ₹")}
              <input
                type="number"
                name="remaining"
                defaultValue={a.extra}
                min="0"
                step=".01"
                max={1e11}
                required
              />
            </label>
            <small>
              {l(
                "Exclude recorded costs, wages due and pending orders or contracts. Update as work advances.",
                "दर्ज खर्च, लेबर का बकाया और बाकी ऑर्डर और ठेके फिर से न जोड़ें। काम बढ़ने पर अंदाज़ा बदलें।",
              )}{" "}
              {a.forecast && day(a.forecast.date, true)}
            </small>
            <button className="btn primary" disabled={busy}>
              {l("Save estimate", "अंदाज़ा सेव करें")}
            </button>
          </form>
        )}
        <details>
          <summary>{l("Wage details", "लेबर का हिसाब देखें")}</summary>
          {a.workers.map((w) => (
            <RowLine
              key={w.name}
              label={
                w.name +
                " · " +
                l("Earned ", "बनी ") +
                rs(w.earned) +
                " · " +
                l("Paid ", "दिए ") +
                rs(w.paid)
              }
              value={rs(w.balance)}
            />
          ))}
        </details>
        <a className="btn" href={"/api/report/" + p.id + "?full=1"} download>
          <Download size={16} />
          {l("Internal project PDF", "अपनी रिपोर्ट PDF")}
        </a>
      </section>
    </div>
  );
}
