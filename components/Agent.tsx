import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from "react";
import {ArrowUp, Mic, MicOff, Sparkles, Plus, History, House, ClipboardList, PencilLine, LayoutDashboard, Copy, Check, Trash2, Globe, Layers, ArrowUpRight, Square} from "lucide-react";
import {Modal,useApp,type Page} from "./ui";
import {overview,planRequest,type Interpretation} from "../domain/agent";
import {answer} from "../domain/assistant";
import {proposals} from "../domain/office";
import {today,rupees,sum,line} from "../domain/model";
import {takeoff} from "../domain/scope";
import {study} from "../domain/study";
import {AgentPlan,type Proposal} from "./AgentPlan";
import "../app/agent.css";

type Turn={question:string;answer:string;plan?:Proposal;link?:Page;source?:string};
export type Thread={id:string;site:string;turns:Turn[]};
type Pending={text:string;site:string;version:number;day:string;labels:string[]};
const empty=(site:string):Thread=>({site,id:crypto.randomUUID(),turns:[]});
const pages:[RegExp,Page][]=[
 [/3d|थ्री डी/i,"3d"],[/2d|नक्श|naksh|naksa/i,"plan"],[/design|डिज़ाइन|डिजाइन/i,"design"],
 [/लेबर|मज़दूर|labou?r|lebar/i,"labour"],[/stock|सामान|मटेरियल|materials?|स्टॉक/i,"materials"],
 [/payments?|पेमेंट|बकाया/i,"payments"],[/खर्च|expense/i,"expenses"],[/tasks?|काम/i,"tasks"],
 [/estimate|boq|अनुमान|लागत/i,"estimate"],[/progress|प्रगति|प्रोग्रेस/i,"progress"],
 [/diary|डायरी/i,"site"],[/documents?|फ़ाइल|फोटो/i,"documents"],[/ग्राहक|clients?/i,"clients"],
 [/dashboard|डैशबोर्ड/i,"home"],[/sites?|projects?|साइट|प्रोजेक्ट/i,"projects"]
];
const intents={payments:"payment pending",expense:"expense summary",stock:"stock",labour:"labour",tasks:"tasks",risk:"risks",estimate:"estimate",summary:"summary",progress:"progress"};
function asCommand(text:string){
 return text.replace(/\b(?:aur|fir|phir)\b/gi,"और").replace(/\b(?:kharcha?|karc[h]?a)\b/gi,"खर्च")
 .replace(/\b(?:mile|mila|mili)\b/gi,"मिले").replace(/\bkaam\b/gi,"काम");
}
async function askRouter(body:object,signal:AbortSignal){
 const res=await fetch("/api/agent",{method:"POST",headers:{"content-type":"application/json","x-buildai":"1"},body:JSON.stringify(body),signal});
 if(!res.ok)throw Error();
 return await res.json() as {enabled?:boolean;interpretation?:Interpretation};
}

