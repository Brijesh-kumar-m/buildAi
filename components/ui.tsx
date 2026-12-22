import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  DraftingCompass,
  Box,
  Paintbrush,
  NotebookTabs,
  LayoutDashboard,
  FolderKanban,
  UsersRound,
  ClipboardList,
  Layers,
  HardHat,
  ListChecks,
  ChartNoAxesCombined,
  Wallet,
  ReceiptIndianRupee,
  Files,
  Settings,
  House,
  X,
  PackageOpen,
  Plus,
  ChevronDown,
  IndianRupee,
  type LucideIcon,
} from "lucide-react";
import {
  type Client,
  type Kind,
  type State,
  type Project,
  type Row,
  type Change,
} from "../domain/model";
import { rupees } from "../domain/currency";
export const pages = {
  home: ["Dashboard", "डैशबोर्ड", LayoutDashboard],
  projects: ["Projects", "सभी साइटें", FolderKanban],
  clients: ["Clients", "ग्राहक", UsersRound],
  plan: ["2D Floor plan", "2D नक्शा", DraftingCompass],
  design: ["Design & cost", "डिज़ाइन और खर्च", Paintbrush],
  site: ["Site book", "साइट डायरी", NotebookTabs],
  "3d": ["3D model", "3D मॉडल", Box],
  estimate: ["Estimate & BOQ", "खर्च का अंदाज़ा", ClipboardList],
  materials: ["Materials", "मटेरियल", Layers],
  labour: ["Labour", "लेबर", HardHat],
  tasks: ["Tasks", "काम", ListChecks],
  progress: ["Progress", "साइट प्रोग्रेस", ChartNoAxesCombined],
  payments: ["Payments", "पेमेंट", Wallet],
  expenses: ["Expenses", "खर्च", ReceiptIndianRupee],
  documents: ["Documents", "फ़ाइलें और फ़ोटो", Files],
  settings: ["Settings", "सेटिंग्स", Settings],
  overview: ["Overview", "जानकारी", House],
} satisfies Record<string, [string, string, LucideIcon]>;
export type Page = keyof typeof pages;
export const modules: Page[] = [
  "overview",
  "plan",
  "3d",
  "design",
  "site",
  "estimate",
  "materials",
  "labour",
  "tasks",
  "progress",
  "payments",
  "expenses",
  "documents",
];
export const groups: Page[][] = [
  ["home", "projects", "plan", "3d", "design", "clients"],
  ["site", "estimate", "materials", "labour", "tasks", "progress"],
  ["payments", "expenses", "documents"],
];
const values: Record<string, string> = {
  Lead: "पूछताछ",
  Planning: "तैयारी",
  Design: "डिज़ाइन",
  Estimation: "अनुमान",
  Approval: "मंज़ूरी",
  Construction: "निर्माण जारी",
  Finishing: "फिनिशिंग",
  Completed: "पूरा हुआ",
  "On hold": "रुका हुआ",
  Cancelled: "रद्द",
  "Material & labour": "मटेरियल और लेबर",
  "Labour only": "सिर्फ़ लेबर",
  Turnkey: "तैयार घर का ठेका",
  Custom: "अन्य",
  "Site preparation": "साइट की तैयारी",
  Excavation: "खुदाई",
  Foundation: "नींव",
  Plinth: "नींव के ऊपर की कुर्सी",
  Structure: "ढाँचा",
  Brickwork: "चिनाई",
  Lintel: "चौखट के ऊपर की पट्टी",
  Slab: "छत की ढलाई",
  Plaster: "प्लास्टर",
  Electrical: "बिजली",
  Plumbing: "प्लंबिंग",
  Flooring: "फर्श",
  "Doors & windows": "दरवाज़े और खिड़कियाँ",
  Painting: "पेंट",
  Interior: "अंदर की सजावट",
  Handover: "घर सौंपना",
  Other: "अन्य",
  Kitchen: "रसोई",
  "Living room": "बैठक",
  Dining: "खाने की जगह",
  Parking: "पार्किंग",
  Balcony: "बालकनी",
  Staircase: "सीढ़ियाँ",
  Store: "स्टोर",
  "Pooja room": "पूजा घर",
  Garden: "बगीचा",
  "Rental portion": "किराये का हिस्सा",
  "Future expansion": "आगे विस्तार",
  Vastu: "वास्तु",
  "Civil work": "ढाँचे का काम",
  Material: "मटेरियल",
  Labour: "लेबर",
  Transport: "ढुलाई",
  Equipment: "औज़ार और मशीनें",
  Contingency: "अचानक आया खर्च",
  Pending: "बाकी",
  "In progress": "जारी",
  Blocked: "रुका",
  Skipped: "छोड़ा",
  Purchase: "खरीद",
  Receipt: "सामान मिला",
  Consumption: "इस्तेमाल",
  Return: "वापसी",
  "Add stock": "स्टॉक बढ़ाएँ",
  "Reduce stock": "स्टॉक घटाएँ",
  Drawing: "नक्शा",
  Estimate: "अनुमान",
  Agreement: "समझौता",
  Invoice: "बिल",
  "Material bill": "मटेरियल का बिल",
  "Site photo": "साइट की फोटो",
  Present: "हाज़िर",
  "Half day": "आधा दिन",
  Absent: "गैरहाज़िर",
  Daily: "दिहाड़ी",
  Contract: "ठेका",
  "Piece rate": "काम के हिसाब से",
  Unspecified: "तय नहीं",
  North: "उत्तर",
  East: "पूर्व",
  South: "दक्षिण",
  West: "पश्चिम",
  "North East": "उत्तर-पूर्व",
  "South East": "दक्षिण-पूर्व",
  "South West": "दक्षिण-पश्चिम",
  "North West": "उत्तर-पश्चिम",
  Advance: "एडवांस",
  "To warehouse": "गोदाम भेजा",
  "From warehouse": "गोदाम से आया",
  Wastage: "बर्बाद हुआ",
  "Work approved": "काम मंज़ूर",
  Deduction: "कटौती",
  Subcontractor: "छोटा ठेकेदार",
  Wage: "मज़दूरी",
  Cash: "नकद",
  Bank: "बैंक",
  Cheque: "चेक",
  Standard: "सामान्य",
  Premium: "प्रीमियम",
  Basic: "बेसिक",
  Rectangle: "आयत",
  Square: "वर्ग",
  Irregular: "अनियमित",
  Created: "बनाया",
  Added: "जोड़ा",
  Edited: "बदला",
  Removed: "हटाया",
  Archived: "संग्रह में रखा",
  Restored: "वापस लिया",
  Manual: "खुद भरा",
  attendance: "हाज़िरी",
  expense: "खर्च",
  payment: "पेमेंट",
  movement: "स्टॉक",
  wage: "मज़दूरी",
  terms: "टैक्स व छूट",
  ft: "फुट",
  m: "मीटर",
  yd: "गज",
  bags: "बोरी",
  kg: "किलो",
  tonne: "टन",
  pieces: "नग",
  "sq ft": "वर्ग फुट",
  "cu ft": "घन फुट",
  "ft²": "वर्ग फुट",
  "ft³": "घन फुट",
  set: "सेट",
  nos: "नग",
  litre: "लीटर",
  day: "दिन",
  BOQ: "काम और रेट की सूची",
  Mason: "राजमिस्त्री",
  Helper: "हेल्पर",
  Carpenter: "बढ़ई",
  Electrician: "इलेक्ट्रीशियन",
  Plumber: "प्लंबर",
  Painter: "पेंटर",
  Supervisor: "सुपरवाइज़र",
};
export const tr = (s: string, hi: boolean) =>
  hi && Object.hasOwn(values, s) ? values[s] : s;
