import { z } from "zod";
import { buildingSchema, geometry, openings, review, area, prayerConflict } from "./plan";
import { designValue, takeoff, themes } from "./scope";
import { line, round, schemas, type Row } from "./model";
import { riseAt } from "./walls";

export const goals = ["budget","comfort","upkeep","character"] as const;
export type Goal = typeof goals[number];
export const priorities = {
  budget:"Keep finishes affordable without compromising safety or waterproofing",
  comfort:"Daylight, ventilation, privacy and relief from summer heat",
  upkeep:"Durable, washable, easily repaired surfaces suited to dust and monsoon rain",
  character:"A distinctive contemporary North Indian home with local craft"
};
export type Prices = Row<"design">["prices"];
export function priceComparison(prices:Prices, code:string, rate:number) {
  if(!prices.some(x=>x.code===code) || !Number.isFinite(rate) || rate<=0 ||
    rate>1e6 || Math.abs(rate*100-Math.round(rate*100))>1e-5)return;
  const next=prices.map(x=>x.code===code?{...x,rate}:x);
  const total=designValue({prices:next});
  if(total>1e11)return;
  return {next,total,change:round(total-designValue({prices}))};
}
export const designRequest=z.object({
  projectId:z.uuid(),consent:z.literal(true),hi:z.boolean(),goal:z.enum(goals),
  model:buildingSchema,prices:schemas.design.shape.prices,
  finish:schemas.design.shape.finish,roomFinish:schemas.design.shape.finish,
  roomIndex:z.number().int().min(0).max(191), side:z.enum(["front","left","right"]),
}).strict();
const words=z.string().trim().min(4).max(500).refine(x=>!/(?:https?:|www\.|<|>|₹|\bINR\b|\bRs\.?\s*\d|रुपये|फ़ीसदी|%)/i.test(x));
export const adviceSchema=z.object({
  exterior:words, interior:words, purchase:words,
  finish:z.number().int().min(0).max(2),roomFinish:z.number().int().min(0).max(2),
  costCode:z.string().max(20)
}).strict();
export type Advice=z.infer<typeof adviceSchema>;

// Use only numeric facts and fixed labels. Exclude raw projects, IDs, names and survey notes.
export function facts(input:z.infer<typeof designRequest>,budget:number){
  const {model:m,prices,roomIndex,goal,finish,roomFinish,side}=input;
  if(geometry(m) || prayerConflict(m)) throw Error("PLAN");
  const items=takeoff(m);
  const rooms=m.floors.flatMap((rows,f)=>{
    const graph=openings(m.brief,rows,f).result;
    return rows.map(r=>{
      const cell=graph.get(r.id),window=cell?.window;
      return {level:f+1,type:r.type,widthFt:r.w,depthFt:r.h,
        opening:window?{side:window.side,widthFt:window.size}:null,
        door:cell?.door?.side??null};
    });
  });
  if(!rooms[roomIndex]||!items.length||items.length!==prices.length||
    items.some((t,i)=>t.code!==prices[i].code||prices[i].rate<=0)||designValue({prices})>1e11)throw Error("INVALID");
  const {width,depth,road,parking,balcony,pooja}=m.brief;
  return {
    priority:priorities[goal],plotFt:[width,depth],road,parking,balcony,pooja,view:side,
    floors:m.floors.map((floor,f)=>({level:f+1,heightFt:riseAt(m,f),insideSqFt:area(floor),spaces:floor.map(r=>r.type)})),
    livingSpaces:rooms.filter(x=>["Bedroom","Kitchen","Lounge","Living","Study"].includes(x.type)).slice(0,16),
    selected:rooms[roomIndex],checks:[...new Set(review(m).map(x=>x.key))],
    selectedFacade:themes[finish].en,selectedRoomStyle:themes[roomFinish].en,
    options:themes.map((t,index)=>({index,style:t.en,finish:t.detail[0]})),
    budgetINR:budget||null,estimateINR:designValue({prices}),
    prices:items.map(({code,en,unit,quantity},i)=>({code,name:en,unit,measured:quantity,quantity:prices[i].quantity,rate:prices[i].rate,subtotal:line(prices[i])}))
  };
}
