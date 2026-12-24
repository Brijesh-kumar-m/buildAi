import { useMemo, useState, useRef, useEffect } from "react";
import { Box, DraftingCompass, Check, Save } from "lucide-react";
import { type Project, line, sum, rupees, today } from "../domain/model";
import { fromProject, hindiLevel, type Building } from "../domain/plan";
import { analyse, reasons } from "../domain/choices";
import { takeoff } from "../domain/scope";
import { study } from "../domain/study";
import { useApp, tr } from "./ui";
import { modelLoader } from "./ModelLoader";
import PlanDrawing from "./PlanDrawing";
import { PrayerNote } from "./PrayerNote";
const {Model:Preview}=modelLoader(()=>import("./Customer3D"));

export type Proposal={models:Building[];version:number;selected:number;view3d:boolean};
export function AgentPlan({proposal,site,select,saved,blocked}:{
 proposal:Proposal;site?:Project;select:(index:number,view3d:boolean)=>void;saved:()=>void;blocked:boolean
}){
 const {hi,l,busy,save,state}=useApp();
 const {models,selected,view3d}=proposal;
 const model=models[selected], b=model.brief;
 const [floor,level]=useState(0);
 const [create,setCreate]=useState(false),[schedule,setSchedule]=useState(false);
 const [confirming,show]=useState(false);
 const approval=useRef<HTMLFormElement>(null);
 useEffect(()=>{if(confirming)approval.current?.scrollIntoView({block:"nearest"})},[confirming]);
 const details=useMemo(()=>models.map(analyse),[models]);
 const metrics=details[selected];
 const price=useMemo(()=>site?study(site,model).items:takeoff(model),[site,model]);
 const cost=sum(price,line);
 const sizes=site&&fromProject(site);
 const matches=!!site&&sizes?.width===b.width&&sizes.depth===b.depth;
 const isNew=!matches||create;
 const stale=proposal.version!==state.version;
 const label=l("Option ","विकल्प ")+"AB"[selected];
 const rooms=b.beds+l(" bedrooms"," बेडरूम")+" · "+b.baths+l(" baths"," बाथरूम");
 const area=b.width+" × "+b.depth+l(" ft"," फुट")+" · "+b.floors+l(" floors"," मंज़िल");
 const drawing=<PlanDrawing model={model} floor={floor} hi={hi} miniature/>;
 return <section className="agPlan">
  <div className="agPlanHead"><strong>{area}</strong><span>{rooms}</span></div>
  <small>{l("Road · ","सड़क · ")}{tr(b.road,hi)}{b.parking&&l(" · Parking"," · पार्किंग")}{b.pooja&&l(" · Prayer room"," · पूजा घर")}</small>
  <div className="agOptions">
   {models.map((m,i)=><button key={i} disabled={busy||blocked} aria-pressed={selected===i} onClick={()=>{level(0);show(false);select(i,view3d)}}>
    <b>{l("Option ","विकल्प ")}{"AB"[i]} {selected===i&&<Check size={15}/>}</b>
    <small>{reasons(details[i],details,hi)||details[i].windows+l(" windows"," खिड़कियाँ")}</small>
   </button>)}
  </div>
  <div className="agTools">
    <div className="agSwitch">
    <button disabled={blocked} aria-pressed={!view3d} onClick={()=>select(selected,false)}><DraftingCompass size={16}/>2D</button>
    <button disabled={blocked} aria-pressed={view3d} onClick={()=>select(selected,true)}><Box size={16}/>3D</button>
    </div>
    {b.floors>1&&<select aria-label={l("Floor","मंज़िल")} value={floor} onChange={e=>level(+e.target.value)}>
    {model.floors.map((_,i)=><option value={i} key={i}>{hi?hindiLevel(i):i?"Floor "+i:"Ground"}</option>)}</select>}
  </div>
  {view3d?<div className="agModel"><Preview key={selected} d={{model,rooms:{},finish:0}} hi={hi} f={floor} level={level} preview={drawing}/></div>:
    <div className="agPaper"><PlanDrawing model={model} floor={floor} hi={hi}/></div>}
  <div className="agData">
    <span>{metrics.inside} ft² · {metrics.windows}{l(" windows"," खिड़कियाँ")}</span>
    <strong>{l("Estimate ","अनुमान ")}{rupees(cost)}</strong>
  </div>
  <details><summary>{l("Cost breakdown and plan checks","खर्च का हिसाब और नक्शे की जाँच")}</summary>
    {price.map(row=><div className="agData" key={row.code}><span>{hi?row.hi:row.en} · {row.quantity} {row.unit}</span><b>{rupees(line(row))}</b></div>)}
    <PrayerNote model={model} hi={hi}/>
    <small>{l("Indicative rates. Confirm local prices, measurements and permits with your engineer.","रेट अनुमानित हैं। स्थानीय भाव, असली माप और नियम इंजीनियर से जँचवाएँ।")}</small>
  </details>
  <small>{l("Concept only. Engineer approval required before construction.","यह शुरुआती नक्शा है। निर्माण से पहले इंजीनियर की मंज़ूरी ज़रूरी है।")}</small>
  {stale?<p role="alert">{l("Records changed. Generate a fresh plan.","रिकॉर्ड बदल गए हैं। फिर से नक्शा बनवाएँ।")}</p>:
   !confirming?<button className="btn primary" disabled={busy||blocked} onClick={()=>show(true)}><Save size={16}/>{matches?l("Save selected draft","चुना नक्शा सेव करें"):l("Create a project with this plan","इस नक्शे से नया प्रोजेक्ट बनाएँ")}</button>:
   <form ref={approval} className="agConfirm" onSubmit={async e=>{
     e.preventDefault();
     if(busy||stale||blocked)return;
     const data=new FormData(e.currentTarget);
     const name=String(data.get("name")||"").trim(),customer=String(data.get("customer")||"").trim();
     if(isNew&&(!name||!customer))return;
     if(!confirm([isNew?name:site!.name,label,area,rooms,isNew&&schedule?l("10 scheduled tasks","10 कामों की समय-सारणी"):"",l("Confirm and save?","मंज़ूरी देकर सेव करें?")].filter(Boolean).join("\n")))return;
     if(isNew){
       await save({action:"agentProject",data:{model,name,customer,budget:Number(data.get("budget")),confirmed:true,
        ...(schedule?{schedule:{start:data.get("start"),days:Number(data.get("days"))}}:{})}},"plan");
     }else if(site&&await save({action:"saveSet",projectId:site.id,data:{models:[model]}}))saved();
   }}>
    <b>{label} · {area}</b>
    {matches&&!b.boundary&&<label className="agCheck"><input type="checkbox" checked={create} onChange={e=>setCreate(e.target.checked)}/>{l("Use a new project instead","अलग प्रोजेक्ट में रखें")}</label>}
    {isNew?<><label>{l("Project name","प्रोजेक्ट का नाम")}<input name="name" required pattern=".*\S.*" maxLength={120}/></label>
    <label>{l("New customer name","नए ग्राहक का नाम")}<input name="customer" required pattern=".*\S.*" maxLength={120}/></label>
    <label>{l("Budget ₹ (optional)","बजट ₹ (ज़रूरी नहीं)")}<input type="number" name="budget" min="0" max="100000000000"/></label>
    <label className="agCheck"><input type="checkbox" checked={schedule} onChange={e=>setSchedule(e.target.checked)}/>{l("Add 10 tasks from site preparation to handover","साइट की तैयारी से चाबी सौंपने तक 10 काम भी जोड़ें")}</label>
    {schedule&&<><label>{l("Start date","शुरुआत")}<input name="start" type="date" defaultValue={today()} required/></label>
    <label>{l("Days per task","हर काम के दिन")}<input name="days" type="number" min="1" max="365" defaultValue={7} required/></label></>}
    </>:<p>{site?.name} · {l("Save a draft without changing existing approvals.","चुना नक्शा ड्राफ्ट में रहेगा। पुरानी मंज़ूरी नहीं बदलेगी।")}</p>}
    <div className="agActions"><button className="btn" type="button" disabled={busy} onClick={()=>show(false)}>{l("Cancel","रद्द करें")}</button>
    <button className="btn primary" disabled={busy||blocked}>{l("Approve and save","मंज़ूरी देकर सेव करें")}</button></div>
   </form>}
 </section>
}
