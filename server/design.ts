import {projects, requireUser} from "./db";
import {adviceSchema, designRequest, facts} from "../domain/design";
import {generateContent,geminiKey} from "./gemini.mjs";

export async function designAdvice(token:string,body:unknown){
  const actor=requireUser(token);
  const input=designRequest.parse(body);
  const p=projects(actor.org).find(x=>x.id===input.projectId&&!x.archived);
  if(!p)throw Error("MISSING");
  if(actor.profile.demo||!geminiKey())throw Error("NO_MODEL");
  const data=facts(input,p.budget);
  const prompt=[
    "You are a residential finish consultant assisting a contractor in Mirzapur, Uttar Pradesh, India.",
    "Reply only in "+(input.hi?"simple conversational Hindi in Devanagari for a local contractor":"plain English")+". No markdown. One short practical sentence per field, up to 35 words each.",
    "Use this plot, orientation, floor count, selected room, budget and priority. Each field must refer to a relevant fact. A missing opening is unknown. Left/right/top/bottom are relative to the drawing, bottom faces the road.",
    "exterior: where to place a material, shade or colour on the selected view and why. interior: name the selected room type, its width and depth, one furnishing idea that leaves access clear. Choose finish and roomFinish from options by integer index. Keep the selected look if suitable.",
    "purchase: pick a supplied costCode for which to compare a second quote, name its item, what grade or inclusions to check and why given the actual estimate. These rates may be placeholders. No monetary amounts, percentages, promises of savings or invented market rates. The app displays exact costs separately.",
    "Do not propose layout changes, structural work, safety certification or approvals. Never place a prayer space near or above or below a bathroom. Do not assume unknown measurements.",
    JSON.stringify(data)
  ].join("\n");
  const properties={
    exterior:{type:"STRING"},interior:{type:"STRING"},purchase:{type:"STRING"},
    finish:{type:"INTEGER",minimum:0,maximum:2},roomFinish:{type:"INTEGER",minimum:0,maximum:2},
    costCode:{type:"STRING",enum:data.prices.map(x=>x.code)}
  };
  const payload=await generateContent({contents:[{parts:[{text:prompt}]}],generationConfig:{
    temperature:0.32,maxOutputTokens:1024,responseMimeType:"application/json",responseSchema:{type:"OBJECT",properties,required:Object.keys(properties)}
  }},AbortSignal.timeout(60000));
  try{
    const text=payload.candidates[0].content.parts.filter((p:{thought?:boolean})=>!p.thought).map((p:{text?:string})=>p.text??"").join("");
    const result=adviceSchema.parse(JSON.parse(text));
    if(!data.prices.some(x=>x.code===result.costCode)) throw Error();
    return result;
  }catch{throw Error("AI_FAILED")}
}
