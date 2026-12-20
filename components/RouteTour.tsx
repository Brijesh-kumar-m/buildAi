import {useState,useEffect,useRef,type RefObject} from "react";
import type {createScene} from "./ModelScene";
import {type Building,fmt} from "../domain/plan";
import {type Point} from "../domain/parcel";
import {wallParts} from "../domain/walls";
import {distance,trace,clearPath} from "../domain/path";

type Scene=NonNullable<ReturnType<typeof createScene>>;
export function RouteTour({scene,m,f,hi,inside,enter}:{scene:RefObject<Scene|null>;m:Building;f:number;hi:boolean;inside:boolean;enter:()=>void}){
 const l=(en:string,h:string)=>hi?h:en;
 const [points,set]=useState<Point[]>([]),[msg,say]=useState(""),[playing,play]=useState(false),[at,move]=useState(0);
 const [video,record]=useState(false),rec=useRef<MediaRecorder|null>(null),alive=useRef(true);
 const total=points.reduce((s,p,i)=>s+(i?distance(p,points[i-1]):0),0);
 const pos=trace(points,at);
 const {width:w,depth:d}=m.brief;
 const walls=wallParts(m,f);
 function seek(n:number){
   const pt=trace(points,n);
   if(!pt||!scene.current?.follow(pt.x,pt.z,pt.yaw))return false;
   move(n);return true;
 }
 function stop(){
   if(rec.current&&rec.current.state!=="inactive")rec.current.stop();
   play(false);
 }
 useEffect(()=>{
   alive.current=true;
   return ()=>{alive.current=false;if(rec.current&&rec.current.state!=="inactive")rec.current.stop()};
 },[]);
 useEffect(()=>{
   if(!playing)return;
   let frame=0,n=at>=total?0:at,prev=0;
   const tick=(ms:number)=>{
     if(prev)n=Math.min(total,n+Math.min(250,ms-prev)*.003);
     prev=ms;
     if(!seek(n)||n>=total){stop();return}
     frame=requestAnimationFrame(tick)
   };
   frame=requestAnimationFrame(tick);
   return ()=>cancelAnimationFrame(frame);
 },[playing]);
 function capture(){
  const canvas=scene.current?.canvas;
  if(!canvas)return;
  let stream:MediaStream|undefined;
  try{
   if(!MediaRecorder.isTypeSupported("video/webm"))throw Error();
   stream=canvas.captureStream(25);
   const recorder=new MediaRecorder(stream,{mimeType:"video/webm"}),chunks:Blob[]=[];
   rec.current=recorder;
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onstop=()=>{
    stream?.getTracks().forEach(t=>t.stop());
    if(!alive.current)return;
    record(false);
    if(!chunks.length){say(l("No video captured","वीडियो नहीं बना"));return}
    const a=document.createElement("a"),url=URL.createObjectURL(new Blob(chunks,{type:"video/webm"}));
    a.href=url;a.download="BuildAI-L"+f+".webm";a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
   };
   recorder.start();record(true);seek(0);play(true);
  }catch{stream?.getTracks().forEach(t=>t.stop());say(l("Recording unavailable in this browser.","इस ब्राउज़र में वीडियो सेव नहीं होगा।"))}
 }
 async function xr(ar:boolean){
   say("");
   try{if(!scene.current)throw Error();await scene.current.immerse(ar)}
   catch{say(l("This needs a compatible WebXR device, HTTPS and permission.","इसके लिए WebXR वाला फ़ोन या हेडसेट और अनुमति चाहिए।"))}
 }
 return <details className="timeAdvice survey" onToggle={e=>{if(!e.currentTarget.open)stop()}}>
 <summary>{l("Choose a route · video · AR / VR","अपना रास्ता चुनें · वीडियो · AR / VR")}</summary>
 <div className="buildStack">
 <small>{l("AR shows this model at 1:50. VR starts indoors at full scale. Stay still in a clear area.","AR में मौजूदा मॉडल 50 गुना छोटा दिखेगा। VR में अंदर का दृश्य असली आकार में दिखेगा। खाली जगह पर एक जगह खड़े रहें।")}</small>
 <div className="crewButtons">
 <button className="btn" disabled={playing} onClick={()=>xr(true)}>AR · 1:50</button>
 {inside?<button className="btn" disabled={playing} onClick={()=>xr(false)}>VR · 1:1</button>:<button className="btn primary" onClick={enter}>{l("Enter to plan a walk","रास्ता बनाने के लिए अंदर जाएँ")}</button>}
 </div>
 {inside&&<>
 <small>{l("Tap the start and turns on this floor. Go through door gaps. Furniture does not block this preview.","पहले शुरुआत और फिर हर मोड़ छुएँ। दीवार में हरी जगह से गुज़रें। फ़र्नीचर रास्ता नहीं रोकता।")}</small>
 <svg aria-label={l("Route map","रास्ते का नक्शा")} viewBox={[-1,-1,w+2,d+2].join(" ")} style={{height:270,width:"100%",background:"#f7f8f7",cursor:"crosshair",touchAction:"manipulation"}}
 onClick={e=>{
   const c=e.currentTarget.getScreenCTM();if(!c||playing||points.length>=50)return;
   const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(c.inverse()),p={x:fmt(v.x),y:fmt(v.y)};
   const last=points.at(-1);
   if(!clearPath(m,f,last??p,p)||last&&distance(last,p)<.35){say(l("Blocked or too close. Try a doorway or another point.","रास्ता बंद है या बिंदु बहुत पास है। दरवाज़े से रास्ता बनाएँ।"));return}
   say("");set([...points,p]);move(0);
 }}>
 {m.floors[f].map(r=><rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.type==="Stairs"?"#e2d7c8":"white"}/>)}
 {walls.map((a,i)=>{const x=a.alongX?a.length/2:0,y=a.alongX?0:a.length/2;return <line key={i} x1={a.x-x} x2={a.x+x} y1={a.z-y} y2={a.z+y} stroke={a.kind==="door"&&!a.outside?"#66bf9c":"#344652"} strokeWidth=".37"/>})}
 <polyline fill="none" stroke="#c25c27" strokeWidth=".28" points={points.map(p=>p.x+","+p.y).join(" ")}/>
 {points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r=".45" fill="#c25c27"/>)}
 {pos&&<circle cx={pos.x} cy={pos.z} r=".65" fill="#186aaf"/>}
 </svg>
 <div className="crewButtons">
 <b>{fmt(at)} / {fmt(total)} ft</b>
 <button className="btn" disabled={playing||!points.length} onClick={()=>{set(points.slice(0,-1));move(0);say("")}}>{l("Undo point","पिछला हटाएँ")}</button>
 <button className="btn" disabled={playing} onClick={()=>{set([]);move(0);say("")}}>{l("Clear","रास्ता मिटाएँ")}</button>
 <button className="btn primary" disabled={!total} onClick={()=>playing?stop():play(true)}>{playing?(video?l("Finish","पूरा करें"):l("Pause","रोकें")):l("Play","चलें")}</button>
 <button className="btn" disabled={!total||playing||video} onClick={capture}>{l("Save video","वीडियो सेव करें")}</button>
 </div>
 {total>0&&<input type="range" min={0} max={total} step=".01" aria-label={l("Route position","रास्ते पर जगह")} value={at} disabled={playing} onChange={e=>seek(e.target.valueAsNumber)}/>}
 </>}
 {msg&&<small role="status">{msg}</small>}
 </div></details>
}