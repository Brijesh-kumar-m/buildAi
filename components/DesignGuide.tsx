import { useEffect, useState, useRef, type RefObject } from "react";
import { ArrowRight, Check, Download, ImagePlus, LoaderCircle, Sparkles, Wallet, X, Undo2 } from "lucide-react";
import { useApp } from "./ui";
import { type Building, type Room, roomName, area, fmt, openings, exterior } from "../domain/plan";
import { type Project, rupees as rs, line, round, today } from "../domain/model";
import { themes, takeoff, designValue } from "../domain/scope";
import { goals, type Goal, type Advice, type Prices, priceComparison } from "../domain/design";
import { teamRequest } from "../domain/team";

type Translate=(en:string,hi:string)=>string;
function explain(e:unknown,l:Translate){
  switch((e as Error).message){
    case "NO_MODEL": return l("AI is unavailable with this account or model.","इस खाते या मॉडल पर AI उपलब्ध नहीं है।");
    case "AI_QUOTA":return l("AI quota reached. Check your plan before retrying.","AI की सीमा पूरी है। दोबारा कोशिश से पहले प्लान जाँचें।");
    case "AI_TIMEOUT":return l("The AI service took too long. No automatic retry.","AI सेवा से समय पर जवाब नहीं आया। अनुरोध अपने आप दोबारा नहीं भेजा जाएगा।");
    case "AI_ACCESS":return l("Check AI API key and model access.","Google AI पर इस खाते की अनुमति जाँचें।");
    case "AUTH":return l("Sign in again.","फिर से लॉगिन करें।");
    case "PLAN":return l("Review the 2D plan first.","पहले 2D नक्शे में बताई कमियाँ देखें।");
    case "WAIT":return l("Please wait a minute before trying again.","एक मिनट बाद फिर कोशिश करें।");
    default:return l("No usable response. Your draft is unchanged.","AI से साफ़ जवाब नहीं मिला। आपका डिज़ाइन सुरक्षित है।");
  }
}
const views=["front","left","right"] as const;
export function DesignGuide({p,model,goal,choose,prices,invalid,index,finish,roomFinish,side,apply,showPrice,goTab}:{
  p:Project;model:Building;goal:Goal;choose:(g:Goal)=>void;prices:Prices;invalid:boolean;index:number;
  finish:number;roomFinish:number;side:number;apply:(a:Advice)=>void;showPrice:(code:string)=>void;goTab:(n:number)=>void;
}){
  const {l,hi,state}=useApp();
  const [pending,wait]=useState(false),[error,fail]=useState(""),[result,put]=useState<Advice>();
  const selected=model.floors.flat()[index];
  const areaFt=fmt(model.floors.reduce((n,rows)=>n+area(rows),0));
  const total=invalid?0:designValue({prices});
  const items=takeoff(model);
  const gap=round(total-p.budget);
  const activeItem=result?items.findIndex(x=>x.code===result.costCode):-1;
  const level=model.floors.findIndex(rows=>rows.includes(selected));
  const windowFt=openings(model.brief,model.floors[level],level).result.get(selected.id)?.window?.size;
  const floor=prices.find(x=>x.code==="floor");
  const paint=prices.find(x=>x.code==="paint");
  const quote=goal==="upkeep"?paint:floor;
  const priceHint=quote && !invalid && quote.rate>1 &&
    priceComparison(prices,quote.code,round(quote.rate-1));
  const target=goal==="upkeep"?l("Paint","पुताई"):l("Flooring","फ़र्श");
  const measured=(goal==="budget"||goal==="upkeep")&&priceHint&&quote
    ? target+" · "+quote.quantity+l(" ft². ₹1 less per ft² would save "," वर्ग फुट। रेट ₹1 घटे तो बचत ")+rs(-priceHint.change)
    : goal==="comfort" && !exterior(selected.type)
      ? roomName(selected,hi)+" · "+selected.w+" × "+selected.h+l(" ft · "," फुट · ")+(windowFt?l("Window width ","खिड़की की चौड़ाई ")+windowFt+l(" ft"," फुट"):l("Check ventilation. No window shown.","खिड़की नहीं दिखी। हवा का रास्ता जाँचें।"))
      : roomName(selected,hi)+" · "+fmt(selected.w*selected.h)+l(" ft² · "," वर्ग फुट · ")+themes[roomFinish].detail[hi?1:0];
  const goalsText={
    budget:l("Lower cost","कम खर्च"),
    comfort:l("Light & air","हवा और रोशनी"),
    upkeep:l("Easy upkeep","कम देखभाल"),
    character:l("Indian character","देसी लुक")
  };
  async function ask(){
    if(pending||invalid||!confirm(l(
      "Send plan measurements, finish choices, budget and rates to Google AI? Check the owner's permission. Usage may cost money.",
      "मकान मालिक की अनुमति है? नक्शे के माप, चुनी सजावट, बजट और रेट Google AI को भेजें? नाम, पता और फ़ोटो नहीं भेजेंगे। शुल्क लग सकता है।"
    )))return;
    wait(true);fail("");
    try{
      put(await teamRequest<Advice>("design-advice",{projectId:p.id,model,prices,roomIndex:index,goal,hi,finish,roomFinish,side:views[side],consent:true}));
    }catch(e){fail(explain(e,l))}finally{wait(false)}
  }
  const theme=(i:number)=>hi?themes[i].hi:themes[i].en;
  return <section className="smartDesign">
    <div className="sdIntro">
      <div>
        <h2><Sparkles size={18}/>{l("Design for your site","आपके घर के लिए सुझाव")}</h2>
        <span>{model.brief.width} × {model.brief.depth} {l("ft plot","फुट प्लॉट")} · {areaFt} {l("ft² inside","वर्ग फुट अंदर")} · {model.floors.length} {l("levels","मंज़िल")}</span>
      </div>
      <div className="sdTotal">
        <strong>{invalid?"—":rs(total)}</strong>
        <span>{invalid?l("Check rates","रेट जाँचें"):p.budget?gap>0?rs(gap)+l(" above budget"," बजट से ऊपर"):rs(-gap)+l(" under budget"," बजट में बाकी"):l("Before tax","टैक्स से पहले")}</span>
      </div>
    </div>
    <div className="sdControls">
      <div role="group" aria-label={l("Priority","प्राथमिकता")}>
        {goals.map(g=><button key={g} type="button" disabled={pending} aria-pressed={goal===g} onClick={()=>choose(g)}>{goalsText[g]}</button>)}
      </div>
      <button className="btn sdAsk" type="button" disabled={invalid||pending||state.user.demo} onClick={ask}>
        {pending?<LoaderCircle className="photoSpin" size={17}/>:<Sparkles size={17}/>}
        {pending?l("Reviewing…","जाँच रहे हैं…"):l("Get design tips","डिज़ाइन सुझाव लें")}
      </button>
    </div>
    <div className="sdHint">
      <button type="button" className="textlink" onClick={()=>{
        if(!document.querySelector(".sdPhoto"))goTab(0);
        requestAnimationFrame(()=>document.querySelector(".sdPhoto")?.scrollIntoView({block:"start"}));
      }}><ImagePlus size={16}/>{l("See the finished look","घर का फाइनल लुक देखें")} <ArrowRight size={14}/></button>
      <span>{measured}</span>
      {(goal==="budget"||goal==="upkeep") && priceHint && quote &&
        <button type="button" className="textlink" onClick={()=>showPrice(quote.code)}>{l("Compare rates","रेट मिलाएँ")} <ArrowRight size={14}/></button>}
    </div>
    {state.user.demo&&<small>{l("AI requires a private account.","AI के लिए अपना लॉगिन खोलें।")}</small>}
    {error&&<>
      <small role="alert">{error}</small>
      <div className="sdResult"><b>{l("Tip from this plan","आपके नक्शे से सुझाव")}</b>
        {goal==="comfort"?windowFt?
          l("Leave the full window width clear of tall furniture.","खिड़की की पूरी चौड़ाई के सामने ऊँची अलमारी न रखें।"):
          l("Check air circulation with the engineer before fixing furniture.","फ़र्नीचर तय करने से पहले इंजीनियर से हवा का रास्ता जाँचें।"):
        goal==="character"?l("Try the Indian finish. Compare the wood and terracotta colours in daylight.","देसी लुक चुनें। लकड़ी और गेरुए रंग को दिन की रोशनी में मिलाकर देखें।"):
        goal==="upkeep"?l("Compare washable paint quotes with the same number of coats and labour included.","धुलने वाले पेंट के रेट में बराबर कोट और मज़दूरी जोड़कर मिलाएँ।"):
        l("Check two flooring quotes including laying, cuts and delivery.","दो दुकानों से फ़र्श का रेट लें। कटाई, बिछाई और ढुलाई भी जुड़वाएँ।")}
      </div>
    </>}
    {result&&<div className="sdResult" aria-live="polite">
      <div className="buildRow"><b>{l("Design tips","डिज़ाइन सुझाव")} · {goalsText[goal]}</b><button aria-label={l("Close advice","सुझाव बंद करें")} onClick={()=>put(undefined)}><X size={18}/></button></div>
      <div className="sdIdeas">
        <article><b>{l("Exterior","बाहर")} · {theme(result.finish)}</b><p>{result.exterior}</p><button className="textlink" onClick={()=>goTab(0)}>{l("See elevation","बाहर देखें")} <ArrowRight size={14}/></button></article>
        <article><b>{roomName(selected,hi)} · {theme(result.roomFinish)}</b><p>{result.interior}</p><button className="textlink" onClick={()=>goTab(1)}>{l("View room","कमरा देखें")} <ArrowRight size={14}/></button></article>
        {activeItem>=0&&<article><b>{hi?items[activeItem].hi:items[activeItem].en} · {rs(line(prices[activeItem]))}</b><p>{result.purchase}</p><button className="textlink" onClick={()=>showPrice(result.costCode)}>{l("Compare quotes","रेट मिलाएँ")} <ArrowRight size={14}/></button></article>}
      </div>
      {(result.finish!==finish||result.roomFinish!==roomFinish)&&<button className="btn" onClick={()=>apply(result)}><Check size={16}/>{l("Try both finishes in draft","सुझाई सजावट लगाकर देखें")}</button>}
      <small>{l("Finish ideas only. Check with your engineer. Rates only change when you edit them.","सजावट के सुझाव हैं। इंजीनियर से जाँच लें। रेट बदलने पर ही खर्च बदलेगा।")}</small>
    </div>}
  </section>
}

