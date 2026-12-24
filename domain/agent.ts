import { z } from "zod";
import { analyse, quality, type Focus, type Learning } from "./choices";
import { candidates } from "./layout";
import { of, openTask, rupees, sum, type Project } from "./model";
import { briefSchema, directions, fromProject, geometry, numbers, prayerConflict, readBrief, review, type Brief } from "./plan";

// Model output never specifies a write, an account, prices, coordinates or approval.
export const interpretation = z.object({
  intent: z.enum(["plan","summary","payments","expense","stock","labour","tasks","risk","estimate","progress","all","help"]),
  changes: z.object({
    width:z.number().positive(), depth:z.number().positive(), floors:z.number().int(),
    beds:z.number().int(), baths:z.number().int(), road:z.enum(directions),
    parking:z.boolean(), pooja:z.boolean(), store:z.boolean(), garden:z.boolean(),
    balcony:z.boolean(), dining:z.boolean(), kitchen:z.boolean(),
  }).partial().strict().default({}),
  reply:z.string().trim().min(1).max(1500).optional(),
  focus:z.enum(["balanced","light","privacy","bed","space"]).optional(),
}).strict();
export type Interpretation = z.infer<typeof interpretation>;

const sizes = [[20,40,1,2],[25,50,2,3],[30,40,1,2],[30,50,3,4],[35,55,2,4],[40,60,2,4]];
const defaultPlot: Brief = {
  width:30,depth:50,floors:1,beds:2,baths:2,road:"Unspecified",parking:false,pooja:true,
  front:0,left:0,right:0,rear:0,kitchen:true,garden:false,balcony:false,dining:false,store:false,stairs:false,
};
function example(previous?:Brief):Brief {
  const choices=sizes.filter(([w,d])=>w!==previous?.width||d!==previous?.depth);
  const [width,depth,floors,beds]=choices[Math.floor(Math.random()*choices.length)];
  return {...defaultPlot,width,depth,floors,beds,road:"North",parking:true,stairs:floors>1};
}

