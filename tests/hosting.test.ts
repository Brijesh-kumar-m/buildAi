import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";
const root = mkdtempSync(join(tmpdir(), "ba-private-"));
process.env.BUILDAI_DATA = root;
process.env.BUILDAI_HOSTINGER = "1";
process.env.BUILDAI_DEMO = "1";
process.env.BUILDAI_SOURCE = "1";
const code = "unit-test-setup-not-a-password-0001";
const owner = {
  name: "Owner",
  org: "Test",
  email: "owner@example.test",
  password: "Test-password-example",
};
test("Hostinger package fails closed, prevents public signup and never exports code", async () => {
  const { checkStorage, validSetup } = await import("../server/platform");
  assert.throws(() => checkStorage(), /HOST_SETUP/);
  process.env.BUILDAI_SETUP_CODE = code;
  for (const s of [code, "BUILDAI_SETUP_CODE="+code, 'BUILDAI_SETUP_CODE="'+code+'"', " export BUILDAI_SETUP_CODE = '"+code+"' "])
    assert.ok(validSetup(s));
  for (const s of ["WRONG="+code, "BUILDAI_SETUP_CODE="+code+"x", "BUILDAI_SETUP_CODE="+code+"\nEXTRA=1", "BUILDAI_SETUP_CODE=", null])
    assert.equal(validSetup(s), false);
  checkStorage();
  const { auth, snapshot, registrationOpen, demoEnabled } =
    await import("../server/db");
  const { sourceArchive } = await import("../server/export");
  assert.equal(demoEnabled(), false);
  assert.throws(() => auth("demo", {}), /AUTH/);
  assert.equal(registrationOpen(), true);
  assert.throws(() => auth("register", owner), /SETUP_CODE/);
  assert.throws(
    () => auth("register", { ...owner, setup: code + "x" }),
    /SETUP_CODE/,
  );
  const { session } = auth("register", { ...owner, setup: code });
  assert.equal(registrationOpen(), false);
  assert.equal(snapshot(session).source, false);
  assert.ok(!JSON.stringify(snapshot(session)).includes(code));
  assert.throws(
    () =>
      auth("register", { ...owner, email: "next@example.test", setup: code }),
    /CLOSED/,
  );
  assert.throws(() => sourceArchive(session, true), /MISSING/);
  delete process.env.BUILDAI_SETUP_CODE;
  checkStorage();
  assert.equal(snapshot(auth("login", owner).session).user.name, owner.name);
});
test("Optional image service requires consent. Mock receives only image and fixed instructions", async () => {
  const { auth, mutate, snapshot } = await import("../server/db");
  const { renderStatus, startRender } = await import("../server/render");
  const session = auth("login", owner).session;
  const projectId = mutate(session, {
    action: "project",
    client: { name: "PrivateClient" },
    data: { name: "PersonalHouse", width: 30, length: 45 },
    version: snapshot(session).version,
  });
  const png = await sharp({
    create: { width: 512, height: 384, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const input = {
    projectId,
    reference: png.toString("base64"),
    space: "Bedroom",
    style: "modern",
    evening: false,
  };
  assert.deepEqual(renderStatus(session), { enabled: false });
  assert.throws(() => startRender(session, input), /NO_MODEL/);
  const original = global.fetch;
  let sent = 0;
  global.fetch = async (url, params) => {
    assert.ok(
      String(url).startsWith("https://generativelanguage.googleapis.com/"),
    );
    assert.doesNotMatch(String(params!.body), /PersonalHouse|PrivateClient/);
    assert.ok(!String(params!.body).includes(projectId));
    sent++;
    return Response.json({
      candidates: [
        {
          content: {
            parts: [{ inlineData: { data: png.toString("base64") } }],
          },
        },
      ],
    });
  };
  try {
    process.env.BUILDAI_GEMINI_KEY = "mock-token";
    process.env.BUILDAI_GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";
    assert.throws(() => startRender(session, input), /INVALID/);
    assert.equal(sent, 0);
    const job = startRender(session, { ...input, externalConsent: true });
    for (let i = 0; i < 200; i++) {
      const status = renderStatus(session, job.id);
      if ("state" in status && status.state === "ready") break;
      await new Promise((r) => setTimeout(r, 25));
    }
    assert.equal(sent, 1);
    const done = renderStatus(session, job.id);
    assert.ok("image" in done && done.image?.startsWith("/9j/"));
  } finally {
    global.fetch = original;
    delete process.env.BUILDAI_GEMINI_IMAGE_MODEL;
    delete process.env.BUILDAI_GEMINI_KEY;
  }
});

test("Design advice uses the actual draft, checks consent and never sends personal fields or trusts suggested prices",async()=>{
  const {auth,snapshot}=await import("../server/db");
  const {designAdvice}=await import("../server/design");
  const {fromProject}=await import("../domain/plan");
  const {candidates}=await import("../domain/layout");
  const {takeoff,designValue}=await import("../domain/scope");
  const {priceComparison}=await import("../domain/design");
  const {examples}=await import("../server/demo");
  const token=auth("login",owner).session;
  const p=snapshot(token).projects[0];
  const model=candidates(fromProject(examples().projects[0]))[0];
  model.floors[0][0].name="SecretRoomName";
  const prices=takeoff(model).map(({code,quantity,rate})=>({code,quantity,rate}));
  const input={projectId:p.id,model,roomIndex:0,finish:0,roomFinish:1,prices,hi:true,consent:true,side:"front",goal:"comfort"};
  const expected={exterior:"Shade the front windows.",interior:"Keep the door path clear.",purchase:"Compare tile grade.",finish:2,roomFinish:1,costCode:"floor"};
  const original=global.fetch;
  let calls=0;
  process.env.BUILDAI_GEMINI_KEY="mock";
  try{
    global.fetch=async(url,init)=>{
      calls++;
      assert.ok(String(url).startsWith("https://generativelanguage.googleapis.com/"));
      const raw=String(init?.body);
      for(const name of [p.id,"PersonalHouse","PrivateClient","SecretRoomName",owner.email]) assert.ok(!raw.includes(name));
      assert.equal(JSON.parse(raw).generationConfig.thinkingConfig.thinkingBudget,0);
      const data=JSON.parse(JSON.parse(raw).contents[0].parts[0].text.split("\n").at(-1));
      assert.equal(data.estimateINR,designValue({prices}));
      assert.equal(data.selected.widthFt,model.floors[0][0].w);
      assert.equal(data.floors.length,model.floors.length);
      const answer=calls===1?expected:{...expected,rate:1};
      return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]});
    };
    await assert.rejects(designAdvice("",input),/AUTH/);
    await assert.rejects(designAdvice(token,{...input,consent:false}));
    await assert.rejects(designAdvice(token,{...input,projectId:crypto.randomUUID()}),/MISSING/);
    await assert.rejects(designAdvice(token,{...input,prices:[]}),/INVALID/);
    assert.equal(calls,0);
    assert.deepEqual(await designAdvice(token,input),expected);
    await assert.rejects(designAdvice(token,input),/AI_FAILED/);
    const before=structuredClone(prices);
    const option=priceComparison(prices,"floor",78.50)!;
    assert.equal(option.total,designValue({prices:option.next}));
    assert.equal(option.change,Math.round((option.total-designValue({prices}))*100)/100);
    assert.ok(option.change<0);
    assert.equal(priceComparison(prices,"floor",-3),undefined);
    assert.deepEqual(prices,before);
    global.fetch=async()=>new Response("",{status:429});
    await assert.rejects(designAdvice(token,input),/AI_QUOTA/);
    const previous=calls;
    global.fetch=async()=>{calls++;throw new DOMException("elapsed","TimeoutError")};
    await assert.rejects(designAdvice(token,input),/AI_TIMEOUT/);
    assert.equal(calls,previous+1);
  }finally{delete process.env.BUILDAI_GEMINI_KEY;global.fetch=original}
});

