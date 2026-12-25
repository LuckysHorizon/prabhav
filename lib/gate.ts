import { randomUUID } from "node:crypto";
import { checkBotId } from "botid/server";
import { cookies } from "next/headers";
import { problem, sameSite } from "./http.ts";
import { admit, network, type Kind } from "./limits.ts";
import { Meter, SarvamError } from "./sarvam.ts";
import { seal, sealed } from "./sign.ts";
import { ready, store } from "./store.ts";

const live = () => Boolean(process.env.VERCEL);
// Browsers only accept the __Host- name on a secure cookie set by this exact site.
const names = () => live() ? { device: "__Host-prabhav", judge: "__Host-judge" } : { device: "prabhav", judge: "judge" };
const locked = () => ({ httpOnly: true, secure: live(), sameSite: "strict", path: "/" } as const);

/** The free checks: our own page, and a person rather than a script. Null means carry on. */
export async function refuse(request: Request): Promise<Response | null> {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  if (!live()) return null;
  try {
    const { isBot } = await checkBotId();
    if (isBot) return problem("We couldn't tell that this came from a person. Reload the page and try again.", 403);
  } catch (error) {
    // The money limits still hold, so a fault in the bot check doesn't shut writers out.
    console.error(JSON.stringify({ event: "botcheck", problem: error instanceof Error ? error.name : "unknown" }));
  }
  return null;
}

async function visitor(request: Request) {
  const jar = await cookies();
  const { device: name, judge } = names();
  let [device = "", signature = ""] = (jar.get(name)?.value ?? "").split(".");
  if (!device || !sealed(signature, "device", device)) {
    device = randomUUID();
    jar.set(name, `${device}.${seal("device", device)}`, { ...locked(), maxAge: 30 * 24 * 60 * 60 });
  }
  // Vercel sets this header itself, so a visitor can't fake it. Only a scrambled form is stored.
  const address = request.headers.get("x-real-ip") ?? "local";
  return { device, network: seal("network", network(address)).slice(0, 22), judge: invited(jar.get(judge)?.value ?? "") };
}

/** Opens a paid request: reserves its cost, or refuses. Always call `done` afterwards. */
export async function enter(request: Request, kind: Kind, extra = 0) {
  if (!ready()) throw new SarvamError("setup");
  const settle = await admit(store(), kind, await visitor(request), extra);
  const meter = new Meter();
  return { meter, done: () => settle(meter.rupees) };
}

/** A judge's link is "expiry.signature". It skips the daily share for each device and network. The total budget still holds. */
export const inviteJudge = (until: number) => `${until}.${seal("judge", until)}`;
export function invited(code: string, now = Date.now()) {
  const [until = "", signature = ""] = code.split(".");
  return Number(until) > now && sealed(signature, "judge", Number(until));
}
export async function welcome(code: string) {
  if (!invited(code)) return false;
  const until = Number(code.split(".")[0]);
  (await cookies()).set(names().judge, code, { ...locked(), expires: new Date(until) });
  return true;
}