export function CompareRates({model,prices,code,setCode,apply}:{
  model:Building; prices:Prices; code:string;setCode:(c:string)=>void;apply:(x:Prices)=>void
}){
  const {l,hi,v}=useApp();
  const items=takeoff(model);
  const [input,setInput]=useState("");
  const [undo,remember]=useState<{before:Prices;after:Prices}>();
  const i=Math.max(0,items.findIndex(x=>x.code===code));
  const price=prices[i],item=items[i];
  if(!price||!item)return null;
  const comparison=priceComparison(prices,price.code,Number(input));
  return <div className="sdQuote" id="quote-check">
    <h3><Wallet size={17}/>{l("Compare a supplier quote","दूसरा रेट मिलाएँ")}</h3>
    <div className="sdFields">
      <label>{l("Item","काम")}<select value={price.code} onChange={e=>{setCode(e.target.value);setInput("")}}>{items.map(x=><option key={x.code} value={x.code}>{hi?x.hi:x.en}</option>)}</select></label>
      <label>{l("Other rate","दूसरा रेट")} ₹ / {v(item.unit)}<input type="number" inputMode="decimal" min=".01" max="1000000" step=".01" value={input} placeholder={String(price.rate)} onChange={e=>setInput(e.target.value)}/></label>
    </div>
    <span>{price.quantity} {v(item.unit)} × {rs(price.rate)} = <b>{rs(line(price))}</b></span>
    {input && !comparison && <small role="alert">{l("Enter a positive rate with up to two decimal places.","सही रेट भरें। दशमलव के बाद दो अंक तक रखें।")}</small>}
    {comparison && <>
      <div className="sdCostDiff"><strong>{comparison.change===0?l("Same price","खर्च बराबर"):rs(Math.abs(comparison.change))+(comparison.change<0?l(" less"," कम"):l(" more"," ज़्यादा"))}</strong>
        <span>{l("New total","नया कुल")} {rs(comparison.total)}</span></div>
      <button className="btn" disabled={!comparison.change} onClick={()=>{
        remember({before:prices,after:comparison.next}); apply(comparison.next);setInput("");
      }}>{l("Use this rate in draft","कच्चे अनुमान में यह रेट रखें")}</button>
    </>}
    {undo?.after===prices&&<button className="textlink" onClick={()=>{apply(undo.before);remember(undefined);setInput("")}}><Undo2 size={15}/>{l("Restore previous rate","पुराना रेट वापस रखें")}</button>}
    <small>{l("Compare the same grade and unit, including labour and delivery.","एक ही क्वालिटी और माप में सामान, मज़दूरी और ढुलाई मिलाकर रेट जाँचें।")}</small>
  </div>
}

