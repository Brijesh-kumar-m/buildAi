import { eligibility } from "../domain/reminder";
import { z } from "zod";
import { db, projects, requireUser, txn } from "./db";
import { of, round, sum, today, type Project } from "../domain/model";
import { indiaNumber } from "../domain/accounts";

function settings() {
  const env = process.env;
  const sender = env.WA_PHONE_ID,
    token = env.WA_ACCESS_TOKEN,
    template = env.WA_TEMPLATE,
    version = env.WA_GRAPH_VERSION;
  if (
    env.VERCEL === "1" ||
    env.WA_ENABLED !== "1" ||
    !sender ||
    !/^\d+$/.test(sender) ||
    !token ||
    !template ||
    !/^\w+$/.test(template) ||
    !version ||
    !/^v\d+\.0$/.test(version)
  )
    return;
  return { sender, token, template, version };
}
// Apply receipts (including advances) against the oldest due bills first.
// Never ask for the entire remaining contract just because one bill is due.
export function dueNow(p: Project) {
  const bills = of(p, "invoice")
    .filter((x) => x.date <= today() && x.due <= today())
    .sort((a, b) => b.due.localeCompare(a.due));
  const pending = round(sum(bills, (x) => x.amount) - p.totals.received);
  return {
    amount: Math.max(
      0,
      p.contractValue ? Math.min(p.totals.pending, pending) : pending,
    ),
    cycle: bills[0]?.due || "",
  };
}
function phoneOf(p: Project) {
  const c = db().prepare("SELECT data FROM clients WHERE id=?").get(p.clientId);
  return c ? indiaNumber(JSON.parse(String(c.data)).phone || "") : "";
}
export function reminders(key: string, input: unknown) {
  const q = z
    .object({
      project: z.uuid(),
      enabled: z.boolean().optional(),
      consent: z.boolean().optional(),
      phone: z.string().optional(),
      client: z.string().optional(),
    })
    .parse(input);
  return txn(() => {
    const a = requireUser(key),
      d = db();
    const p = projects(a.org).find((p) => p.id === q.project);
    if (!p) throw Error("MISSING");
    const phone = phoneOf(p),
      ready = !!settings() && !a.profile.demo;
    if (q.enabled === true) {
      if (
        !ready ||
        !phone ||
        !q.consent ||
        p.archived ||
        p.status === "Cancelled" ||
        phone !== q.phone ||
        p.clientId !== q.client
      )
        throw Error("INVALID");
      d.prepare("INSERT OR REPLACE INTO wa_consent VALUES(?,?,?,?,?)").run(
        p.id,
        p.clientId,
        phone,
        a.profile.id,
        new Date().toISOString(),
      );
    } else if (q.enabled === false)
      d.prepare("DELETE FROM wa_consent WHERE project=?").run(p.id);
    const enabled = !!d
      .prepare(
        "SELECT 1 FROM wa_consent WHERE project=? AND client=? AND phone=?",
      )
      .get(p.id, p.clientId, phone);
    const history = d
      .prepare(
        "SELECT day,status,amount FROM wa_history WHERE project=? AND client=? ORDER BY rowid DESC LIMIT 4",
      )
      .all(p.id, p.clientId);
    return {
      ready,
      enabled,
      phone,
      history,
      held: p.status === "On hold",
      ...dueNow(p),
    };
  });
}

let running = false;
export async function runReminders() {
  const config = settings();
  const hour = new Date(Date.now() + 19800000).getUTCHours();
  if (running || !config || hour < 10 || hour >= 18) return;
  running = true;
  try {
    const d = db();
    const sites = d
      .prepare(
        "SELECT p.org,p.id FROM wa_consent w JOIN projects p ON w.project=p.id JOIN orgs o ON o.id=p.org WHERE o.demo=0",
      )
      .all();
    for (const s of sites) {
      const job = txn(() => {
        const p = projects(String(s.org)).find((p) => p.id === s.id);
        if (!p || p.archived || ["Cancelled", "On hold"].includes(p.status))
          return;
        const phone = phoneOf(p);
        if (
          !phone ||
          !d
            .prepare(
              "SELECT 1 FROM wa_consent WHERE project=? AND client=? AND phone=?",
            )
            .get(p.id, p.clientId, phone)
        )
          return;
        const { amount, cycle } = dueNow(p);
        const flags = d
          .prepare(
            "SELECT MAX(cycle=?) AS duplicate,MAX(day>?) AS recent FROM wa_history WHERE project=? AND client=?",
          )
          .get(cycle, today(-7), p.id, p.clientId);
        if (
          eligibility({
            amount,
            cycle,
            day: today(),
            consent: true,
            held: false,
            duplicate: !!flags?.duplicate,
            recent: !!flags?.recent,
            hour: new Date(Date.now() + 19800000).getUTCHours(),
          }) !== "ready"
        )
          return;
        // Claim before sending. Even a restart or ambiguous network timeout must not duplicate a reminder.
        d.prepare(
          "INSERT INTO wa_history VALUES(?,?,?,?,?,'checking',NULL)",
        ).run(p.id, p.clientId, cycle, today(), amount);
        return { id: p.id, client: p.clientId, cycle, phone, amount };
      });
      if (!job) continue;
      let status = "unknown",
        ref = "";
      try {
        const res = await fetch(
          "https://graph.facebook.com/" +
            config.version +
            "/" +
            config.sender +
            "/messages",
          {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(12000),
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + config.token,
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: job.phone,
              type: "template",
              template: {
                name: config.template,
                language: { code: "hi" },
                components: [
                  {
                    type: "body",
                    parameters: [{ type: "text", text: job.amount.toFixed(2) }],
                  },
                ],
              },
            }),
          },
        );
        if (res.ok) {
          const response = await res.json();
          if (typeof response.messages?.[0]?.id === "string") {
            ref = response.messages[0].id;
            status = "accepted";
          }
        } else if (res.status >= 400 && res.status < 500) status = "failed";
      } catch {}
      d.prepare(
        "UPDATE wa_history SET status=?,ref=? WHERE project=? AND client=? AND cycle=?",
      ).run(status, ref, job.id, job.client, job.cycle);
    }
  } finally {
    running = false;
  }
}
