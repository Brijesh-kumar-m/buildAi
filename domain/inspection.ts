import {area,fmt,review,geometry,box,type Building,type Brief} from "./plan";
import {plotArea,outline} from "./parcel";
import {riseAt,totalHeight} from "./walls";
import {stairFrame} from "./stair";

export type Site=NonNullable<Brief["site"]>;
export const draftSite=(m:Building):Site=>({
  heights:m.floors.map((_,i)=>riseAt(m,i)),steps:m.brief.site?.steps??18,
  plinth:m.brief.site?.plinth??0,parapet:m.brief.site?.parapet??1.18,
  surveyed:!!m.brief.site?.surveyed && m.brief.site.heights.length===m.floors.length,
  roof:m.brief.site?.roof??"plain", rules:m.brief.site?.rules??{authority:"",date:"",source:""}
});
export const limits={
  height:["कुल ऊँचाई","Overall height","ft"],coverage:["नीचे की मंज़िल का हिस्सा","Ground coverage","%"],
  far:["सभी मंज़िलों का क्षेत्र ÷ प्लॉट","Floor area ratio",""],
  front:["सामने","Front","ft"],rear:["पीछे","Rear","ft"],left:["बाएँ","Left","ft"],right:["दाएँ","Right","ft"],
  minRoad:["सड़क की चौड़ाई","Street width","ft"],maxRise:["एक पायदान की ऊँचाई","Step rise","in"],minTread:["पैर की जगह","Tread depth","in"]
} as const;
export type Limit=keyof typeof limits;
export const keys=Object.keys(limits) as Limit[];
export const upper=(k:Limit)=>["height","coverage","far","maxRise"].includes(k);
export function inspect(m:Building){
 const b=m.brief,q=draftSite(m),r=q.rules,plot=plotArea(outline(b)),foot=area(m.floors[0]);
 const stairs=m.floors.flatMap((floor,i)=>i>0&&i===m.floors.length-1?[]:floor.filter(x=>x.type==="Stairs").map(x=>stairFrame(x,riseAt(m,i),q.steps)));
 const simple=!b.boundary&&!b.taper;
 const actual:Partial<Record<Limit,number>>={height:totalHeight(m),coverage:foot*100/plot,far:m.floors.reduce((n,f)=>n+area(f),0)/plot,
 ...(simple?{front:b.front,rear:b.rear,left:b.left,right:b.right}:{}),minRoad:r.road,
 ...(stairs.length?{maxRise:Math.max(...stairs.map(x=>x.riser*12)),minTread:Math.min(...stairs.map(x=>x.run*12))}:{})};
 const checks=keys.filter(k=>stairs.length||!["maxRise","minTread"].includes(k)).map(k=>{
  const value=actual[k],limit=r[k];
  const ok=value===undefined||limit===undefined?null:upper(k)?value<=limit+1e-8:value>=limit-1e-8;
  return {k,value,limit,ok};
 });
 const footprint=box(b);
 return {checks,plot:fmt(plot),foot,issues:review(m),invalid:geometry(m),
  gaps:m.floors.map(f=>fmt(footprint.w*footprint.h-f.reduce((a,x)=>a+x.w*x.h,0))),
  cited:Boolean(r.source&&r.authority&&r.date),surveyed:q.surveyed};
}