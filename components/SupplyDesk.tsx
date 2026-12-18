import { useState } from "react";
import { ArrowRightLeft, Store } from "lucide-react";
import { type Project, of, today, rupees, sum } from "../domain/model";
import { supplierBills } from "../domain/accounts";
import { useApp } from "./ui";

export function Transfer({ p }: { p: Project }) {
  const { l, v, busy, save, state } = useApp();
  const [mat, pick] = useState(""),
    [dest, set] = useState(""),
    [message, show] = useState("");
  const targets = state.projects.filter(
    (s) => s.id !== p.id && !s.archived && s.status !== "Cancelled",
  );
  if (!targets.length) return null;
  const materials = of(p, "material");
  const current = materials.find((m) => m.id === mat) ?? materials[0];
  if (!current) return null;
  const count = p.totals.stock.find((s) => s.id === current.id)?.left ?? 0;
  const to = targets.find((t) => t.id === dest);
  const other =
    to &&
    of(to, "material").find(
      (m) => m.name.toLowerCase() === current.name.toLowerCase(),
    );
  const mismatch =
    other && other.unit.toLowerCase() !== current.unit.toLowerCase();
  return (
    <details className="timeAdvice transferBox mt">
      <summary>
        <ArrowRightLeft size={18} />
        {l("Move stock to a site", "दूसरी साइट पर सामान भेजें")}
      </summary>
      <form
        className="buildStack"
        onChange={() => show("")}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!to || mismatch) return;
          const form = e.currentTarget,
            d = new FormData(form),
            quantity = Number(d.get("quantity"));
          if (
            !confirm(
              p.name +
                " → " +
                to.name +
                "\n" +
                current.name +
                " · " +
                quantity +
                " " +
                v(current.unit) +
                "\n" +
                l("Update both stocks?", "दोनों साइट का स्टॉक बदलें?"),
            )
          )
            return;
          if (
            await save({
              projectId: p.id,
              action: "transfer",
              id: to.id,
              data: {
                date: d.get("date"),
                quantity,
                materialId: current.id,
                notes: d.get("notes"),
                own: d.has("own"),
              },
            })
          ) {
            form.reset();
            show(
              current.name +
                " · " +
                quantity +
                " " +
                v(current.unit) +
                " → " +
                to.name +
                " ✓",
            );
            set("");
            pick(current.id);
          }
        }}
      >
        <div className="buildFields">
          <label className="field">
            {l("Material", "सामान")}
            <select
              value={current.id}
              name="material"
              onChange={(e) => pick(e.target.value)}
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {l("Send to", "कहाँ भेजें?")}
            <select
              required
              value={dest}
              name="target"
              onChange={(e) => set(e.target.value)}
            >
              <option value="">{l("Choose site", "साइट चुनें")}</option>
              {targets.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {l("Send quantity", "कितना भेजें?")} · {count} {v(current.unit)}{" "}
            {l("in stock", "बाकी")}
            <input
              name="quantity"
              required
              type="number"
              inputMode="decimal"
              min=".001"
              step=".001"
              max={count}
            />
          </label>
          <label className="field">
            {l("Date", "तारीख")}
            <input
              type="date"
              name="date"
              defaultValue={today()}
              max={today()}
              required
            />
          </label>
        </div>
        {mismatch ? (
          <p className="warn" role="alert">
            {l(
              "Different units. Match units before transfer.",
              "माप अलग हैं। पहले दोनों साइट पर माप मिलाएँ।",
            )}
          </p>
        ) : to && !other ? (
          <small>
            {l(
              "This material will be added at the receiving site.",
              "जिस साइट पर सामान जा रहा है, वहाँ इसका नाम जुड़ जाएगा।",
            )}
          </small>
        ) : null}
        <label className="field">
          {l(
            "Challan or vehicle number (optional)",
            "चालान या गाड़ी का नंबर (चाहें तो)",
          )}
          <input name="notes" maxLength={500} />
        </label>
        <small>
          {l(
            "Only stock moves. The purchase cost stays here. Check both sites before confirming.",
            "सिर्फ़ स्टॉक बदलेगा। खरीद का खर्च इसी साइट पर रहेगा। दोनों साइट के नाम जाँचें।",
          )}
        </small>
        <label className="supplyCheck">
          <input type="checkbox" required name="own" />
          {l(
            "This is my stock and I can move it.",
            "यह मेरा सामान है और मैं इसे भेज सकता हूँ।",
          )}
        </label>
        <button
          className="btn primary"
          disabled={busy || mismatch || count <= 0}
        >
          {l("Move stock", "सामान भेजें")}
        </button>
        {message && <b role="status">{message}</b>}
      </form>
    </details>
  );
}

