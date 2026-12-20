// Supabase Edge Function, deployed separately from Next.js. Substitute the
// SHA-256 digest at deployment. The corresponding token lives only in Vercel.
const expected = "BUILD_AI_TOKEN_SHA256";
Deno.serve(async (request) => {
  const token = request.headers.get("x-buildai-server") ?? "";
  const headers = {
    "cache-control": "no-store",
    "content-type": "application/json",
  };
  const deny = () => new Response("null", { status: 403, headers });
  if (request.method !== "POST" || !/^[a-f0-9]{64}$/.test(token)) return deny();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  const hash = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== expected) return deny();
  const op = new URL(request.url).pathname.split("/").pop();
  if (!["read", "save", "file"].includes(op)) return deny();
  const key =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
  if (!key) return new Response("null", { status: 503, headers });
  const res = await fetch(
    Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/buildai_" + op,
    {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        apikey: key,
        ...(key.startsWith("eyJ") ? { authorization: "Bearer " + key } : {}),
      },
      body: await request.arrayBuffer(),
    },
  );
  if (!res.ok) return new Response("null", { status: 503, headers });
  return new Response(res.body, { headers });
});