test("Image generation returns the completed elevation in the same request and accepts only a fixed drawing description",async()=>{
  const {auth,snapshot}=await import("../server/db");
  const {submitRender,renderStatus}=await import("../server/render");
  const token=auth("login",owner).session;
  const projectId=snapshot(token).projects[0].id;
  const png=await sharp({create:{width:512,height:384,channels:3,background:"blue"}}).png().toBuffer();
  const input={projectId,reference:png.toString("base64"),space:"Exterior",style:"indian",evening:false,externalConsent:true,
    drawing:{view:"front",width:30,depth:45,levels:3,finish:2,goal:"budget",perspective:true}};
  const original=global.fetch;
  process.env.BUILDAI_GEMINI_KEY="mock";
  let count=0;
  try{
    global.fetch=async(url,init)=>{
      count++;
      const body=String(init?.body);
      assert.match(String(url),/image/);
      assert.match(body,/Exactly 3 levels/);
      assert.match(body,/Lock the camera angle/);
      assert.ok(!body.includes(projectId));
      return Response.json({candidates:[{content:{parts:[{inlineData:{data:png.toString("base64")}}]}}]});
    };
    await assert.rejects(submitRender(token,{...input,externalConsent:undefined}),/INVALID/);
    await assert.rejects(submitRender(token,{...input,drawing:{...input.drawing,prompt:"bad"}}));
    assert.equal(count,0);
    const res=await submitRender(token,input);
    assert.equal(res.state,"ready");
    assert.ok(res.image?.startsWith("/9j/"));
    assert.equal(count,1);
    assert.throws(()=>renderStatus(token,res.id),/MISSING/);
    global.fetch=async()=>{count++;throw new DOMException("elapsed","AbortError")};
    await assert.rejects(submitRender(token,input),/AI_TIMEOUT/);
    assert.equal(count,2);
  }finally{global.fetch=original;delete process.env.BUILDAI_GEMINI_KEY}
});