export function SupplierBook({ projects }: { projects: Project[] }) {
  const { l, go, day } = useApp();
  const [query, filter] = useState(""),
    [only, show] = useState(false);
  const rows = projects.flatMap((p) =>
    supplierBills(p).map((b) => ({ ...b, site: p })),
  );
  const groups = new Map<string, typeof rows>();
  for (const item of rows) {
    const key = item.purchase.supplier
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  const found = [...groups]
    .filter(([key]) => key.includes(query.toLowerCase().trim()))
    .map(([key, bills]) => ({ key, bills, due: sum(bills, (b) => b.due) }))
    .filter((b) => !only || b.due > 0)
    .sort((a, b) => b.due - a.due);
  if (!rows.length) return null;
  return (
    <details className="timeAdvice supplierBook">
      <summary>
        <Store size={18} />
        {l("Bills by supplier", "सप्लायर के हिसाब से बिल")}
      </summary>
      <div className="buildStack">
        <input
          className="supplySearch"
          type="search"
          aria-label={l("Supplier", "सप्लायर")}
          placeholder={l("Search supplier", "सप्लायर का नाम खोजें")}
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
        <label className="supplyCheck">
          <input
            type="checkbox"
            checked={only}
            onChange={(e) => show(e.target.checked)}
          />
          {l("Only suppliers with dues", "सिर्फ़ उधार वाले सप्लायर")}
        </label>
        <small>
          {l(
            "Names are grouped by spelling. Check each site before paying.",
            "एक जैसे नाम साथ दिखते हैं। पैसे देने से पहले साइट और बिल मिलाएँ।",
          )}
        </small>
        {!found.length && (
          <p>{l("No matching supplier.", "कोई सप्लायर नहीं मिला।")}</p>
        )}
        {found.map(({ key, bills, due }) => (
          <details key={key} className="vendorGroup">
            <summary>
              {bills[0].purchase.supplier || l("Unnamed", "बिना नाम")} ·{" "}
              {l("Due", "उधार")} {rupees(due)}
            </summary>
            <b>
              {l("Purchases", "खरीद")} {rupees(sum(bills, (b) => b.amount))} ·{" "}
              {l("Paid", "दिए")} {rupees(sum(bills, (b) => b.paid))}
            </b>
            {bills.map(({ purchase: m, site, amount, paid, due }) => (
              <article key={m.id}>
                <strong>
                  {site.name} · {day(m.date, true)}
                </strong>
                <br />
                {
                  of(site, "material").find((x) => x.id === m.materialId)?.name
                }{" "}
                · {rupees(amount)}
                <br />
                {l("Paid", "दिए")} {rupees(paid)} · {l("Due", "बाकी")}{" "}
                {rupees(due)}
                {m.notes && <p>{m.notes}</p>}
                {!!due && (
                  <button
                    className="textlink"
                    onClick={() => go("site", site.id)}
                  >
                    {l("Site diary → Accounts", "साइट डायरी खोलें → हिसाब चुनें")}
                  </button>
                )}
              </article>
            ))}
          </details>
        ))}
      </div>
    </details>
  );
}
