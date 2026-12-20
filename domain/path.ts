import {type Building} from "./plan";
import {type Point} from "./parcel";
import {wallParts} from "./walls";
import {canWalk} from "./study";
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function clearPath(m:Building,f:number,a:Point,b:Point){
 if(!m.floors[f]||![a.x,a.y,b.x,b.y].every(Number.isFinite))return false;
 const walls=wallParts(m,f);
 const n=Math.max(1,Math.ceil(distance(a,b)*10));
 if(n>3000)return false;
 for(let i=0;i<=n;i++){
   const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;
   if(!canWalk(m,f,x,y,walls))return false;
   if(m.floors[f].some(r=>r.type==="Stairs"&&!r.landing&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h))return false;
 }
 return true;
}
export function trace(points:Point[],d:number){
 if(points.length<2)return;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],len=distance(a,b);
  if(d>len&&i<points.length-1){d-=len;continue}
  const t=Math.min(1,Math.max(0,d/Math.max(.001,len)));
  let yaw=Math.atan2(a.x-b.x,a.y-b.y);
  const next=points[i+1];
  if(next){
   const delta=Math.atan2(b.x-next.x,b.y-next.y)-yaw;
   const u=Math.max(0,(t-.68)/.32);
   yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*u*u*(3-2*u);
  }
  return {x:a.x+(b.x-a.x)*t,z:a.y+(b.y-a.y)*t,yaw};
 }
}