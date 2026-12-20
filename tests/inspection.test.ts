import {proposals} from "../domain/office";
import {clearPath,trace} from "../domain/path";
import {mkdtempSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {today} from "../domain/model";
import {test} from "node:test";
import {strict as assert} from "node:assert";
import {examples} from "../server/demo";
import {fromProject,buildingSchema,review} from "../domain/plan";
import {draftSite,edgeClearances,inspect} from "../domain/inspection";
import {candidates} from "../domain/layout";
import {baseAt,totalHeight,wallParts} from "../domain/walls";
import {stairPose} from "../domain/stair";
import {importSite} from "../domain/parcel";
import {takeoff} from "../domain/scope";
test("Assistant is all or nothing and rejects unrecognised actions",()=>{
 const p=examples().projects[0];
 assert.deepEqual(proposals(p,"500 खर्च और 2000 मिले और काम छत की जाँच और डायरी ईंटें आईं").map(x=>x.kind),["expense","payment","task","log"]);
 assert.deepEqual(proposals(p,"500 खर्च और कुछ और"),[]);
 assert.deepEqual(proposals(p,"500 खर्च हुए?"),[]);
 assert.deepEqual(proposals(p,"500 खर्च और 2000 बाकी"),[]);
});
const seed=candidates(fromProject(examples().projects[0]))[0];
const site=draftSite(seed);
site.heights=[11,12];site.plinth=2;site.parapet=3;site.steps=20;
const m=buildingSchema.parse({...seed,brief:{...seed.brief,site}});
test("Levels, finishes, stair path and quantities use measured heights",()=>{
 assert.equal(baseAt(m,1),13);
 assert.equal(totalHeight(m),28.42);
 const stairs=m.floors[0].find(x=>x.type==="Stairs")!;
 assert.ok(Math.abs(stairPose(stairs,1,false,0,11,20).height-11)<1e-6);
 assert.ok(Math.abs(stairPose(stairs,0,true,0,11,20).height-11)<1e-6);
 assert.notDeepEqual(takeoff(seed),takeoff(m));
 assert.ok(!buildingSchema.safeParse({...m,brief:{...m.brief,site:{...site,steps:19}}}).success);
});
test("Unprovided limits stay pending, same plan can fail or meet user-entered values",()=>{
 const x=structuredClone(m);
 assert.ok(inspect(x).checks.every(v=>v.ok===null));
 Object.assign(x.brief.site!.rules,{height:27,coverage:100,far:3,minRoad:12,maxRise:6,minTread:10});
 const get=(k:string)=>inspect(x).checks.find(v=>v.k===k)?.ok;
 assert.equal(get("height"),false);assert.equal(get("maxRise"),false);
 assert.equal(get("minRoad"),null);assert.equal(get("coverage"),true);
 x.brief.boundary=[{x:0,y:0},{x:30,y:0},{x:30,y:50},{x:0,y:50}];
 x.brief.site!.rules.front=0;
 assert.equal(get("front"),null);
});
test("Impossible custom opening is flagged. Real width is propagated to wall geometry",()=>{
 const x=structuredClone(m);
 const living=x.floors[0].find(r=>r.type==="Living")!;
 living.doorWidth=4;
 assert.equal(wallParts(x,0).find(w=>w.entrance)?.length,4);
 const small=x.floors[0].find(r=>r.type==="Pooja")!;
 small.doorWidth=8;small.windowWidth=14;
 assert.ok(review(x).some(i=>i.key==="width"));
});
test("DXF SITE lightweight polyline is closed and straight",()=>{
 const source=["0","LWPOLYLINE","8","SITE","90","4","70","1","10","0","20","0","10","30","20","0","10","30","20","50","10","0","20","50","0","EOF"].join("\n");
 assert.equal(importSite(source).depth,50);
 assert.throws(()=>importSite(source.replace("70\n1","70\n0")));
 assert.throws(()=>importSite(source.replace("70\n1","70\n1\n42\n1")));
});
test("A custom walk crosses open floor but stops at the outside wall",()=>{
 const r=m.floors[0].find(x=>x.type==="Living")!;
 const a={x:r.x+1,y:r.y+1},b={x:r.x+2,y:r.y+1};
 assert.ok(clearPath(m,0,a,b));
 assert.equal(clearPath(m,0,a,{x:a.x,y:60}),false);
 assert.equal(trace([a,b],.5)?.x,a.x+.5);
 assert.equal(trace([a,b,{x:b.x,y:b.y+1}],2)?.z,b.y+1);
});
test("Contractor confirmation is exact, site scoped and versioned",async()=>{
 process.env.BUILDAI_DATA=mkdtempSync(join(tmpdir(),"bai-assist-"));
 const {auth,mutate,snapshot}=await import("../server/db");
 const session=auth("register",{name:"Builder",org:"Workshop",email:"workshop@example.test",password:"workshop-example-51"}).session;
 const projectId=mutate(session,{version:0,action:"project",data:{name:"Site",width:30,length:50},client:{name:"Sunil"}});
 const p=snapshot(session).projects[0],text="500 खर्च और काम छत की जाँच और डायरी ईंटें आईं";
 const consent=proposals(p,text).map(x=>x.label);
 const input={version:1,action:"assistantBatch",projectId,data:{text,day:today(),consent}};
 assert.throws(()=>mutate(session,{...input,data:{...input.data,consent:consent.slice(1)}}),/CONFLICT/);
 assert.equal(snapshot(session).projects[0].rows.length,p.rows.length);
 mutate(session,input);
 assert.equal(snapshot(session).projects[0].rows.length,p.rows.length+3);
 assert.throws(()=>mutate(session,input),/CONFLICT/);
});

test("Perpendicular clearance to sloping boundaries uses enclosed room outlines",()=>{
 const x=structuredClone(m);
 x.brief.boundary=[{x:5,y:0},{x:30,y:0},{x:30,y:50},{x:0,y:50}];
 x.floors=x.floors.map((rs,i)=>[{...rs[0],id:"one"+i,type:"Bedroom",x:10,y:10,w:10,h:10}]);
 const a=edgeClearances(x);
 assert.equal(a.length,4);
 assert.equal(a[0].nearest,10);
 assert.equal(a[1].nearest,10);
 assert.equal(a[2].nearest,30);
 assert.equal(a[3].nearest,Math.floor(60/Math.sqrt(101)*100)/100);
});