export default function Agent({threads,update}:{threads:Thread[],update:Dispatch<SetStateAction<Thread[]>>}){
 const {state,p,hi,l,go,save,busy,title}=useApp();
 const sites=state.projects.filter(x=>!x.archived);
 const defaultId=p&&!p.archived?p.id:sites[0]?.id??"";
 const [current,setCurrent]=useState<Thread>(()=>threads.find(t=>p?t.site===defaultId:!t.site||sites.some(s=>s.id===t.site))??empty(defaultId));
 const [history,list]=useState(false),[q,input]=useState(""),[loading,wait]=useState(""),[online,enable]=useState(false),[available,allow]=useState(false);
 const [draft,prepare]=useState<Pending>(),[confirmed,check]=useState<number[]>([]);
 const [copied,mark]=useState(-1),[hint,tell]=useState("");
 const controller=useRef<AbortController|null>(null),box=useRef<HTMLTextAreaElement>(null),feed=useRef<HTMLDivElement>(null);
 const site=sites.find(s=>s.id===current.site);
 const turns=current.turns;
 const previous=[...turns].reverse().find(t=>t.plan)?.plan;
 // Only include previously shared messages from this opt-in period.
 const shared=useRef<{question:string,reply?:string}[]>([]);
 const locked=busy||!!loading;
 const stale=draft&&(draft.version!==state.version||draft.day!==today()||draft.site!==site?.id);
 function remember(next:Thread){
   setCurrent(next);
   update(old=>[next,...old.filter(t=>t.id!==next.id)].slice(0,12));
 }
 function append(turn:Turn,scope=current.site){
   if(scope!==current.site){
     shared.current=[];enable(false);
     remember({...empty(scope),turns:[turn]});
   }else remember({...current,turns:[...turns,turn].slice(-32)});
 }
 function reset(next:Thread){
   if(locked)return;
   shared.current=[];speech.current?.abort();setCurrent(next);input("");list(false);tell("");prepare(undefined);check([]);mark(-1);enable(false);
 }
 useEffect(()=>{
   const ac=new AbortController();
   if(!state.user.demo)askRouter({op:"status"},ac.signal).then(x=>allow(!!x.enabled)).catch(()=>{});
   return ()=>{ac.abort();controller.current?.abort()};
 },[]);
 useEffect(()=>{
   const el=feed.current;
   if(!el)return;
   const last=el.querySelector<HTMLElement>(".agTurn:last-of-type");
   el.scrollTop=history?0:loading||draft?el.scrollHeight:last?last.offsetTop-8:0;
 },[turns.length,turns[turns.length-1]?.question,loading,draft,history,current.id]);
  const [listening, listen] = useState(false),
    [voiceNote, voiceError] = useState("");
  type Speech = {
    start: () => void;
    abort: () => void;
    lang: string;
    onresult: (e: { results: { transcript: string }[][] }) => void;
    onend: () => void;
    onerror: () => void;
  };
  const speech = useRef<Speech | null>(null);
  useEffect(
    () => () => {
      speech.current?.abort();
    },
    [],
  );
  function dictate() {
    if (listening) {
      speech.current?.abort();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Engine = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    const failed = () => {
      listen(false);
      voiceError(
        l(
          "Speech input unavailable. Type or use your keyboard mic.",
          "आवाज़ उपलब्ध नहीं है। टाइप करें या कीबोर्ड का माइक इस्तेमाल करें।",
        ),
      );
    };
    if (!Engine) return failed();
    if (
      !confirm(
        l(
          "Your browser may send audio to its speech service. Start dictation? Review the text before sending.",
          "ब्राउज़र आवाज़ अपनी स्पीच सेवा को भेज सकता है। माइक चालू करें? भेजने से पहले शब्द जाँच लें।",
        ),
      )
    )
      return;
    try {
      const recognition = new Engine();
      speech.current = recognition;
      recognition.lang = hi ? "hi-IN" : "en-IN";
      recognition.onresult = (e) =>
        input(e.results[0][0].transcript.slice(0, 500));
      recognition.onend = () => listen(false);
      recognition.onerror = failed;
      listen(true);
      voiceError("");
      recognition.start();
    } catch {
      failed();
    }
  }
 function revise(index:number,view3d:boolean){
   const end=turns[turns.length-1];
   if(!end?.plan||locked||draft)return;
   remember({...current,turns:[...turns.slice(0,-1),{...end,plan:{...end.plan,selected:index,view3d}}]});
 }
 async function approve(){
   if(!draft||!site||stale||busy||confirmed.length!==draft.labels.length)return;
   if(!confirm(site.name+"\n"+draft.labels.join("\n")+"\n"+l("Confirm and save?","मंज़ूरी देकर सेव करें?")))return;
   if(await save({action:"assistantBatch",projectId:site.id,data:{text:draft.text,day:draft.day,consent:draft.labels}})){
     append({question:draft.text,answer:site.name+" · "+draft.labels.length+l(" entries saved"," एंट्री सेव हुईं")+"\n"+draft.labels.join("\n")});
     prepare(undefined);check([]);
   }
 }
 async function send(value:string,share=false){
   const text=value.trim();
   if(!text||locked||draft||listening||text.length>500)return;
   input("");tell("");list(false);mark(-1);
   const result=(message:string,link?:Page,plan?:Proposal)=>append({question:text,answer:message,link,plan});
   const page=pages.find(([pattern])=>pattern.test(text))?.[1];
   if(/^(?:open|go to|खोलो|दिखाओ)\s|(?:खोलो|खोलें|kholo|open karo)$/i.test(text)&&page&&(!previous||!["3d","plan"].includes(page))){
     if(site||["home","projects","clients"].includes(page))go(page,site?.id);
     else result(l("Choose a project first.","पहले एक साइट चुनें।"));
     return;
   }
   if(/(?:all|sabhi|sare|sab|saare|सभी|सारे|सब)\s*(?:project|site|साइट|प्रोजेक्ट)|whole business|पूरा कारोबार/i.test(text)){
     result(overview(sites,hi),"projects");return;
   }
   if(/^(?:hi|hello|hey|help|नमस्ते|हेलो|मदद|क्या कर सकते हो)[! ?।]*$/i.test(text)){
     result(l("I can compare two plans, estimate costs, show site records or prepare entries. Try “25x40, 2 BHK, north, parking”.","मैं नक्शे बनाकर खर्च बता सकता हूँ, साइट का हिसाब देख सकता हूँ और एंट्री तैयार कर सकता हूँ। जैसे “25x40 में 2 कमरे और पार्किंग”।"));return;
   }
   if(previous&&/^(?:इसका |इसे |show |option |विकल्प |मुझे )?(?:[ab] ?)?(?:2d|3d|थ्री डी|टू डी|ए|बी|a|b)(?: में| दिखाओ| देखें| दिखाना| dikhao| kholo| view| में दिखाओ| me| me dikhao)?[.। ]*$/i.test(text)){
     const index=/\bb\b|बी/i.test(text)?1:/\ba\b|(?:^| )ए(?: |$)/i.test(text)?0:previous.selected;
     const view=/3d|थ्री/i.test(text)?true:/2d|टू/i.test(text)?false:previous.view3d;
     if(!previous.models[index])return result(l("Only one layout fits.","इस माप पर एक ही विकल्प मिला।"));
     result(l("Here is option ","यह रहा विकल्प ")+"AB"[index],undefined,{...previous,selected:index,view3d:view});return;
   }
   if(previous&&/इसका खर्च|लागत बताओ|इस नक्शे का खर्च|how much.*cost|iska kharch|कितने में बनेगा|इसका बजट/i.test(text)){
      const m=previous.models[previous.selected];
      const items=site?study(site,m).items:takeoff(m);
      result(l("Option ","विकल्प ")+"AB"[previous.selected]+l(" · Approx. "," · अनुमान ")+rupees(sum(items,line))+"\n"+items.map(i=>(hi?i.hi:i.en)+" · "+rupees(line(i))).join("\n"),site?"design":undefined);return;
   }
   const command=asCommand(text);
   const rows=site?proposals(site,command):[];
   if(rows.length&&!/^(?:काम|task) (?:का हाल|बाकी|की लिस्ट|दिखाओ|बताओ)/i.test(command)){
     prepare({site:site!.id,version:state.version,text:command,day:today(),labels:rows.map(r=>r.label)});check([]);return;
   }
   let remote:Interpretation|undefined;
   if(share&&available&&online){
     const ac=new AbortController();controller.current=ac;wait(text);
     try{remote=(await askRouter({op:"interpret",consent:true,text,hi,context:shared.current},ac.signal)).interpretation}
     catch{if(ac.signal.aborted)return}
     finally{if(!ac.signal.aborted)wait("")}
     if(ac.signal.aborted)return;
     if(remote)shared.current=[...shared.current,{question:text,reply:remote.intent==="help"?remote.reply:undefined}].slice(-3);
     else tell(l("Online AI unavailable. Using local tools.","ऑनलाइन AI नहीं मिला। स्थानीय सुविधा से जवाब दिया है।"));
   }
   const source=remote?"OpenRouter":undefined;
   const request=planRequest(text,previous?.models[previous.selected]?.brief,site,remote,state.learning);
   if(request){
     if(request.error){
       const errors={
        size:l("Check dimensions (12–150 × 15–200 ft) and 1–4 floors.","माप जाँचें। चौड़ाई 12–150 फुट, लंबाई 15–200 फुट और 1–4 मंज़िल रखें।"),
        fit:l("No layout passed the checks. Try fewer rooms or more space.","इस माप पर सभी ज़रूरतें नहीं बैठीं। कम कमरे या ज़्यादा जगह आज़माएँ।"),
        unit:l("Please give measurements in feet, e.g. 25x40.","माप फुट में लिखें, जैसे 25x40।"),
        corners:l("Check irregular plot corners in the 2D editor first.","पहले 2D नक्शे में टेढ़े प्लॉट के कोने जाँचें।")
       };
       return result(errors[request.error],site?"plan":undefined);
     }
     const models=request.choices.map(x=>x.model);
     const standalone=request.newSite||!site;
     const message=(standalone?l("Independent concept","अलग नमूना"):site.name)+" · "+models.length+l(" layout(s). "," नक्शे। ")+l("Review dimensions before saving.","सेव करने से पहले माप जाँचें।");
     append({question:text,answer:message,source,plan:{models,version:state.version,selected:0,view3d:/3d|थ्री डी/i.test(text)}},standalone?"":current.site);return;
   }
   if(remote?.intent==="all")return result(overview(sites,hi),"projects");
   const instruction=remote&&remote.intent in intents?intents[remote.intent as keyof typeof intents]:undefined;
   const response=remote?.intent==="help"&&remote.reply?remote.reply:site?
     answer(site,instruction??(/whole project|pura project|poora project|पूरे प्रोजेक्ट|पूरी साइट|पूरा प्रोजेक्ट/i.test(text)?"summary":text),hi):
     l("Choose a site for its records or enter a plot size for a new design.","हिसाब देखने के लिए साइट चुनें या नए नक्शे के लिए माप लिखें।");
   append({question:text,answer:response,source,link:site?page:undefined});
 }
 const samples=[
  {icon:House,label:l("Make a floor plan","नक्शा बनाएँ"),note:l("Compare in 2D and 3D","2D और 3D में विकल्प"),query:site?l("Make a plan for this site","इस साइट का नक्शा बनाओ"):l("New project 30x50, 2 BHK","नया प्रोजेक्ट 30x50, 2 बेडरूम")},
  {icon:Layers,label:l("Surprise me","नमूना नक्शा"),note:l("Try another plot size","नए माप पर डिज़ाइन"),query:l("Random floor plan","कोई भी नमूना नक्शा बनाओ")},
  {icon:LayoutDashboard,label:l("All sites","सभी साइटों का हाल"),note:l("Payments, work and costs","खर्च, पेमेंट और बाकी काम"),query:l("All sites","सभी साइटों का हिसाब")},
  {icon:ClipboardList,label:l("Prepare entries","एंट्री तैयार करें"),note:l("Check before saving","सेव से पहले जाँचें"),example:true,query:l("500 expense and 2000 received","500 खर्च और 2000 मिले")},
 ];
 const chips=previous?[l("Add a floor","एक मंज़िल और जोड़ो"),l("Show 3D","3D दिखाओ"),l("How much will it cost?","इसका खर्च बताओ"),l("More light","ज़्यादा रोशनी")]:site?[l("Summary","साइट का हाल"),l("Payment pending","बाकी पेमेंट"),l("Tasks","आज के काम"),l("Stock","स्टॉक"),l("Labour dues","लेबर का हिसाब"),l("Site risks","जोखिम")]:[l("New project 25x40","नया प्रोजेक्ट 25x40"),l("Random floor plan","नमूना नक्शा")];
 return <Modal title={l("BuildAI assistant","BuildAI साथी")} wide>
  <div className="ag">
   <div className="agBar">
    <select disabled={locked} aria-label={l("Project","प्रोजेक्ट")} value={current.site} onChange={e=>reset(empty(e.target.value))}>
     <option value="">{l("Independent design","अलग नक्शा")}</option>
     {sites.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
    </select>
    <button className="iconbtn" disabled={locked} aria-pressed={history} title={l("Chat history","पुरानी बातचीत")} aria-label={l("Chat history","पुरानी बातचीत")} onClick={()=>list(!history)}><History size={19}/></button>
    <button className="btn" disabled={locked} onClick={()=>reset(empty(current.site))}><Plus size={17}/>{l("New chat","नई चैट")}</button>
   </div>
   <div className="agFeed chat" ref={feed} aria-live="polite">
   {history?<div className="agHistory">
     <h3>{l("Recent chats","पिछली बातचीत")}</h3>
     <small>{l("This session only. Refreshing clears chats.","इसी सत्र तक। पेज रिफ्रेश करने पर चैट हट जाएँगी।")}</small>
     {!threads.length&&<div>{l("No earlier chats.","अभी कोई पुरानी चैट नहीं है।")}</div>}
     {threads.map(t=><div key={t.id} className="agTools">
       <button onClick={()=>reset(t)}><b>{t.turns[0]?.question}</b><small>{sites.find(x=>x.id===t.site)?.name??l("Independent design","अलग नक्शा")}</small></button>
       <button className="iconbtn" aria-label={l("Delete chat","चैट हटाएँ")} onClick={()=>{
         if(confirm(l("Remove this chat? Saved records stay intact.","यह चैट हटाएँ? सेव किए रिकॉर्ड बने रहेंगे।"))){
           update(old=>old.filter(x=>x.id!==t.id));if(t.id===current.id)reset(empty(current.site));
         }
       }}><Trash2 size={16}/></button>
     </div>)}
   </div>:<>
    {!turns.length&&!draft&&!loading&&<div className="agWelcome">
      <span className="agMark"><Sparkles size={24}/></span>
      <h2>{l("What shall we work on?","आज क्या करना है?")}</h2>
      <div>{l("Type or speak. You approve every change.","लिखें या बोलें। हर बदलाव आपकी मंज़ूरी से होगा।")}</div>
      <div className="agStarters">
       {samples.map(({icon:Icon,label,note,example,query})=><button key={label} onClick={()=>{
         if(example){input(query);box.current?.focus();if(!site)tell(l("Select a site first.","पहले साइट चुनें।"))}else send(query)
       }}><Icon size={20}/><b>{label}</b><small>{note}</small></button>)}
      </div>
    </div>}
    {turns.map((t,i)=><div className="agTurn" key={i}>
      <div className="agBubble">{t.question}</div>
      <div className="agReply"><Sparkles size={17}/><div>{t.answer}{t.source&&<small>{l("AI assistance","AI सहायता")} · {t.source}</small>}</div></div>
      {t.link&&<button className="agLink" onClick={()=>go(t.link!,site?.id)}>{title(t.link)} <ArrowUpRight size={15}/></button>}
      {t.plan&&(i===turns.length-1?<AgentPlan proposal={t.plan} site={site} select={revise} blocked={locked||!!draft}
       saved={()=>append({question:l("Save selected draft","चुना नक्शा सेव करें"),answer:l("Draft saved in plan versions. Approvals unchanged.","नक्शा वर्ज़न में सेव है। पुरानी मंज़ूरी नहीं बदली।"),link:"plan"})}/>:
       <button disabled={locked||!!draft} className="agLink" onClick={()=>append({...t,question:l("Show again","फिर से दिखाएँ")})}>{l("View plan","नक्शा देखें")} <ArrowUpRight size={15}/></button>)}
      <div className="agMini">
        <button aria-label={l("Copy answer","जवाब कॉपी करें")} onClick={async()=>{try{await navigator.clipboard.writeText(t.answer);mark(i)}catch{tell(l("Select the text to copy it.","कॉपी करने के लिए जवाब चुनें।"))}}}>{copied===i?<Check size={15}/>:<Copy size={15}/>}</button>
        <button disabled={locked||!!draft} aria-label={l("Edit question","सवाल बदलें")} onClick={()=>{input(t.question);box.current?.focus()}}><PencilLine size={15}/></button>
      </div>
    </div>)}
    {loading&&<div role="status">{l("Understanding your request…","आपकी बात समझ रहा हूँ…")}</div>}
    {draft&&<section className="agConfirm">
      <b>{site?.name} · {draft.day}</b><div>{l("Check each entry. Nothing saved yet.","हर एंट्री जाँच लें। अभी सेव नहीं हुई है।")}</div>
      {draft.labels.map((label,i)=><label key={i} className="agCheck"><input type="checkbox" checked={confirmed.includes(i)} disabled={busy} onChange={e=>check(e.target.checked?[...confirmed,i]:confirmed.filter(n=>n!==i))}/>{label}</label>)}
      {stale&&<strong role="alert">{l("Records changed. Prepare again.","जानकारी बदली है। फिर तैयार करें।")}</strong>}
      <div className="agActions"><button disabled={busy} className="btn" onClick={()=>{input(draft.text);prepare(undefined);check([])}}>{l("Edit / cancel","बदलें या रद्द करें")}</button>
      <button disabled={busy||confirmed.length!==draft.labels.length||stale} className="btn primary" onClick={approve}>{l("Approve and save","मंज़ूरी देकर सेव करें")}</button></div>
    </section>}
   </>}
   </div>
   {!history&&!draft&&<div className="agBottom">
     <div className="agChips">{chips.map(x=><button disabled={locked} key={x} onClick={()=>send(x)}>{x}</button>)}</div>
     {(voiceNote||hint)&&<small role="status">{voiceNote||hint}</small>}
     <form className="agInput" onSubmit={e=>{e.preventDefault();send(q,true)}}>
       <textarea ref={box} value={q} onChange={e=>input(e.target.value)} rows={2} maxLength={500} disabled={locked}
         placeholder={l("Ask about this project…","सवाल लिखें या बोलें…")} aria-label={l("Message","अपनी बात लिखें")}
         onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(q,true)}}}/>
       <div className="agTools"><div className="agMode">
        {available?<label><input type="checkbox" checked={online} disabled={locked} onChange={e=>{
          if(!e.target.checked||confirm(l("Share new messages and up to 3 prior online exchanges with OpenRouter while enabled? Leave out personal details. Site records stay here.","चालू रहने पर नया संदेश और पिछली 3 ऑनलाइन बातचीत OpenRouter को भेजें? नाम, नंबर और पता न लिखें। साइट के रिकॉर्ड नहीं भेजे जाएँगे।"))){
            shared.current=[];enable(e.target.checked)
          }
        }}/><Globe size={14}/>{l("Online AI","ऑनलाइन AI")}</label>:<span>{l("Local tools","स्थानीय सहायता")}</span>}
       </div>
       <div className="agActions"><button disabled={locked} className="iconbtn" type="button" aria-label={listening?l("Stop dictation","रोकें"):l("Dictate question","बोलकर पूछें")} onClick={dictate}>
        {listening?<MicOff size={19}/>:<Mic size={19}/>}</button>
        {loading?<button type="button" className="agSend" aria-label={l("Stop","रोकें")} onClick={()=>{controller.current?.abort();input(loading);wait("")}}><Square size={15}/></button>:
         <button className="agSend" aria-label={l("Send","पूछें")} disabled={!q.trim()||locked||listening}><ArrowUp size={20}/></button>}</div></div>
     </form>
   </div>}
  </div>
 </Modal>
}