test("Hindi and English design pages render personalised measurements and keep demo AI disabled",async()=>{
  const {createElement}=await import("react");
  const {renderToStaticMarkup}=await import("react-dom/server");
  const {default:Design}=await import("../components/Design");
  const {Context}=await import("../components/ui");
  const {auth,snapshot}=await import("../server/db");
  const {examples}=await import("../server/demo");
  const {fromProject}=await import("../domain/plan");
  const {candidates}=await import("../domain/layout");
  const state=snapshot(auth("login",owner).session),p=state.projects[0];
  const model=candidates(fromProject(examples().projects[0]))[0];
  for(const hi of [true,false]){
    const value={state,hi,l:(en:string,h:string)=>hi?h:en,v:(s:string)=>s,day:(s:string)=>s} as unknown as import("../components/ui").VM;
    const markup=()=>renderToStaticMarkup(createElement(Context.Provider,{value},
      createElement(Design,{p,model,letter:"A",restore:()=>false,onSave:()=>{}})));
    const html=markup();
    assert.ok(html.includes(hi?"डिज़ाइन सुझाव लें":"Get design tips"));
    assert.ok(html.includes(hi?"फ़ोटो जैसा लुक बनाएँ":"Create realistic image"));
    assert.ok(html.includes(hi?"रेट मिलाएँ":"Compare rates"));
    assert.ok(html.includes(model.brief.width+" × "+model.brief.depth));
    assert.ok(!html.includes("NaN"));
    assert.doesNotMatch(html,/Gemini/i);
    assert.ok(html.includes(hi?"घर की झलक":"Home Preview"));
    state.user.demo=true;
    assert.ok(markup().includes(hi?"AI के लिए अपना लॉगिन खोलें":"AI requires a private account"));
    state.user.demo=false;
  }
});

test("Public website keeps the linked card private until listed and stops inquiries on revocation",async()=>{
  const {auth,db}=await import("../server/db");
  const {business,visit}=await import("../server/recommend");
  const session=auth("login",owner).session;
  const link="portfolio";
  const info={phone:"9876543211",name:"Private card",area:"Test city",work:"House building"};
  const publish=(listed:boolean)=>business(session,{op:"publish",info:{...info,listed},consent:true,remove:false});
  const hidden=await publish(false);
  assert.equal((visit({link}) as {phone:string}).phone,"");
  assert.ok(!JSON.stringify(visit({link})).includes(info.name));
  assert.equal((visit({link:hidden.card.link}) as {phone:string}).phone,info.phone);
  await publish(true);
  assert.equal((visit({link}) as {phone:string}).phone,info.phone);
  const lead={...info,phone:"9876543021",consent:true};
  assert.throws(()=>visit({link,lead:{...lead,consent:false}}));
  assert.throws(()=>visit({link,lead:{...lead,org:"another"}}));
  for(const area of ["Town","City","Village"])visit({link,lead:{...lead,area}});
  assert.throws(()=>visit({link,lead}),/WAIT/);
  assert.equal((await business(session,{op:"read"})).leads.length,3);
  const second=crypto.randomUUID();
  db().prepare("INSERT INTO orgs(id,name,demo) VALUES (?,?,0)").run(second,"Other");
  try{assert.throws(()=>visit({link}),/MISSING/)}finally{db().prepare("DELETE FROM orgs WHERE id=?").run(second)}
  await business(session,{op:"hide"});
  assert.throws(()=>visit({link,lead}),/MISSING/);
  assert.throws(()=>visit({link:hidden.card.link}),/MISSING/);
  await publish(false);
  assert.notEqual((await business(session,{op:"read"})).card.link,hidden.card.link);
  assert.throws(()=>visit({link:hidden.card.link}),/MISSING/);
});
