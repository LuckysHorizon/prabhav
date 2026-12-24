import { SarvamError } from "./sarvam.ts";

/** A limit was reached. The message is written for the visitor. */
export class Refused extends Error {
  readonly wait: number;
  constructor(message: string, wait: number) {
    super(message);
    this.wait = wait;
  }
}

const messages = {
  setup: "The studio isn't connected to Sarvam yet. Please try again later.",
  credits: "New lines are paused for now. Your scene is saved on this device.",
  busy: "Sarvam is busy right now. Your scene is safe. Try again in a few seconds.",
  rejected: "This scene couldn't be used. Try describing it in different words.",
  unreadable: "The lines didn't come back properly. Your scene is safe. Try again.",
};
const statuses = { setup: 503, credits: 503, busy: 503, rejected: 422, unreadable: 502 };

/** What went wrong, in words for the writer. Details stay in our own log. */
export function explain(error: unknown, rejected = messages.rejected) {
  const kind = error instanceof SarvamError ? error.kind : "unreadable";
  console.error(JSON.stringify({
    event: "failed", kind,
    status: error instanceof SarvamError ? error.status : undefined,
    type: error instanceof Error ? error.name : typeof error,
  }));
  return { message: kind === "rejected" ? rejected : messages[kind], status: statuses[kind] };
}

export const problem = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

/** The reply for a request that failed or was refused. */
export function sorry(error: unknown, rejected?: string) {
  if (error instanceof Refused) {
    return Response.json({ error: error.message }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(error.wait) } });
  }
  const { message, status } = explain(error, rejected);
  return problem(message, status);
}

/** Browsers always send Origin with a POST. Anything from another site is refused. */
export function sameSite(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return Boolean(origin && host && URL.canParse(origin) && new URL(origin).host === host);
}

/** Reads a request body, but gives up as soon as it is too big. */
export async function readBody(request: Request, limit: number): Promise<Buffer | null> {
  if (!request.body) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJson(request: Request, limit = 24_000): Promise<unknown> {
  try {
    return JSON.parse((await readBody(request, limit))?.toString("utf8") ?? "null");
  } catch {
    return null;
  }
}

export const audio = (sound: Buffer, headers: Record<string, string> = {}) =>
  new Response(new Uint8Array(sound), { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store", ...headers } });

/** One line in our log for each paid request. Never what the writer said. */
export const note = (event: string, meter: { rupees: number; calls: { name: string; ms: number }[] }, more: object = {}) =>
  console.log(JSON.stringify({ event, ...more, rupees: Number(meter.rupees.toFixed(3)), calls: meter.calls.map((c) => [c.name, c.ms]) }));

/** Sends progress to the browser, one JSON object per line. */
export function stream<T extends object>(work: (send: (event: T) => void) => Promise<void>, done?: () => Promise<void>) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        try { controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); } catch { /* The writer left. */ }
      };
      try {
        await work(send);
      } catch (error) {
        send({ error: explain(error).message });
      } finally {
        await done?.();
      }
      try { controller.close(); } catch { /* Already closed. */ }
    },
  }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
