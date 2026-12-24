import { agent } from "../../../server/agent";
import { reminders } from "../../../server/reminders";
import { withBook, cloudFile } from "../../../server/supabase";
import { cloud, managed, setupEnabled } from "../../../server/platform";
import {
  business,
  enquirySummary,
  visit,
  cardImage,
  portfolioFile,
} from "../../../server/recommend";
import {
  manage,
  signIn,
  endSession,
  selectedFor,
  customerView,
  customerReply,
  rateWork,
  customerFile,
} from "../../../server/customer";
import { NextRequest, NextResponse } from "next/server";
import {
  requireUser,
  crewLogin,
  crewView,
  crewWrite,
  teamAdmin,
  auth,
  diaryAccess,
  submitDiary,
  logout,
  snapshot,
  mutate,
  readFile,
  demoEnabled,
  registrationOpen,
  clientReview,
} from "../../../server/db";
import { exportRecords, sourceArchive } from "../../../server/export";
import { renderStatus, submitRender, stopRender } from "../../../server/render";
import { report } from "../../../server/report";
import { answer } from "../../../domain/assistant";
import { designAdvice } from "../../../server/design";
import { inspectImage } from "../../../server/vision";
import { scanBill } from "../../../server/bill";
import { z } from "zod";
export const runtime = "nodejs";
export const maxDuration = 120;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { headers, status });
const limits = new Map<string, { start: number; n: number }>();
function rate(key: string, limit: number) {
  const now = Date.now();
  for (const [k, v] of limits) if (now - v.start > 60000) limits.delete(k);
  const cur = limits.get(key) || { start: now, n: 0 };
  limits.set(key, cur);
  if (++cur.n > limit) throw Error("WAIT");
}
function fail(e: unknown) {
  const msg =
    e instanceof z.ZodError ? "INVALID" : e instanceof Error ? e.message : "";
  const known = [
    "CLOUD",
    "AUTH",
    "NEW_PASSWORD",
    "CLOSED",
    "HOST_SETUP",
    "SETUP_CODE",
    "NO_MODEL",
    "AI_ACCESS", "AI_TIMEOUT", "AI_QUOTA", "AI_FAILED",
    "INVALID",
    "CONFLICT",
    "EXISTS",
    "LOGIN",
    "MISSING",
    "FILE",
    "ROSTER",
    "MARKED",
    "STOCK",
    "TRANSFER",
    "SCAN",
    "SETTLEMENT",
    "PAYABLE",
    "DELIVERY",
    "DISCOUNT",
    "DEPENDENCY",
    "DUPLICATE",
    "LIMIT",
    "RATE",
    "WAIT",
    "ARCHIVED",
    "PLAN",
  ];
  if (!known.includes(msg))
    console.error(
      "BuildAI request failed",
      e instanceof Error ? e.name : "error",
    );
  return json(
    { error: known.includes(msg) ? msg : "SERVER" },
    msg === "CLOUD" ? 503 : msg === "AUTH"
      ? 401
      : msg === "MISSING"
        ? 404
        : msg === "WAIT"
          ? 429
          : msg === "CONFLICT"
            ? 409
            : known.includes(msg)
              ? 400
              : 500,
  );
}
const getToken = (r: NextRequest) => r.cookies.get("buildai")?.value || "";
async function dispatch(req: NextRequest, handler: (r: NextRequest) => Promise<Response>) {
  try {
    return await withBook(() => handler(req));
  } catch (e) {
    return fail(cloud && (e as Error).message !== "CONFLICT" ? Error("CLOUD") : e);
  }
}
export async function GET(req: NextRequest) {
  // An absent cookie cannot grant access. Avoid loading the entire office
  // just to reject an anonymous session probe. Real sessions always revalidate.
  const path = req.nextUrl.pathname;
  if (path === "/api/customer/home" && !req.cookies.get("buildai_home")?.value)
    return fail(Error("AUTH"));
  if (path === "/api/state" && !getToken(req) && managed && !setupEnabled())
    return json({ demo: false, setup: true, registration: false });
  return dispatch(req, get);
}

