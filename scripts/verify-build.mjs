import {spawnSync} from "node:child_process";
import {readdirSync} from "node:fs";
// Run tests against disposable records without inheriting deployment credentials.
if(process.env.VERCEL==="1"){
 const files=readdirSync("tests").filter(name=>name.endsWith(".test.ts")).map(name=>"tests/"+name);
 const result=spawnSync(process.execPath,["--import","tsx","--test","--test-concurrency=2",...files],{stdio:"inherit",env:{PATH:process.env.PATH,LANG:"C.UTF-8",NODE_ENV:"test",TZ:"Asia/Kolkata"}});
 process.exitCode=result.status??1;
}

// Non-billable catalog lookup only. Never log keys, requests or response bodies.
if (process.env.VERCEL_ENV==="production" && process.env.BUILDAI_GEMINI_KEY && !process.exitCode) {
  try {
    const {modelAvailability}=await import("../server/gemini.mjs");
    console.log("Gemini readiness:",await modelAvailability());
  } catch { console.log("Gemini readiness: catalog unavailable"); }
}
