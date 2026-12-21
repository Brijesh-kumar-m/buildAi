// Server only. No client, project, or drawing data is needed to check the catalog.
const base = "https://generativelanguage.googleapis.com/v1beta/models";
export const geminiKey = () => process.env.BUILDAI_GEMINI_KEY?.trim();
export function models(image = false) {
  const configured = image ? process.env.BUILDAI_GEMINI_IMAGE_MODEL : process.env.BUILDAI_GEMINI_MODEL;
  if (configured) return /^gemini-[a-z0-9.-]+$/.test(configured) && configured.includes("image") === image ? [configured] : [];
  return image
    ? ["gemini-2.5-flash-image","gemini-3.1-flash-image","gemini-3.1-flash-image-preview"]
    : ["gemini-2.5-flash","gemini-3.5-flash","gemini-3-flash-preview","gemini-3.1-flash-lite"];
}
function headers() {
  const key = geminiKey();
  if (!key) throw Error("NO_MODEL");
  return {"content-type":"application/json","x-goog-api-key":key};
}
export async function modelAvailability() {
  const res=await fetch(base+"?pageSize=1000",{headers:headers(),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!res.ok) return "catalog HTTP "+res.status;
  const catalog=(await res.json()).models??[];
  const available = (image) => models(image).find(id=>catalog.some(m=>m.name==="models/"+id && m.supportedGenerationMethods?.includes("generateContent")))??"unavailable";
  return "catalog OK, text "+available(false)+", image "+available(true);
}

// Only retry model-not-found responses. Do not replay potentially billable requests.
export async function generateContent(body, signal, image=false) {
  try {
    return await requestContent(body,signal,image);
  } catch(error) {
    if(signal.aborted || error?.name==="TimeoutError" || error?.name==="AbortError")throw Error("AI_TIMEOUT");
    throw error;
  }
}
async function requestContent(body,signal,image) {
  for (const id of models(image)) {
    // Short structured advice needs no additional reasoning tokens on Flash 2.5.
    const payload = id==="gemini-2.5-flash" && !image && body.generationConfig?.responseSchema
      ? {...body,generationConfig:{...body.generationConfig,thinkingConfig:{thinkingBudget:0}}}
      : body;
    const response=await fetch(base+"/"+id+":generateContent",{
      method:"POST",redirect:"error",cache:"no-store",signal,headers:headers(),body:JSON.stringify(payload)
    });
    if(response.status===404) continue;
    if(response.status===429)throw Error("AI_QUOTA");
    if(response.status===401||response.status===403)throw Error("AI_ACCESS");
    if(!response.ok)throw Error("AI_FAILED");
    return response.json();
  }
  throw Error("NO_MODEL");
}
