import { generateContent, geminiKey, models } from "./gemini.mjs";
import { goals, priorities } from "../domain/design";
import { themes } from "../domain/scope";
import { types } from "../domain/plan";
import { managed } from "./platform";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { randomUUID, randomInt } from "node:crypto";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { db, requireUser } from "./db";

// This private pilot uses one persistent Node worker. Only the fixed prompt
// fragments below reach the inference process. No user-supplied paths or text.
const spaces = {
  Bath:"compact Indian bathroom with non-slip floor and ventilation",
  Pooja:"dedicated Indian prayer room with a clean raised shrine and warm light",
  Stairs:"well-lit staircase, secure handrails",
  Parking:"residential parking bay with clear access",
  Passage:"uncluttered circulation space",
  Store:"organised household store with accessible shelving",
  Terrace:"open residential roof terrace, preserve perimeter parapet",
  Balcony:"shaded residential balcony",
  Garden:"small residential garden planted with local greenery",
  Utility:"ventilated laundry space",
  Bedroom:
    "bedroom interior, comfortable bed with linen, cushions, warm wood, curtains",
  Living:
    "family living room interior, comfortable sofa, coffee table, soft woven rug",
  Lounge:
    "upstairs family lounge interior with comfortable sofa, coffee table, rug",
  Dining:
    "dining room interior with wood dining table and upholstered chairs, pendant lights",
  Study: "home office interior with a desk, chair and shelving, indoor plant",
  Kitchen:
    "modular kitchen interior with stone countertop, sink, wood cabinets and stove",
  Exterior:
    "residential building exterior in India, contemporary house facade, street level architectural photo",
};
const looks = {
  natural:
    "light oak, cream walls, subtle sage tones, elegant simple everyday family home",
  modern:
    "contemporary minimalist design, white plaster, pale stone, charcoal accents and walnut wood",
  indian:
    "modern Indian design, warm teak, terracotta details, subtle handmade Indian patterns and brass accents",
};
const request = z
  .object({
    projectId: z.uuid(),
    space:z.enum([...types,"Exterior"] as const),
    drawing:z.object({
      view:z.enum(["front","left","right","room"]),width:z.number().positive().max(500),
      depth:z.number().positive().max(500),levels:z.number().int().min(1).max(4),
      finish:z.number().int().min(0).max(2),goal:z.enum(goals),perspective:z.boolean().optional()
    }).strict().optional(),
    style: z.enum(["natural", "modern", "indian"]),
    evening: z.boolean(),
    externalConsent: z.literal(true).optional(),
    reference: z.string().min(160).max(700000).base64(),
  })
  .strict();
