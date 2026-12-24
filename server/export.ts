import { journal } from "../domain/office";
import { cloudFile } from "./supabase";
import { cloud, sourceEnabled } from "./platform";
import { accounts } from "../domain/accounts";
import { ZipFile } from "yazl";
import { Readable } from "node:stream";
import { resolve } from "node:path";
import { db, requireUser, snapshot } from "./db";
import { of, payroll } from "../domain/model";
function stream(zip: ZipFile) {
  const output = zip.outputStream as Readable;
  zip.on("error", (err) => output.destroy(err));
  zip.end();
  return Readable.toWeb(output) as ReadableStream<Uint8Array>;
}
// A fixed list in an owner-only preview avoids packaging local secrets, records or build caches.
const sourceFiles = [
  "components/Agent.tsx",
  "components/AgentPlan.tsx",
  "domain/agent.ts",
  "server/agent.ts",
  "app/agent.css",
  "tests/agent.test.ts",
  "tests/agent_browser.py",
  "domain/currency.ts",
  "components/EngineerDrawings.tsx",
  "components/Workspace.tsx",
  "components/SignIn.tsx",
  "app/portfolio/page.tsx",
  "app/portfolio/portfolio.css",
  "components/Showcase.tsx",
  "components/WhatsAppIcon.tsx",
  "domain/portfolio.ts",
  "public/verandah.webp",
  "public/verandah-mobile.webp",
  "public/sharma-mobile.webp",
  "public/verma-mobile.webp",
  "public/gupta-mobile.webp",
  "public/kapoor-mobile.webp",
  "public/garden-light-mobile.webp",
  "public/demo-view-mobile.webp",
  "public/storeys-mobile.webp",
  "public/room-mobile.webp",
  "public/manohar-babu-card.png",
  "public/manohar-babu-card.pdf",
  "server/gemini.mjs",
  "server/design.ts",
  "domain/design.ts",
  "components/DesignGuide.tsx",
  "server/supabase.ts",
  "supabase/buildai.sql",
  "supabase/gateway.js",
  "SUPABASE.md",
  "scripts/cloud-backup.mjs",
  "tests/cloud.test.ts",
  "domain/release.ts",
  "tests/release.test.ts",
  "domain/inspection.ts",
  "components/SiteReview.tsx",
  "tests/inspection.test.ts",
  "components/RouteTour.tsx",
  "domain/path.ts",
  "scripts/verify-build.mjs",
  "scripts/browser-regression.py",
  "domain/vastu.ts",
  "domain/stair.ts",
  "domain/parcel.ts",
  "components/PrayerNote.tsx",
  "components/Survey.tsx",
  "components/StairTour.tsx",
  "tests/survey.test.ts",
  "tests/survey_browser.py",
  ".gitignore",
  "package.json",
  "buildai.config.json",
  "HOSTINGER.md",
  "instrumentation.ts",
  "app/team/page.tsx",
  "app/team.css",
  "components/OfficeTools.tsx",
  "domain/team.ts",
  "components/ReminderPractice.tsx",
  "domain/reminder.ts",
  "domain/optimise.ts",
  "server/reminders.ts",
  "tests/team.test.ts",
  "tests/team_browser.py",
  "components/PocketBook.tsx",
  "domain/study.ts",
  "domain/office.ts",
  "components/WorkDesk.tsx",
  "components/Vision.tsx",
  "server/vision.ts",
  "tests/advanced.test.ts",
  "tests/advanced_browser.py",
  "components/SiteOps.tsx",
  "domain/inventory.ts",
  "tests/ops.test.ts",
  "tests/ops_browser.py",
  "components/SupplyDesk.tsx",
  "tests/siteplus.test.ts",
  "tests/siteplus_browser.py",
  "server/platform.ts",
  "server/ocr.ts",
  "tests/hosting.test.ts",
  "tests/hosting_browser.py",
  "package-lock.json",
  "next.config.mjs",
  "tsconfig.json",
  "README.md",
  "STATUS.md",
  "app/api/[...path]/route.ts",
  "app/page.tsx",
  "components/PlainHelp.tsx",
  "components/CustomerAccess.tsx",
  "components/Customer3D.tsx",
  "components/ModelLoader.tsx",
  "components/Business.tsx",
  "components/ShareQR.tsx",
  "app/customer/page.tsx",
  "app/recommend/page.tsx",
  "app/customer.css",
  "server/customer.ts",
  "server/recommend.ts",
  "domain/customer.ts",
  "domain/choices.ts",
  "domain/drafting.ts",
  "domain/photo.ts",
  "domain/diary.ts",
  "domain/voice.ts",
  "domain/accounts.ts",
  "components/Accounts.tsx",
  "app/accounts.css",
  "tests/accounts.test.ts",
  "tests/accounts_browser.py",
  "AUDIT.md",
  "components/Bill.tsx",
  "server/bill.ts",
  "components/Planning.tsx",
  "domain/schedule.ts",
  "tests/office_browser.py",
  "components/VoiceEntry.tsx",
  "components/FieldPads.tsx",
  "tests/field.test.ts",
  "tests/field_browser.py",
  "components/Diary.tsx",
  "app/diary/page.tsx",
  "app/diary.css",
  "public/diary-sw.js",
  "tests/diary.test.ts",
  "tests/diary_browser.py",
  "components/PlanOptions.tsx",
  "components/Portfolio.tsx",
  "tests/choices_browser.py",
  "tests/customer.test.ts",
  "tests/customer_browser.py",

  "app/icon.svg",
  "app/layout.tsx",
  "app/style.css",
  "app/studio.css",
  "app/viewer.css",
  "app/delivery.css",
  "app/review/page.tsx",
  "components/Design.tsx",
  "components/SiteBook.tsx",
  "components/Facades.tsx",
  "domain/scope.ts",
  "tests/delivery.test.ts",
  "tests/delivery_browser.py",
  "components/Viewer.tsx",
  "components/PhotoStudio.tsx",
  "scripts/install-render.py",
  "server/render.ts",
  "tests/render_browser.py",
  "tests/render.test.ts",
  "app/roadmap/page.tsx",
  "app/roadmap/roadmap.css",
  "components/ModelParts.ts",
  "components/FinalView.ts",
  "public/garden-light.jpg",
  "public/finished-example.webp",
  "public/preview-example.webp",
  "components/ModelScene.ts",
  "domain/walls.ts",
  "tests/model.test.ts",
  "tests/viewer_browser.py",
  "components/Studio.tsx",
  "components/PlanDrawing.tsx",
  "components/Furniture.tsx",
  "domain/plan.ts",
  "domain/edit.ts",
  "domain/layout.ts",
  "domain/compact.ts",
  "components/SpaceGuide.tsx",
  "tests/compact_browser.py",
  "tests/plan.test.ts",
  "tests/plan_browser.py",
  "components/Artwork.tsx",
  "components/Project.tsx",
  "components/Dashboard.tsx",
  "components/Dialogs.tsx",
  "components/Forms.tsx",
  "components/ui.tsx",
  "domain/assistant.ts",
  "domain/model.ts",
  "server/db.ts",
  "server/demo.ts",
  "server/report.ts",
  "server/export.ts",
  "tests/domain.test.ts",
  "tests/browser.py",
  "fonts/NotoSans-Regular.ttf",
  "fonts/NotoSansDevanagari-Regular.ttf",
  "fonts/LICENSE",
  "public/sharma.jpg",
  "public/demo-view.png",
  "public/demo-ai.png",
  "public/verma.jpg",
  "public/gupta.jpg",
  "public/kapoor.jpg",
  "scripts/backup.mjs",
  "scripts/daily-backup.mjs",
  "scripts/restore.mjs",
];
export function sourceArchive(session: string, hostinger = false) {
  requireUser(session);
  if (!sourceEnabled) throw Error("MISSING");
  const zip = new ZipFile();
  for (const name of sourceFiles) {
    if (hostinger && name === "buildai.config.json")
      zip.addBuffer(
        Buffer.from(JSON.stringify({ hostinger: true }) + "\n"),
        name,
      );
    else zip.addFile(resolve(name), (hostinger ? "" : "buildai/") + name);
  }
  return stream(zip);
}
export function exportRecords(session: string) {
  const { org } = requireUser(session);
  const zip = new ZipFile(),
    state = snapshot(session);
  const files = db().prepare("SELECT * FROM files WHERE org=?").all(org);
  const history = db()
    .prepare(
      "SELECT projectId,userId,at,action,label,old,new FROM audit WHERE org=? ORDER BY rowid",
    )
    .all(org);
  const add = (name: string, value: unknown) =>
    zip.addBuffer(Buffer.from(JSON.stringify(value, null, 2)), name);
  add("workspace.json", state);
  add("files.json", files);
  add("history.json", history);
  const suppliers = [
    [
      "Project",
      "Supplier",
      "Bill ID",
      "Date",
      "Reference / note",
      "Bill INR",
      "Paid on delivery",
      "Paid total",
      "Due INR",
    ],
  ];
  const cash = [
    ["Project", "Date", "Supplier", "Bill ID", "Payment INR", "Reference"],
  ];
  const records = [
    ["Date", "Project", "Type", "Category or milestone", "Amount INR"],
  ];
  const trades = [
    [
      "Site",
      "Name",
      "Work",
      "Total",
      "Approved",
      "Deducted",
      "Paid",
      "Due (negative = advance)",
      "Unfinished",
    ],
  ];
  for (const p of state.projects) {
    for (const w of of(p, "worker"))
      if (w.work) {
        const t = payroll(p, w);
        trades.push([
          p.name,
          w.name,
          w.work,
          ...[
            w.rate,
            t.approved,
            t.deductions,
            t.paid,
            t.balance,
            t.remainingContract,
          ].map(String),
        ]);
      }
    for (const b of accounts(p).bills) {
      const m = b.purchase;
      suppliers.push([
        p.name,
        m.supplier,
        m.id,
        m.date,
        m.notes || "",
        ...[b.amount, b.initial, b.paid, b.due].map(String),
      ]);
      if (b.initial)
        cash.push([
          p.name,
          m.date,
          m.supplier,
          m.id,
          String(b.initial),
          "On delivery",
        ]);
      for (const x of b.instalments)
        cash.push([
          p.name,
          x.date,
          m.supplier,
          m.id,
          String(x.amount),
          x.reference,
        ]);
    }
    for (const r of p.totals.costs)
      records.push([r.date, p.name, "Expense", r.category, String(r.amount)]);
    for (const r of of(p, "payment"))
      records.push([r.date, p.name, "Receipt", r.milestone, String(r.amount)]);
  }
  const csv = (records: string[][]) =>
    records
      .map((row) =>
        row
          .map(
            (s) =>
              '"' +
              (/^[\s=+@-]/.test(s) ? "'" : "") +
              s.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
  for (const [name, rows] of Object.entries({
    "subcontracts.csv": trades,
    "ledger.csv": records,
    "enquiries.csv": [
      ["Received UTC","Name","Phone","Area","Request","Status"],
      ...db().prepare("SELECT at,name,phone,area,work,status FROM enquiries WHERE org=? ORDER BY at DESC")
        .all(org).map(r=>[r.at,r.name,r.phone,r.area,r.work,r.status].map(String)),
    ],
    "journal.csv": [
      ["Site", "Date", "Debit", "Credit", "Amount"],
      ...state.projects.flatMap((p) =>
        journal(p).map((r) => [
          p.name,
          r.date,
          r.debit,
          r.credit,
          String(r.amount),
        ]),
      ),
    ],
    "supplier-bills.csv": suppliers,
    "supplier-payments.csv": cash,
  }))
    zip.addBuffer(Buffer.from("\ufeff" + csv(rows)), name);
  for (const f of files) {
    const ext = String(f.mime).split("/")[1];
    if (cloud) {
      zip.addReadStreamLazy("files/" + f.id + "." + ext, (cb) => {
        cloudFile(String(f.id)).then(
          bytes => cb(null, Readable.from([bytes])),
          err => cb(err, Readable.from([])),
        );
      });
      continue;
    }
    zip.addFile(
      resolve(process.env.BUILDAI_DATA || "data", "uploads", String(f.id)),
      "files/" + f.id + "." + ext,
    );
  }
  return stream(zip);
}