async function get(req: NextRequest) {
  try {
    const [, , action, id] = req.nextUrl.pathname.split("/");
    const token = getToken(req);
    if (action === "customer") {
      const session = req.cookies.get("buildai_home")?.value || "";
      if (id === "sample") {
        const [, , , , link, media] = req.nextUrl.pathname.split("/");
        const { bytes, mime } = portfolioFile(link, media);
        const h = {
          ...headers,
          "Content-Security-Policy": "sandbox; default-src 'none'",
          "Content-Type": mime,
          "Accept-Ranges": "bytes",
        };
        const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
        if (range) {
          const from = Number(range[1]),
            to = Math.min(
              range[2] ? Number(range[2]) : bytes.length - 1,
              bytes.length - 1,
            );
          if (from > to)
            return new Response(null, {
              status: 416,
              headers: {
                ...headers,
                "Content-Range": "bytes */" + bytes.length,
              },
            });
          return new Response(bytes.slice(from, to + 1), {
            status: 206,
            headers: {
              ...h,
              "Content-Range": "bytes " + from + "-" + to + "/" + bytes.length,
            },
          });
        }
        return new Response(bytes, { headers: h });
      }
      if (id === "picture")
        return new Response(cardImage(req.nextUrl.pathname.split("/")[4]), {
          headers: { ...headers, "Content-Type": "image/jpeg" },
        });
      if (id === "choice")
        return json(selectedFor(token, req.nextUrl.pathname.split("/")[4]));
      if (id === "home") return json(customerView(session));
      if (id === "file") {
        const id = req.nextUrl.pathname.split("/")[4];
        const f = customerFile(session, id);
        return new Response(new Uint8Array(cloud ? await cloudFile(id) : f.bytes), {
          headers: {
            ...headers,
            "Content-Type": f.mime,
            "Content-Security-Policy": "sandbox; default-src 'none'",
            "Content-Disposition": "inline",
          },
        });
      }
      throw Error("MISSING");
    }
    if (action === "export" || action === "source") {
      const hosting =
        action === "source" &&
        req.nextUrl.searchParams.get("hostinger") === "1";
      rate(token + "/export", 10);
      return new Response(
        action === "export"
          ? exportRecords(token)
          : sourceArchive(token, hosting),
        {
          headers: {
            ...headers,
            "Content-Type": "application/zip",
            "Content-Disposition":
              "attachment; filename=BuildAI-" +
              (hosting ? "Hostinger" : action) +
              ".zip",
          },
        },
      );
    }
    if (action === "render") {
      return json(
        renderStatus(token, id, req.nextUrl.searchParams.has("resume")),
      );
    }
    if (action === "file") {
      const f = readFile(token, id);
      return new Response(new Uint8Array(cloud ? await cloudFile(id) : f.bytes), {
        headers: {
          ...headers,
          "Content-Type": f.mime,
          "Content-Disposition":
            "inline; filename*=UTF-8''" + encodeURIComponent(f.name),
          "Content-Security-Policy": "sandbox; default-src 'none'",
        },
      });
    }
    if (action === "diary") return json(diaryAccess(token));
    if (action === "state") {
      try {
        return json({
          state: snapshot(token),
          registration: registrationOpen(),
        });
      } catch (e) {
        if ((e as Error).message === "AUTH")
          return json({
            demo: demoEnabled(),
            setup: managed,
            registration: registrationOpen(),
          });
        throw e;
      }
    }
    if (action === "report") {
      const state = snapshot(token),
        p = state.projects.find((p) => p.id === id);
      if (!p) throw Error("MISSING");
      const statement = req.nextUrl.searchParams.has("statement");
      const handover = !statement && req.nextUrl.searchParams.has("handover");
      const all =
        !statement && !handover && req.nextUrl.searchParams.has("full");
      return new Response(
        new Uint8Array(await report(state, p, all, statement, handover)),
        {
          headers: {
            ...headers,
            "Content-Type": "application/pdf",
            "Content-Disposition":
              "attachment; filename=BuildAI-" +
              (statement
                ? "Statement"
                : handover
                  ? "Handover"
                  : all
                    ? "Project"
                    : "BOQ") +
              ".pdf",
          },
        },
      );
    }
    throw Error("MISSING");
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: NextRequest) {
  try {
    if (
      req.headers.get("x-buildai") !== "1" ||
      !req.headers.get("content-type")?.startsWith("application/json") ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      throw Error("AUTH");
    if (Number(req.headers.get("content-length")) > 8700000)
      throw Error("FILE");
    const data = await req.json();
    if (req.nextUrl.pathname === "/api/team" && data?.op === "view" &&
        !req.cookies.get("buildai_team")?.value)
      return fail(Error("AUTH"));
    return dispatch(req, () => post(req, data));
  } catch (e) {
    return fail(e instanceof SyntaxError ? Error("INVALID") : e);
  }
}
async function post(req: NextRequest, data: Awaited<ReturnType<NextRequest["json"]>>) {
  try {
    const action = req.nextUrl.pathname.split("/")[2],
      token = getToken(req);
    const ip = req.headers.get("x-real-ip") || "local";
    if (action === "agent") {
      rate(token + "/agent", 12);
      return json(await agent(token, data));
    }
    if(action==="design-advice"){
      rate(token+"/design-advice",5);
      return json(await designAdvice(token,data));
    }
    if (action === "vision") {
      rate(token + "/vision", 5);
      return json(await inspectImage(token, data));
    }
    if (action === "team-admin") {
      rate(token + "/team", 40);
      return json(teamAdmin(token, data));
    }
    if (action === "reminders") {
      rate(token + "/wa", 50);
      return json(reminders(token, data));
    }
    if (action === "team") {
      const key = req.cookies.get("buildai_team")?.value || "";
      if (data?.op === "login" || data?.op === "logout") {
        const login = data.op === "login";
        if (login) {
          rate(ip + "/crew-login", 25);
          rate(
            String(data.login).trim().toLowerCase().slice(0, 12) + "/member",
            8,
          );
        }
        const value = login ? crewLogin(data) : "";
        if (key) logout(key);
        const res = json({ ok: true });
        res.cookies.set("buildai_team", value, {
          path: "/api/team",
          httpOnly: true,
          sameSite: "lax",
          secure:
            managed ||
            req.headers.get("x-forwarded-proto") === "https" ||
            req.nextUrl.protocol === "https:",
          maxAge: login ? 43200 : 0,
        });
        return res;
      }
      rate(key + "/crew", 80);
      if (data?.op !== "view") crewWrite(key, data);
      return json(crewView(key, data?.siteId));
    }
    if (action === "customer") {
      const op = req.nextUrl.pathname.split("/")[3],
        session = req.cookies.get("buildai_home")?.value || "";
      if (op === "rating") {
        rate(session + "/rating", 15);
        return json(rateWork(session, data));
      }
      if (op === "business" && data?.op === "summary")
        return json(enquirySummary(token));
      if (op === "business") return json(await business(token, data));
      if (op === "visit") {
        rate(ip + "/visit", 80);
        if (data?.lead) {
          rate(ip + "/enquiry", 6);
          rate(String(data?.link).slice(0, 40) + "/enquiry", 25);
        }
        return json(visit(data));
      }
      if (op === "manage") return json(manage(token, data));
      if (op === "reply") {
        rate(session + "/customer", 25);
        return json(customerReply(session, data));
      }
      if (op === "login" || op === "activate" || op === "logout") {
        if (op === "logout") endSession(session);
        else {
          rate(ip + "/home", 30);
          rate(String(data?.login).slice(0, 10) + "/home-login", 10);
        }
        const value = op === "logout" ? "" : signIn(data, op === "activate");
        const res = json({ ok: true });
        res.cookies.set("buildai_home", value, {
          httpOnly: true,
          path: "/api/customer",
          secure:
            managed ||
            req.headers.get("x-forwarded-proto") === "https" ||
            req.nextUrl.protocol === "https:",
          sameSite: "lax",
          maxAge: value ? 604800 : 0,
        });
        return res;
      }
      throw Error("MISSING");
    }
    if (["demo", "register", "login", "recover", "logout"].includes(action)) {
      rate(ip + "/accounts", 40);
      if (action === "logout") logout(token);
      const result =
        action === "logout"
          ? { session: "", code: "" }
          : auth(action, data, token);
      const res = json({
        state: result.session ? snapshot(result.session) : null,
        code: result.code,
        demo: demoEnabled(),
        registration: registrationOpen(),
        setup: managed,
      });
      res.cookies.set("buildai", result.session, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure:
          managed ||
          req.headers.get("x-forwarded-proto") === "https" ||
          req.nextUrl.protocol === "https:",
        maxAge: result.session ? 2592000 : 0,
      });
      return res;
    }
    if (action === "render") {
      rate(token + "/render", 8);
      const job=await submitRender(token,data);
      return json(job,job.state==="running"?202:200);
    }
    if (action === "render-stop")
      return json(stopRender(token, z.object({ id: z.uuid() }).parse(data).id));
    if (action === "scan") {
      rate(token + "/scan", 8);
      return json(await scanBill(token, data));
    }
    if (action === "review") {
      rate(ip + "/review", 40);
      return json(clientReview(data));
    }
    if (action === "diary") {
      rate(token + "/diary", 60);
      return json({ id: submitDiary(token, data) });
    }
    if (action === "change") {
      const {actor, ...input} = data ?? {};
      if (actor !== undefined && requireUser(token).profile.id !== actor) throw Error("AUTH");
      return json({ id: mutate(token, input), state: snapshot(token) });
    }
    if (action === "ask") {
      rate(token + "/assistant", 60);
      const query = z
        .object({
          projectId: z.uuid(),
          question: z.string().min(1).max(500),
          hi: z.boolean(),
        })
        .parse(data);
      const p = snapshot(token).projects.find((x) => x.id === query.projectId);
      if (!p) throw Error("MISSING");
      return json({ answer: answer(p, query.question, query.hi) });
    }
    throw Error("MISSING");
  } catch (e) {
    return fail(e);
  }
}
