import { buildingSchema } from "./plan";
import { z } from "zod";
export const statuses = [
  "Lead",
  "Planning",
  "Design",
  "Estimation",
  "Approval",
  "Construction",
  "Finishing",
  "Completed",
  "On hold",
  "Cancelled",
] as const;
export const contracts = [
  "Material & labour",
  "Labour only",
  "Turnkey",
  "Custom",
] as const;
export const stages = [
  "Site preparation",
  "Excavation",
  "Foundation",
  "Plinth",
  "Structure",
  "Brickwork",
  "Lintel",
  "Slab",
  "Plaster",
  "Electrical",
  "Plumbing",
  "Flooring",
  "Doors & windows",
  "Painting",
  "Interior",
  "Finishing",
  "Handover",
  "Other",
] as const;
export const features = [
  "Kitchen",
  "Living room",
  "Dining",
  "Parking",
  "Balcony",
  "Staircase",
  "Store",
  "Pooja room",
  "Garden",
  "Rental portion",
  "Future expansion",
  "Vastu",
] as const;
export const categories = [
  "Civil work",
  "Material",
  "Labour",
  "Transport",
  "Equipment",
  "Subcontractor",
  "Electrical",
  "Plumbing",
  "Flooring",
  "Doors & windows",
  "Painting",
  "Interior",
  "Contingency",
  "Other",
] as const;
export const taskStates = [
  "Pending",
  "In progress",
  "Blocked",
  "Completed",
  "Skipped",
] as const;
export const moves = [
  "Purchase",
  "Receipt",
  "Consumption",
  "Return",
  "Add stock",
  "Reduce stock",
  "Wastage",
  "To warehouse",
  "From warehouse",
] as const;
export const docTypes = [
  "Drawing",
  "Estimate",
  "BOQ",
  "Agreement",
  "Invoice",
  "Receipt",
  "Material bill",
  "Site photo",
  "Approval",
  "Other",
] as const;
export const attendance = ["Present", "Half day", "Absent"] as const;
export const wageModels = ["Daily", "Contract", "Piece rate"] as const;
export const compass = [
  "Unspecified",
  "North",
  "East",
  "South",
  "West",
  "North East",
  "South East",
  "North West",
  "South West",
] as const;
const str = z.string().trim().max(180);
const note = z.string().trim().max(2000).default("");
const name = str.min(1);
const phone = z
  .string()
  .trim()
  .regex(/^(?:[+\d][\d ()-]{5,19})?$/)
  .default("");
const positive = z.number().positive().max(1e9).multipleOf(0.001);
const money = z.number().min(0).max(1e11).multipleOf(0.01);
const date = z.iso.date(),
  optionalDate = z.union([date, z.literal("")]).default("");
const pct = z.number().min(0).max(100);
const id = z.uuid();
export const clientSchema = z.object({
  name,
  phone,
  address: str.default(""),
  notes: note,
});
export const projectSchema = z
  .object({
    clientId: id,
    name,
    status: z.enum(statuses).default("Planning"),
    address: str.default(""),
    location: str.default(""),
    notes: note,
    length: positive,
    width: positive,
    unit: z.enum(["ft", "m", "yd"]).default("ft"),
    shape: str.default("Rectangle"),
    road: z.enum(compass).default("Unspecified"),
    roadWidth: z.number().min(0).max(5000).default(0),
    north: str.default(""),
    corner: z.boolean().default(false),
    existing: z.boolean().default(false),
    setbacks: str.default(""),
    constraints: note,
    floors: z.number().int().min(1).max(100).default(1),
    bedrooms: z.number().int().min(0).max(500).default(2),
    bathrooms: z.number().int().min(0).max(500).default(2),
    features: z.array(z.enum(features)).max(12).default([]),
    preferences: note,
    budget: money.default(0),
    contractValue: money.default(0),
    contract: z.enum(contracts).default("Material & labour"),
    quality: str.default("Standard"),
    start: optionalDate,
    target: optionalDate,
  })
  .refine((x) => !x.start || !x.target || x.start <= x.target);