export function planRequest(text:string, prior?:Brief, project?:Project, remote?:Interpretation, learning?:Learning) {
  const raw=numbers(text);
  const normalized=raw.replace(/नक़्श|नक़्श/g,"नक्श")
    .replace(/(एक|दो|तीन|चार|\bek|\bdo|\bteen|\bchar|\bone|\btwo|\bthree|\bfour)(?=\s+(?:bhk|bed|floor|man[jz]|kamr|bath|मंज|बेड|कमर|बाथ|तल))/g,
      n=>/एक|ek|one/.test(n)?"1":/दो|do|two/.test(n)?"2":/तीन|teen|three/.test(n)?"3":"4")
    .replace(/(\d)\s*(?:man[jz]il|मंजिल|मंज़िल)/g,"$1 floor")
    .replace(/(\d)\s*(?:kamre|kamra|rooms?|कमरा)/g,"$1 bed")
    .replace(/(\d)\s*(?:feet|फीट|फुट|ft)?\s*(?:गुणा|बाई|into|bai)\s*(\d)/g,"$1x$2")
    .replace(/(\d)\s*feet/g,"$1 ft")
    .replace(/(\d)\s*storey/g,"$1 floor")
    .replace(/(?:हटा(?:ओ|ना| दो)|निकालो|hata(?:o| do)|remove|drop)\s+(parking|पूजा|पार्किंग|puja|pooja|garden|balcony|बालकनी|बगीचा)/g,"no $1")
    .replace(/(parking|पूजा(?: घर)?|पार्किंग|puja|pooja|garden|balcony|बालकनी|बगीचा)\s+(?:हटा|निकालो|hata|remove)/g,"no $1");
  const increase=/(?:एक|1) (?:और मंज़?िल|मंज़?िल और)|one more floor|add (?:a|one|1) floor|ek (?:aur man[jz]il|man[jz]il (?:aur|badha))/.test(raw);
  const lessFloor=/(?:एक|1|ek|one) (?:मंज़?िल|man[jz]il|floor) (?:कम|हटा|kam|less)|remove (?:one|a) floor/.test(raw);
  const addRoom=/(?:एक|1|ek|one) (?:कमरा|बेडरूम|kamra|room|bedroom)(?: और| aur| जोड़| badha| add)|(?:एक और|ek aur|one more|add a) (?:कमरा|बेडरूम|kamra|room|bedroom)/.test(raw);
  const random=/random|रैंडम|नमूना|sample|कोई भी|koi bhi/.test(normalized);
  const newSite=random||/नया प्रोजेक्ट|नई साइट|new (project|site)|naya project|independent/.test(normalized);
  const patch={...(remote?.intent==="plan"?remote.changes:{}),...readBrief(normalized)};
  const targetFocus:Focus=/रोशनी|हवा|light|roshni/.test(normalized)?"light":
    /प्राइवेसी|privacy/.test(normalized)?"privacy":/कम दीवार|खुला|open plan|space/.test(normalized)?"space":
    /बड़ा बेडरूम|larger bed/.test(normalized)?"bed":remote?.focus??"balanced";
  const plan=increase||lessFloor||addRoom||newSite||remote?.intent==="plan"||
    /नक्श|नकश|naksh|naksa|नक्सा|floor\s*plan|\bplan\b|घर बना|ghar bana|house design|मकान बना|\bbhk\b|\d\s*bhk/.test(normalized)||
    patch.width!==undefined||!!prior&&(!!Object.keys(patch).length||targetFocus!=="balanced"||/दूसरा|another|अलग विकल्प/.test(normalized));
  if(!plan)return;
  const saved=project && of(project,"plan")[0]?.model.brief;
  const site=project&&fromProject(project);
  const base=random?example(prior):newSite?defaultPlot:prior??saved??site??defaultPlot;
  if(/मीटर|गज|\bmet(?:re|er)|\byards?\b|\d\s*(?:m|yd)\b/.test(normalized))return {error:"unit"} as const;
  if(((!newSite&&project&&["Irregular","Other"].includes(project.shape))||/irregular|टेढ़|टेढ|तिरछ|त्रिकोण|triang|l[- ]shape/.test(normalized))&&!base.boundary)
    return {error:"corners"} as const;
  if(base.boundary&&((patch.width!==undefined&&patch.width!==base.width)||(patch.depth!==undefined&&patch.depth!==base.depth)))
    return {error:"corners"} as const;
  if(increase)patch.floors=base.floors+1;
  if(lessFloor)patch.floors=base.floors-1;
  if(addRoom)patch.beds=base.beds+1;
  const requested={...base,...patch};
  if(patch.floors!==undefined)requested.stairs=patch.floors>1||!!patch.stairs;
  const parsed=briefSchema.safeParse(requested);
  if(!parsed.success)return {error:"size"} as const;
  const brief=parsed.data;
  const models=candidates(brief).filter(m=>!geometry(m)&&!review(m).length&&!prayerConflict(m))
    .map(model=>({model,metrics:analyse(model)}))
    .sort((a,b)=>quality(b.metrics,targetFocus,learning)-quality(a.metrics,targetFocus,learning));
  if(!models.length)return {error:"fit"} as const;
  if(prior&&/दूसरा|another|अलग विकल्प/.test(normalized)&&models.length>1)models.push(models.shift()!);
  return {brief,choices:models.slice(0,2),newSite} as const;
}

export function overview(projects:Project[],hi:boolean) {
  const sites=projects.filter(x=>!x.archived);
  const money=(field:"pending"|"spent"|"received")=>rupees(sum(sites,p=>p.totals[field]));
  const jobs=sites.reduce((total,p)=>total+of(p,"task").filter(openTask).length,0);
  return [
    sites.length+(hi?" साइटें · बाकी काम ":" sites · Open tasks ")+jobs,
    (hi?"मिले ":"Received ")+money("received")+" · "+(hi?"खर्च ":"Spent ")+money("spent"),
    (hi?"ग्राहकों से बाकी ":"Receivables ")+money("pending"),
    ...sites.map(p=>p.name+" · "+p.totals.progress+"% · "+(hi?"बाकी ":"Due ")+rupees(p.totals.pending))
  ].join("\n");
}
