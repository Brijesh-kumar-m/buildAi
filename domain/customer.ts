import type { ReviewData } from "./scope";
export type Sharing = { drawing: string; others?:string[]; money: boolean; files: string[] };
export type Note = {
  id: string;
  author: "owner" | "customer";
  at: string;
  text: string;
  decision?: "Approved" | "Changes";
  label?: string;
};
export type OwnerView = {
  login?: string;
  activated: boolean;
  expires: number;
  revision: string;
  settings: Sharing;
  notes: Note[];
  code?: string;
};
export type SharedDrawing=ReviewData & {id:string};
export type Rating={stars:number;comment:string}
export type Sample={id:string;title:string;mime:string}
export type CustomerView = {handover?:{date:string;notes:string;name:string};
  rating?:Rating;
  options?:SharedDrawing[];approvedId?:string; revision?:string;
  referral?: { link: string; name: string };
  login: string;
  project: string;
  client: string;
  builder: string;
  progress: number;
  money?: {
    contract: number;
    paid: number;
    pending: number;
    receipts: { date: string; amount: number }[];
  };
  files: { id: string; name: string; photo: boolean; date: string }[];
  drawing?: SharedDrawing;
  notes: Note[];
};
export async function customerAPI<T>(
  endpoint: string,
  payload?: object,
): Promise<T> {
  const r = await fetch("/api/customer/" + endpoint, {
    cache: "no-store",
    ...(payload
      ? {
          method: "POST",
          body: JSON.stringify(payload),
          headers: { "content-type": "application/json", "x-buildai": "1" },
        }
      : {}),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "SERVER");
  return data;
}

export type Card = {
  listed?:boolean;
  gallery?:Sample[]; reviews?:Rating[];
  name: string;
  area: string;
  work: string;
  phone: string;
  link?: string;
  photo: boolean;
};
export type Lead = {
  id: string;
  name: string;
  phone: string;
  area: string;
  work: string;
  at: string;
  status: "new" | "called" | "won" | "closed";
};
export type Inbox = { portfolio?:boolean; paused?:boolean; card: Card; leads: Lead[];ratings?:(Rating&{id:string;visible:number})[] };