const common = { date, notes: note };
const transaction = {
  ...common,
  amount: money.positive(),
  person: str.default(""),
};
export const releaseSchema = z.object({
  demo: z.boolean().default(false),
  registration: z.string().trim().min(3).max(90),
  permit: z.string().trim().min(3).max(160),
  drawingRef: z.string().trim().min(3).max(120),
  revision: z.number().int().positive(),
  measured: z.literal("yes"),
  structure: z.literal("yes"),
  services: z.literal("yes"),
  local: z.literal("yes"),
  signed: z.literal("yes"),
});
export const schemas = {
  technical: z.object({
    release: releaseSchema.optional(),
    ...common,
    drawing: id,
    engineer: id,
    name,
    decision: z.enum(["Approved", "Changes"]),
  }),
  design: z.object({
    ...common,
    name,
    model: buildingSchema,
    finish: z.number().int().min(0).max(2),
    rooms: z.record(z.string().max(60), z.number().int().min(0).max(2)),
    prices: z
      .array(
        z.object({
          code: name,
          rate: money.max(1e6),
          quantity: positive.max(1e6),
        }),
      )
      .max(15),
    revision: z.number().int().min(1).default(1),
  }),
  supplierPay: z.object({
    ...common,
    purchaseId: id,
    amount: money.positive(),
    reference: str.default(""),
  }),
  forecast: z.object({ ...common, remaining: money }),
  order: z.object({
    ...common,
    name,
    materialId: id,
    quantity: positive.max(1e6),
    rate: money.positive().max(1e6),
    phone,
    due: date,
    receivedQty: positive.optional(),
    received: z.boolean().default(false),
    movementId: id.optional(),
  }),
  log: z.object({
    ...common,
    name,
    section: z.enum(["Diary", "Inspection", "Handover"]),
    weather: z.enum(["", "sun", "cloud", "rain", "heat"]).optional(),
    topic: z.enum(["work", "issue", "safety", "delivery"]).optional(),
    owner: str.default(""),
    due: optionalDate,
    status: z.enum(["Open", "Fixed", "Verified", "Recorded"]),
    checks: z.array(name).max(25).default([]),
  }),
  decision: z.object({
    ...common,
    name,
    digest: z.string().length(64),
    designId: id,
    expires: z.number(),
    active: z.boolean(),
    status: z.enum(["Waiting", "Approved", "Changes"]),
    signed: str.default(""),
    estimate: money,
    progress: pct,
    paid: money,
    includeMoney: z.boolean(),
    replyAt: str.default(""),
  }),
  plan: z.object({
    ...common,
    name,
    model: buildingSchema,
    revision: z.number().int().positive().default(1),
    locked: z.boolean().default(false),
    parentId: id.optional(),
  }),
  boq: z.object({
    ...common,
    name,
    category: z.enum(categories),
    quantity: positive,
    unit: name,
    rate: money,
    source: str.default("Manual"),
    designId: id.optional(),
    approved: z.boolean().default(false),
  }),
  terms: z.object({ ...common, tax: pct.multipleOf(0.01), discount: money }),
  material: z.object({
    ...common,
    name,
    unit: name,
    threshold: z.number().min(0).max(1e9).default(0),
  }),
  movement: z.object({
    ...common,
    materialId: id,
    type: z.enum(moves),
    quantity: positive,
    rate: money.default(0),
    supplier: str.default(""),
    paidNow: money.optional(),
    orderRef: id.optional(),
    transfer: z.object({ id, site: id, siteName: name }).optional(),
    clientOwned: z.boolean().default(false),
  }),
  worker: z.object({
    ...common,
    name,
    phone,
    role: name,
    rate: money,
    model: z.enum(wageModels),
    work: str.optional(),
    group: str.optional(),
  }),
  attendance: z.object({
    ...common,
    workerId: id,
    status: z.enum(attendance),
    units: z.number().min(0).max(1e6).default(0),
  }),
  wage: z.object({
    ...transaction,
    workerId: id,
    type: z.enum(["Wage", "Advance", "Work approved", "Deduction"]),
  }),
  expense: z.object({ ...transaction, category: z.enum(categories) }),
  payment: z.object({
    ...transaction,
    milestone: str.default(""),
    method: z.enum(["Cash", "UPI", "Bank", "Cheque", "Other"]),
    reference: str.default(""),
  }),
  invoice: z.object({
    ...transaction,
    name,
    due: date,
    gst: pct.optional(),
    interstate: z.boolean().optional(),
  }),
  handover: z.object({
    ...common,
    recipient: id.optional(),
    name,
    notes: note,
    active: z.boolean(),
  }),
  task: z
    .object({
      ...common,
      name,
      stage: name,
      assignee: str.default(""),
      due: optionalDate,
      status: z.enum(taskStates),
      dependency: z.union([id, z.literal("")]).default(""),
      percent: pct.default(0),
    })
    .refine((x) => !x.due || x.date <= x.due),
  progress: z.object({ ...common, stage: name, percent: pct }),
  document: z.object({ ...common, name, category: z.enum(docTypes) }),
};
export type Kind = keyof typeof schemas;
export type Client = z.infer<typeof clientSchema> & { id: string };
export type ProjectInput = z.infer<typeof projectSchema>;
export type FileRef = {
  id: string;
  name: string;
  mime: string;
  version: number;
};
export type Row<K extends Kind = Kind> = {
  [P in K]: z.infer<(typeof schemas)[P]> & {
    id: string;
    kind: P;
    file?: FileRef;
    created: string;
  };
}[K];
export type Project = ProjectInput & {
  approvedId?: string;
  approvedPair?: string[];
  id: string;
  archived: boolean;
  cover?: string;
  rows: Row[];
  totals: ReturnType<typeof totals>;
};
export type State = {
  learning?: import("./choices").Learning;
  source?: boolean;
  user: {
    name: string;
    org: string;
    email: string;
    role: string;
    id: string;
    demo: boolean;
  };
  version: number;
  clients: Client[];
  projects: Project[];
  history: {
    at: string;
    action: string;
    label: string;
    projectId: string;
    actor: string;
  }[];
};
export function of<K extends Kind>(p: { rows: Row[] }, kind: K): Row<K>[] {
  return p.rows.filter((x) => x.kind === kind) as unknown as Row<K>[];
}
export const active = (p: Project) =>
  !p.archived && !["Completed", "Cancelled", "On hold"].includes(p.status);