export const errorMessages: Record<string, [string, string]> = {
  DEMO_LOST: ["Temporary demo expired. Open a new demo. The last change was not saved.", "डेमो बंद हो गया। आखिरी बदलाव सेव नहीं हुआ। दोबारा डेमो देखें दबाएँ।"],
  CLOUD: ["Storage unavailable. Check the last save before retrying.", "डेटा से कनेक्शन नहीं हुआ। दोबारा एंट्री से पहले पिछला रिकॉर्ड जाँचें।"],
  AUTH: ["Sign in again to continue.", "फिर से लॉग इन करें।"],
  HOST_SETUP: [
    "The private data folder needs setup. See HOSTINGER.md.",
    "निजी डेटा फ़ोल्डर की सेटिंग जाँचें। तरीका HOSTINGER.md में है।",
  ],
  SETUP_CODE: ["Copy the current setup code from your hosting settings.", "सेटअप कोड नहीं मिला। होस्टिंग सेटिंग से नया BUILDAI_SETUP_CODE कॉपी करें।"],
  CLOSED: [
    "Registration is closed. Sign in with your account.",
    "नए खाते बंद हैं। अपने खाते से लॉग इन करें।",
  ],
  LOGIN: [
    "Check your email and password or recovery code.",
    "ईमेल और पासवर्ड या खाता वापस पाने का कोड जाँचें।",
  ],
  EXISTS: [
    "Email already registered. Try signing in.",
    "यह ईमेल पहले से दर्ज है। लॉग इन करें।",
  ],
  CONFLICT: [
    "The records changed. Reload before saving again.",
    "रिकॉर्ड बदल गए हैं। दोबारा सेव करने से पहले पेज रीफ़्रेश करें।",
  ],
  INVALID: [
    "Check required fields, dates, phone and amounts.",
    "ज़रूरी जानकारी, तारीख, फ़ोन और रकम जाँचें।",
  ],
  WAIT: ["Too many attempts. Try in one minute.", "एक मिनट बाद फिर कोशिश करें।"],
  MISSING: ["Record not found.", "रिकॉर्ड नहीं मिला।"],
  FILE: [
    "Use a JPG, PNG, WebP or PDF under 6 MB.",
    "6 MB तक की JPG, PNG, WebP या PDF फ़ाइल चुनें।",
  ],
  DUPLICATE: ["This record already exists.", "यह रिकॉर्ड पहले से मौजूद है।"],
  SETTLEMENT: [
    "Check approved work, contract total, date and deduction reason.",
    "तय रकम, मंज़ूर काम और तारीख जाँचें। कटौती का कारण लिखें।",
  ],
  PAYABLE: [
    "Check supplier, payment date and remaining amount.",
    "सप्लायर, तारीख और बची रकम जाँचें।",
  ],
  DELIVERY: [
    "Check order date and undelivered quantity.",
    "ऑर्डर की तारीख और बची मात्रा जाँचें।",
  ],
  TRANSFER: [
    "Match material units. Transferred material names and units are locked.",
    "दोनों साइट पर माप एक होना चाहिए। भेजे हुए सामान का नाम और माप नहीं बदल सकते।",
  ],
  STOCK: [
    "This would leave negative stock. Check quantity and date.",
    "स्टॉक कम है। मात्रा और तारीख जाँचें।",
  ],
  RATE: ["Enter the purchase rate.", "खरीद की दर भरें।"],
  DISCOUNT: ["Discount exceeds the subtotal.", "छूट कुल राशि से ज़्यादा है।"],
  DEPENDENCY: [
    "Check the linked tasks for a loop.",
    "जुड़े काम एक-दूसरे पर निर्भर हैं। दूसरा काम चुनें।",
  ],
  LIMIT: ["Amount is too large.", "रकम बहुत बड़ी है।"],
  PLAN: [
    "Review layout geometry, doors and room counts before locking.",
    "लॉक करने से पहले माप, दरवाज़े और कमरों की संख्या जाँचें।",
  ],
  ARCHIVED: ["Restore the project before editing.", "पहले प्रोजेक्ट को वापस लें।"],
};
export const errors = (code: string, hi: boolean) =>
  (errorMessages[code] || [
    "Could not save or load. Please retry.",
    "जानकारी लोड या सेव नहीं हुई। फिर कोशिश करें।",
  ])[hi ? 1 : 0];