type Input = z.infer<typeof request>;
type Job = Omit<Input, "reference"> & {
  id: string;
  owner: string;
  state: "running" | "ready" | "failed" | "cancelled";
  start: number;
  image?: string;
  reference?: string;
  stop?: () => void;
  pending?: Promise<void>;
  failure?:string;
};
const pool = new Map<string, Job>();
let active: Job | undefined;
const root = resolve(process.env.BUILDAI_RENDER_DIR || ".render");
const cli = join(root, "bin", "sd-cli");
const model = join(root, "dream.safetensors");
const tiny = join(root, "tae.safetensors");
function provider() {
  return !!geminiKey() && models(true).length>0;
}
function enabled() {
  if (provider()) return true;
  return !managed && existsSync(cli) && existsSync(model) && existsSync(tiny);
}
function read(job: Job, reference = false) {
  const { id, state, start, space, style, evening, image, projectId } = job;
  return {
    id,
    state,
    start,
    space,
    style,
    evening,
    image,
    projectId,
    reference: reference ? job.reference : undefined,
  };
}
function owned(token: string, id: string) {
  const actor = requireUser(token),
    job = pool.get(id);
  if (!job || job.owner !== actor.profile.id) throw Error("MISSING");
  return job;
}
export function renderStatus(
  token: string,
  id?: string,
  includeReference = false,
) {
  if (!id) {
    const actor = requireUser(token);
    if(actor.profile.demo && provider())return {enabled:false};
    return { enabled: enabled(), ...(provider() ? { external: true } : {}) };
  }
  return read(owned(token, id), includeReference);
}
export function stopRender(token: string, id: string) {
  const job = owned(token, id);
  if (job.state === "running") {
    job.state = "cancelled";
    job.stop?.();
  }
  return read(job);
}
function prompt(job: Job) {
  return [
    "RAW real estate photograph",
    spaces[job.space],
    job.drawing?[
      job.drawing.perspective?"Convert this 3D reference to a single professional photograph of the finished home. Lock the camera angle, framing, geometry, door and window positions. Retain the visible furniture and materials. Add realistic plaster grain, wood texture, reflections and natural contact shadows. No new openings, balconies or structures. No CGI or diagram.":"",
      job.drawing.view==="room"?
        (job.drawing.perspective?"Room dimensions ":"Generate an eye-level realistic perspective based on the top-down room furniture plan, ")+job.drawing.width+" by "+job.drawing.depth+" ft. Preserve the arrangement and access.":
        "Generate a street-level view of this "+job.drawing.view+" elevation. Exactly "+job.drawing.levels+" levels including ground. Plot "+job.drawing.width+" by "+job.drawing.depth+" ft. Preserve setbacks, railings, balcony and openings. No extra floors.",
      "Follow the supplied palette and "+themes[job.drawing.finish].detail[0],
      priorities[job.drawing.goal],"Mirzapur, Uttar Pradesh, India. No text, labels or watermarks."
    ].join(" "):looks[job.style],
    job.evening
      ? "warm evening light, soft amber lighting"
      : "daylight, sunlight, soft shadows",
    "photorealistic, realistic textures, detailed architectural photography, 35mm, high detail, unoccupied",
  ].join(", ");
}
async function generateExternal(job: Job, clean: Buffer) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 85000);
  job.stop = () => controller.abort();
  try {
    const payload=await generateContent({
      contents:[{parts:[
        {text:(job.drawing&&!job.drawing.perspective?"Visualise this architectural drawing. ":"Create one architectural visualisation of this supplied 3D view. Keep the camera, walls and openings. ") + prompt(job)},
        {inlineData:{mimeType:"image/png",data:clean.toString("base64")}}
      ]}],generationConfig:{responseModalities:["TEXT","IMAGE"]}
    },controller.signal,true);
    const part = payload?.candidates?.[0]?.content?.parts?.find(
      (p: { inlineData?: { data?: string } }) => !!p.inlineData?.data,
    );
    const b = z.string().max(16000000).base64().parse(part?.inlineData?.data);
    const photo = await sharp(Buffer.from(b, "base64"), {
      limitInputPixels: 16777216,
    })
      .resize({
        width: 1536,
        height: 1536,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();
    if (job.state === "running") {
      job.image = photo.toString("base64");
      job.state = "ready";
    }
  } finally {
    clearTimeout(timeout);
  }
}
async function run(job: Job, data: Buffer) {
  const folder = await mkdtemp(join(tmpdir(), "buildai-render-"));
  try {
    const input = join(folder, "view.png"),
      output = join(folder, "concept.png");
    const { data: clean, info } = await sharp(data, {
      limitInputPixels: 600000,
    })
      .removeAlpha()
      .png()
      .toBuffer({ resolveWithObject: true });
    if (
      !["512x384", "384x512", "448x448"].includes(
        info.width + "x" + info.height,
      )
    )
      throw Error("FILE");
    job.reference = clean.toString("base64");
    if (job.state !== "running") return;
    if (provider()) {
      await generateExternal(job, clean);
      return;
    }
    await writeFile(input, clean, { mode: 0o600 });
    if (job.state !== "running") return;
    const args = [
      "-m",
      model,
      "--taesd",
      tiny,
      "-i",
      input,
      "-W",
      String(info.width),
      "-H",
      String(info.height),
      "--steps",
      "5",
      "--strength",
      "0.56",
      "--sampling-method",
      "lcm",
      "--scheduler",
      "lcm",
      "--cfg-scale",
      "1.0",
      "--attn-type",
      "flash",
      "-t",
      "2",
      "-s",
      String(randomInt(1, 2147483646)),
      "--disable-image-metadata",
      "-p",
      prompt(job),
      "-o",
      output,
    ];
    await new Promise<void>((ok, fail) => {
      const proc = execFile(
        cli,
        args,
        {
          cwd: folder,
          timeout: 600000,
          killSignal: "SIGKILL",
          env: {
            NODE_ENV: process.env.NODE_ENV,
            LD_LIBRARY_PATH: join(root, "bin"),
            OMP_NUM_THREADS: "2",
            PATH: "/usr/bin:/bin",
            HOME: folder,
          },
        },
        (e) => (e ? fail(e) : ok()),
      );
      job.stop = () => {
        proc.kill("SIGKILL");
      };
    });
    if (job.state !== "running") return;
    const photo = await sharp(output, { limitInputPixels: 600000 })
      .jpeg({ quality: 95 })
      .toBuffer();
    if (job.state === "running") {
      job.image = photo.toString("base64");
      job.state = "ready";
    }
  } finally {
    job.stop = undefined;
    await rm(folder, { force: true, recursive: true });
  }
}
export function startRender(token: string, body: unknown) {
  const actor = requireUser(token);
  const { reference, externalConsent, ...settings } = request.parse(body);
  if (
    !db()
      .prepare("SELECT id FROM projects WHERE id=? AND org=? AND archived=0")
      .get(settings.projectId, actor.org)
  )
    throw Error("MISSING");
  if (!enabled() || (provider() && actor.profile.demo) || (settings.drawing && !provider())) throw Error("NO_MODEL");
  if(settings.drawing && ((settings.space==="Exterior") === (settings.drawing.view==="room")))throw Error("INVALID");
  if (provider() && !externalConsent) throw Error("INVALID");
  if (active) throw Error("WAIT");
  const data = Buffer.from(reference, "base64");
  if (data.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw Error("FILE");
  const job: Job = {
    ...settings,
    id: randomUUID(),
    owner: actor.profile.id,
    start: Date.now(),
    state: "running",
  };
  active = job;
  pool.set(job.id, job);
  if (pool.size > 24) pool.delete(pool.keys().next().value!);
  job.pending = run(job, data)
    .catch((e) => {
      job.failure=["AI_TIMEOUT","AI_ACCESS","AI_QUOTA","NO_MODEL","FILE"].includes(e?.message)?e.message:"AI_FAILED";
      if (job.state === "running") job.state = "failed";
    })
    .finally(() => {
      active = undefined;
      setTimeout(() => pool.delete(job.id), 30 * 60 * 1000).unref();
    });
  return read(job);
}

// Return cloud images in the original request. A retry can hit a different worker.
export async function submitRender(token:string,body:unknown){
  const initial=startRender(token,body);
  if(!provider())return initial;
  const job=owned(token,initial.id);
  try{
    await job.pending;
    if(job.state!=="ready" || !job.image)throw Error(job.failure??"AI_FAILED");
    return read(job);
  }finally{pool.delete(job.id)}
}