export const openTask = (x: Row<"task">) =>
  !["Completed", "Skipped"].includes(x.status);
export const today = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
export function round(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
export function sum<T>(list: T[], fn: (item: T) => number) {
  return round(list.reduce((s, x) => s + Math.round(fn(x) * 100), 0) / 100);
}
export function line(item: { quantity: number; rate: number }) {
  const milli = BigInt(Math.round(item.quantity * 1000)),
    paise = BigInt(Math.round(item.rate * 100));
  const n = Number((milli * paise + 500n) / 1000n);
  if (!Number.isSafeInteger(n) || n > 1e14) throw Error("LIMIT");
  return n / 100;
}
export const sign = (x: Row<"movement">) =>
  ["Return", "Consumption", "Reduce stock", "Wastage", "To warehouse"].includes(
    x.type,
  )
    ? -1
    : 1;
export function totals(p: ProjectInput & { rows: Row[] }) {
  const payments = of(p, "payment"),
    expenses = of(p, "expense"),
    items = of(p, "boq"),
    movements = of(p, "movement"),
    wages = of(p, "wage").filter(
      (x) => x.type === "Wage" || x.type === "Advance",
    );
  const received = sum(payments, (x) => x.amount);
  const costs = [
    ...expenses.map((x) => ({
      id: x.id,
      date: x.date,
      category: x.category,
      amount: x.amount,
    })),
    ...movements
      .filter((x) => x.type === "Purchase" && !x.clientOwned)
      .map((x) => ({
        id: x.id,
        date: x.date,
        category: "Material",
        amount: line(x),
      })),
    ...wages.map((x) => ({
      id: x.id,
      date: x.date,
      category: "Labour",
      amount: x.amount,
    })),
  ];
  const spent = sum(costs, (x) => x.amount);
  const sub = sum(items, line),
    terms = of(p, "terms")[0];
  const discount = terms?.discount || 0,
    tax = terms?.tax || 0;
  if (discount > sub) throw Error("DISCOUNT");
  const taxes =
    Number(
      (BigInt(Math.round((sub - discount) * 100)) *
        BigInt(Math.round(tax * 100)) +
        5000n) /
        10000n,
    ) / 100;
  const estimate = round(sub - discount + taxes);
  if ([spent, estimate, received].some((x) => x > 1e13)) throw Error("LIMIT");
  const stock = of(p, "material").map((m) => {
    const list = movements
      .filter((x) => x.materialId === m.id)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.created.localeCompare(b.created),
      );
    let n = 0;
    for (const x of list) {
      n += sign(x) * Math.round(x.quantity * 1000);
      if (n < 0) throw Error("STOCK");
    }
    return { id: m.id, left: n / 1000, low: n / 1000 <= m.threshold };
  });
  const updates = of(p, "progress").sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.created.localeCompare(a.created),
  );
  const tasks = of(p, "task").filter((x) => x.status !== "Skipped");
  const progress =
    updates[0]?.percent ??
    (p.status === "Completed"
      ? 100
      : tasks.length
        ? Math.round(
            sum(tasks, (x) => (x.status === "Completed" ? 100 : x.percent)) /
              tasks.length,
          )
        : 0);
  const pending = round(Math.max(0, p.contractValue - received));
  return {
    stock,
    costs,
    spent,
    received,
    pending,
    sub,
    discount,
    tax,
    taxes,
    estimate,
    progress,
    stage: updates[0]?.stage || p.status,
    invoiced: sum(of(p, "invoice"), (x) => x.amount),
  };
}
export function payroll(p: Project, w: Row<"worker">) {
  const records = of(p, "attendance").filter((x) => x.workerId === w.id);
  const days = sum(records, (x) =>
    x.status === "Present" ? 1 : x.status === "Half day" ? 0.5 : 0,
  );
  const entries = of(p, "wage").filter((x) => x.workerId === w.id);
  const approved = sum(
    entries.filter((x) => x.type === "Work approved"),
    (x) => x.amount,
  );
  const deductions = sum(
    entries.filter((x) => x.type === "Deduction"),
    (x) => x.amount,
  );
  const paid = sum(
    entries.filter((x) => x.type === "Wage" || x.type === "Advance"),
    (x) => x.amount,
  );
  const gross = w.work
    ? approved
    : line({
        quantity:
          w.model === "Daily"
            ? days
            : w.model === "Contract"
              ? 1
              : sum(records, (x) => x.units),
        rate: w.rate,
      });
  const earned = round(gross - deductions);
  return {
    days,
    paid,
    earned,
    approved,
    deductions,
    remainingContract: w.work ? round(w.rate - approved) : 0,
    balance: round(earned - paid),
  };
}
export const authSchema = z.object({
  name,
  org: name,
  email: z.email().max(200).toLowerCase(),
  password: z.string().min(10).max(150),
});
export const requestSchema = z.object({
  action: z.enum([
    "client",
    "project",
    "archive",
    "save",
    "saveSet",
    "delete",
    "profile",
    "attendance",
    "priceDesign",
    "receiveOrder",
    "assistantBatch",
    "voiceBatch",
    "storeMove",
    "transfer",
    "schedule",
    "retime",
    "template",
    "invite",
    "revoke",
    "photo",
  ]),
  version: z.number().int(),
  projectId: id.optional(),
  id: id.optional(),
  kind: z.enum(Object.keys(schemas) as [Kind, ...Kind[]]).optional(),
  data: z.record(z.string(), z.unknown()).default({}),
  client: clientSchema.optional(),
  upload: z.object({ name, data: z.string().max(8400000) }).optional(),
});
export type Change = z.input<typeof requestSchema>;