// Capture only the generated drawing. Never take a screenshot of the project.
async function png(svg:SVGSVGElement,frame:string){
  if(frame){
    const img=new Image();img.src="data:image/jpeg;base64,"+frame;await img.decode();
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=384;
    canvas.getContext("2d")!.drawImage(img,0,0,512,384);
    return canvas.toDataURL("image/png").split(",")[1];
  }
  const copy=svg.cloneNode(true) as SVGSVGElement;
  const wide=svg.viewBox.baseVal.width>=svg.viewBox.baseVal.height;
  const w=wide?512:384,h=wide?384:512;
  copy.setAttribute("width",String(w));copy.setAttribute("height",String(h));
  const blob=new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml;charset=utf-8"});
  const src=URL.createObjectURL(blob);
  try{
    const img=new Image();img.src=src;await img.decode();
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d")!;ctx.fillStyle="#faf8f3";ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
    return canvas.toDataURL("image/png").split(",")[1];
  }finally{URL.revokeObjectURL(src)}
}
export function Picture({projectId,model,goal,finish,room,side,target,children}:{
  children:React.ReactNode;
  projectId:string;model:Building;goal:Goal;finish:number;room?:Room;side:number;target:RefObject<HTMLDivElement|null>;
}){
  const {busy,l,save,hi,state}=useApp();
  const [working,work]=useState(false),[error,fail]=useState(""),[photo,setPhoto]=useState(""),[saved,mark]=useState("");
  const [frame,preview]=useState<string|null>(null);
  const [view,show]=useState<"model"|"photo"|"drawing">("model");
  const ref=useRef(false);
  const photoArea=useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    const render = () => {
      if (signal.aborted) return;
      import("./FinalView")
        .then(m => signal.aborted ? "" : m.finalView(model, finish, side, room, signal))
        .then(img => { if (!signal.aborted) preview(img || ""); })
        .catch(() => { if (!signal.aborted) preview(""); });
    };
    // On phones, someone checking rates may never scroll down to the preview.
    const area = photoArea.current;
    if (area && window.matchMedia("(max-width: 760px)").matches &&
        "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        render();
      }, { rootMargin: "0px 0px -64px 0px" });
      observer.observe(area);
      return () => {
        observer.disconnect();
        controller.abort();
      };
    }
    render();
    return () => controller.abort();
  }, [model, room, side, finish]);
  const name=room?roomName(room,hi):[l("Front","सामने"),l("Left","बायाँ"),l("Right","दायाँ")][side];
  async function generate(){
    const svg=target.current?.querySelector<SVGSVGElement>(room?"svg.roomPreview":"svg.facade");
    if(!svg||ref.current||!confirm(l(
      "Send this drawing, its dimensions and style to Google AI? Owner permission required. Image generation can be billable.",
      "इस दृश्य का चित्र, माप और स्टाइल Google AI को भेजें? मालिक की अनुमति ज़रूरी है। तस्वीर बनाने का शुल्क लग सकता है।"
    )))return;
    ref.current=true;work(true);fail("");
    try{
      const data=await teamRequest<{image:string;state:string}>("render",{
        projectId,space:room?.type??"Exterior",style:["modern","natural","indian"][finish],
        reference:await png(svg,frame||""),evening:false,externalConsent:true,
        drawing:{view:room?"room":views[side],width:room?.w??model.brief.width,depth:room?.h??model.brief.depth,
          levels:model.floors.length,finish,goal,perspective:!!frame}
      });
      if(data.state!=="ready"||!data.image)throw Error("AI_FAILED");
      setPhoto(data.image);show("photo");
      photoArea.current?.scrollIntoView({block:"start"});mark(prev=>prev==="photo"?"":prev);
    }catch(e){fail(explain(e,l))}finally{ref.current=false;work(false)}
  }
  const ai=view==="photo";
  const current=ai?photo:view==="model"?frame:"";
  const src="data:image/jpeg;base64,"+current;
  const file=ai?"BuildAI-concept.jpg":"BuildAI-preview.jpg";
  async function keep(){
    if(!current||busy||saved===view)return;
    const id=await save({action:"save",projectId,kind:"document",
      data:{date:today(),name:((ai?"AI":"3D")+" · "+name+" · "+themes[finish].hi).slice(0,120),category:"Drawing",notes:l("Concept only. Check the approved plan.","अनुमानित लुक। माप मंज़ूर नक्शे में जाँचें।")},
      upload:{name:file,data:current}});
    if(id)mark(view);
  }
  return <div className="sdPhoto" ref={photoArea}>
    <div className="buildRow">
      <b>{l("Home Preview","घर की झलक")} · {name}</b>
      <div className="buildMini">
        <button type="button" aria-pressed={view==="model"} onClick={()=>show("model")}>{l("3D look","3D लुक")}</button>
        <button type="button" aria-pressed={view==="drawing"} onClick={()=>show("drawing")}>{l("Drawing","ड्रॉइंग")}</button>
        {photo&&<button type="button" aria-pressed={ai} onClick={()=>show("photo")}>{l("AI photo","AI फ़ोटो")}</button>}
      </div>
    </div>
    {view==="model"&&frame===null&&<div className="sdLoading" role="status"><LoaderCircle className="photoSpin"/>{l("Building your 3D preview…","नक्शे से 3D लुक तैयार हो रहा है…")}</div>}
    {view==="model"&&frame===""&&<small>{l("3D unavailable on this device. Showing the drawing.","इस डिवाइस पर 3D नहीं खुला। ड्रॉइंग देख सकते हैं।")}</small>}
    <div hidden={!!current||(view==="model"&&frame===null)}>{children}</div>
    {current&&<>
      <img src={src} alt={(ai?l("AI illustration","AI तस्वीर"):l("3D preview","3D झलक"))+" · "+name}/>
      <small>{ai?l("AI concept. Details may differ. Save before switching designs.","AI का अनुमान है। माप और बारीकियाँ बदल सकती हैं। डिज़ाइन बदलने से पहले सेव करें।"):l("Free 3D preview from this plan. Surroundings are illustrative.","नक्शे से बनी मुफ़्त 3D झलक। आसपास का दृश्य उदाहरण है।")}</small>
      <div className="actions"><a className="btn" href={src} download={file}><Download size={16}/>{l("Download","डाउनलोड")}</a>
      <button className="btn" disabled={saved===view||busy} onClick={keep}>{saved===view?l("Saved to files","फ़ाइल में सेव है"):l("Save to site","साइट पर सेव करें")}</button></div>
    </>}
    <div className="sdGenerate">
      <button className="btn primary" disabled={working||busy||state.user.demo||frame===null} onClick={generate}>
        {working?<LoaderCircle className="photoSpin" size={18}/>:<ImagePlus size={18}/>}
        {working?l("Creating…","तस्वीर बन रही है…"):photo?l("New AI photo","नई AI फ़ोटो बनाएँ"):l("Create realistic image","फ़ोटो जैसा लुक बनाएँ")}
      </button>
      <small>{working?l("Stay on this view.","इसी दृश्य पर रुकें।"):l("Google AI · Only with your approval. Charges may apply.","Google AI · आपकी मंज़ूरी पर ही। शुल्क लग सकता है।")}</small>
    </div>
    {error&&<small role="alert">{error}</small>}
    {!room&&<details className="sdSample">
      <summary>{l("See a sample · 3D to photo","नमूना देखें · 3D से फ़ोटो तक")}</summary>
      <p>{l("Example from a three-storey demo house. Your own design will vary.","यह तीन मंज़िल के डेमो घर का उदाहरण है। आपकी साइट का लुक अलग होगा।")}</p>
      <div>
        <figure><img loading="lazy" src="/preview-example.webp" alt={l("Demo 3D view","डेमो का 3D दृश्य")}/><figcaption>{l("3D preview","3D झलक")}</figcaption></figure>
        <figure><picture><source media="(max-width: 760px)" srcSet="/storeys-mobile.webp"/><img loading="lazy" src="/finished-example.webp" alt={l("Demo photo concept","डेमो की AI तस्वीर")}/></picture><figcaption>{l("Illustrative AI finish","AI से बना नमूना")}</figcaption></figure>
      </div>
    </details>}
  </div>
}