export type Popup = {
  type:
    | Kind
    | "wizard"
    | "client"
    | "profile"
    | "quick"
    | "search"
    | "notifications"
    | "ask"
    | "account"
    | "login"
    | "register"
    | "recover"
    | "photo"
    | "recoveryCode"
    | "language"
    | "menu"
    | "alert";
  row?: Row;
  client?: Client;
  p?: Project;
  copy?: boolean;
  code?: string;
  refId?: string;
  step?: number;
};
export type VM = {
  state: State;
  hi: boolean;
  l: (en: string, hi: string) => string;
  v: (s: string) => string;
  title: (k: Page) => string;
  day: (d: string, year?: boolean) => string;
  page: Page;
  p?: Project;
  go: (k: Page, pid?: string) => void;
  open: (m: Popup | null) => void;
  modal: Popup | null;
  busy: boolean;
  error: string;
  language: (h: boolean) => void;
  save: (
    change: Omit<Change, "version">,
    redirect?: Page,
  ) => Promise<string | undefined>;
  canRegister: boolean;
  needsSetup: boolean;
  auth: (action: string, data?: object) => Promise<void>;
};
export const Context = createContext<VM>(null!);
export const useApp = () => useContext(Context);
export const url = (file: string) => "/api/file/" + file;
export function Logo() {
  return (
    <span className="logo">
      <img src="/icon.svg" width={36} height={36} alt="" />
      <span>
        Build<span>AI</span>
      </span>
    </span>
  );
}
export function Modal({
  title,
  children,
  wide = false,
  dismiss,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  dismiss?: () => void;
}) {
  const { open, l, error, busy } = useApp(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss ? dismiss() : open(null);
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) dismiss ? dismiss() : open(null);
      }}
    >
      <div className="modalbody">
        <div className="modalhead">
          <h2>{title}</h2>
          <button
            type="button"
            className="iconbtn"
            disabled={busy}
            onClick={() => (dismiss ? dismiss() : open(null))}
            aria-label={l("Close", "बंद करें")}
          >
            <X />
          </button>
        </div>
        {children}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
      </div>
    </dialog>
  );
}
export function Add({
  children,
  click,
  secondary = false,
}: {
  children: ReactNode;
  click: () => void;
  secondary?: boolean;
}) {
  return (
    <button
      type="button"
      className={secondary ? "btn" : "btn primary"}
      onClick={click}
    >
      <Plus size={18} />
      {children}
    </button>
  );
}
export function Blank({
  text,
  children,
}: {
  text?: string;
  children?: ReactNode;
}) {
  const { l } = useApp();
  return (
    <div className="empty">
      <PackageOpen size={34} />
      <strong>{text || l("No records yet", "अभी कोई रिकॉर्ड नहीं है")}</strong>
      {children}
    </div>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  options: readonly (string | [string, string])[];
  onChange: (v: string) => void;
  required?: boolean;
}) {
  const { v } = useApp();
  return (
    <label className="field">
      {label}
      <span className="select">
        <select
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {options.map((x) =>
            Array.isArray(x) ? (
              <option key={x[0]} value={x[0]}>
                {x[1]}
              </option>
            ) : (
              <option key={x} value={x}>
                {v(x)}
              </option>
            ),
          )}
        </select>
        <ChevronDown size={16} />
      </span>
    </label>
  );
}
export function Submit({
  label,
  children,
}: {
  label?: string;
  children?: ReactNode;
}) {
  const { l, busy } = useApp();
  return (
    <div className="submit">
      {children}
      <button disabled={busy} className="btn primary" type="submit">
        {busy ? l("Saving…", "सेव हो रहा है…") : label || l("Save", "सेव करें")}
      </button>
    </div>
  );
}
export function Stats({ data }: { data: [string, number | string][] }) {
  return (
    <div className="stats">
      {data.map(([key, n]) => (
        <div key={key}>
          <span>{key}</span>
          <strong>{typeof n === "number" ? rupees(n) : n}</strong>
        </div>
      ))}
    </div>
  );
}
export const useConfirm = () => {
  const { l } = useApp();
  return (text?: string) =>
    window.confirm(
      text ||
        l("Confirm this change to your records?", "रिकॉर्ड में यह बदलाव सेव करें?"),
    );
};
export function Money({ value }: { value: number }) {
  return (
    <span className="amount">
      <IndianRupee size={16} />
      {value.toLocaleString("en-IN")}
    </span>
  );
}
