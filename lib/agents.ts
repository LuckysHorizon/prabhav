import { createHash } from "node:crypto";
import { functions, instructions, type AccessEvent, type AccessInput } from "./access.ts";
import { SarvamError, type Meter } from "./sarvam.ts";
import { seal, sealed } from "./sign.ts";

/** Sarvam's Managed Agents. The access agent lives there, and its tools run in the visitor's browser. */
const base = "https://chat.sarvamclaw.sarvam.ai", model = "deepseekv4.1-flash-1017";
/** Rupees per million tokens for that model: input, cached input, output. */
const price = [14, 0.25, 55];

const settings = {
  version: 1, model, fallback: ["deepseekv4.1-flash-1214"], reasoning: "none", temperature: 0.2, max_output_tokens: 1500,
  limits: { max_turns: 20, max_tool_calls_per_turn: 30, max_tokens_per_turn: 600_000 },
  // It has our tools and nothing else: no web, no code, no files.
  builtin_tools: { web_search: false, sandbox: false, code_mode: false, todo: false, schedules: false, clarify: false, subagents: false },
  functions, function_timeout_seconds: 900,
};
const family = "prabhav-access-";
/** The name carries a fingerprint of the agent, so each version of the app always finds the agent it was written for. */
export const agentName = family + createHash("sha256").update(JSON.stringify([instructions, settings])).digest("hex").slice(0, 10);

async function talk(path: string, { method = "POST", body, timeout = 20_000, once }: { method?: string; body?: unknown; timeout?: number; once?: string } = {}) {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new SarvamError("setup");
  let response: Response;
  try {
    response = await fetch(base + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout),
      headers: { Authorization: `Bearer ${key}`, "X-Panja-Origin": "managed_agents", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(once ? { "Idempotency-Key": once } : {}) },
    });
  } catch { throw new SarvamError("busy"); }
  if (response.ok) return response;
  const { status } = response;
  await response.body?.cancel();
  throw new SarvamError(status === 402 ? "credits" : status === 401 || status === 403 ? "setup" : status === 429 || status >= 500 ? "busy" : "rejected", status);
}

const all = async () => ((await (await talk("/v2/agents?limit=100", { method: "GET" })).json()) as { data: { id: string; name: string }[] }).data;
let known = "";
async function agent() {
  known ||= (await all()).find((a) => a.name === agentName)?.id ?? "";
  if (!known) throw new SarvamError("setup");
  return known;
}

/** Makes the agent on Sarvam, if this version of it isn't there yet. Run by scripts/access-agent.ts, never by a visitor. */
export async function publish(tidy = false) {
  const before = await all(), here = before.find((a) => a.name === agentName);
  let id = here?.id;
  if (!id) {
    id = ((await (await talk("/v2/agents", { body: { name: agentName, instructions, settings } })).json()) as { id: string }).id;
    const { version } = (await (await talk(`/v2/agents/${id}/versions`, { body: { note: "From lib/access.ts" } })).json()) as { version?: number };
    await talk(`/v2/agents/${id}/deploy`, { body: { version: version ?? 1 } });
  }
  const old = before.filter((a) => a.name.startsWith(family) && a.name !== agentName);
  if (tidy) for (const a of old) await talk(`/v2/agents/${a.id}`, { method: "DELETE" });
  return { made: !here, old: old.length };
}

// The browser holds a sealed ticket, so nobody can open a session that isn't theirs.
const day = 24 * 60 * 60_000;
export const ticket = (id: string, now = Date.now()) => { const until = now + day / 4; return `${id}.${until}.${seal("access", id, until)}`; };
export function sessionOf(text: string, now = Date.now()) {
  const [id = "", until = "", signature = ""] = text.split(".");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id) || !(Number(until) > now) || !sealed(signature, "access", id, Number(until))) throw new SarvamError("rejected");
  return id;
}

/** Reads Sarvam's stream of events, and passes on only what the browser needs. */
export async function relay(body: ReadableStream<Uint8Array>, send: (event: AccessEvent) => void, meter: Meter) {
  const reader = body.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader(), start = Date.now();
  let text = "", ended = false, waiting = false;
  for (;;) {
    const { done, value } = await reader.read();
    text += value ?? "";
    const rows = text.split("\n");
    text = done ? "" : rows.pop() ?? "";
    for (const row of rows) {
      if (!row.startsWith("data:") || row.includes("[DONE]")) continue;
      const event = JSON.parse(row.slice(5));
      if (event.type === "text-delta") send({ say: String(event.delta) });
      else if (event.type === "text-end") send({ say: "\n" });
      else if (event.type === "data-function-call-request") {
        waiting = true;
        send({ request: event.data.requestId, calls: event.data.calls.map((c: { toolCallId: string; name: string; arguments: unknown }) => ({ id: c.toolCallId, name: c.name, input: c.arguments })) });
      }
      else if (event.type === "data-turn-limit") send({ limit: true });
      else if (event.type === "error" || event.type === "data-stream-interrupted") throw new SarvamError("busy");
      else if (event.type === "finish") {
        ended = true;
        const used = event.messageMetadata?.usage;
        // The count for a whole request comes with its last step. Until then a small share is set aside for each step.
        const rupees = used ? ((used.inputTokens - used.cachedInputTokens) * price[0] + used.cachedInputTokens * price[1] + used.outputTokens * price[2]) / 1e6 : 0.02;
        meter.add("agent", Date.now() - start, rupees);
      }
    }
    if (done) break;
  }
  if (!ended && !waiting) throw new SarvamError("busy");
}

/** One step: a new request, or the results of the tools the agent asked for. */
export async function step(input: Extract<AccessInput, { do: "start" | "say" | "results" }>, send: (event: AccessEvent) => void, meter: Meter) {
  const agentId = await agent();
  let id: string;
  if (input.do === "start") {
    id = ((await (await talk("/v1/conversations", { body: { agentId } })).json()) as { id: string }).id;
    send({ session: ticket(id) });
  } else id = sessionOf(input.session);
  const facts = input.do === "start" ? `The video is ${input.seconds.toFixed(1)} seconds long, ${input.wide ? "wide" : "upright"}, ${input.sound ? "with sound" : "with no sound"}.\n\nThe person's request:\n` : "";
  const response = input.do === "results"
    ? await talk(`/v1/conversations/${id}/tool-results`, { timeout: 100_000, once: input.request, body: { requestId: input.request, results: input.results.map((r) => ({ toolCallId: r.id, output: r.output, isError: r.failed })) } })
    : await talk("/v1/responses", { timeout: 100_000, body: { id, agentId, message: { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: facts + input.text }] } } });
  await relay(response.body!, send, meter);
}

/** Stops the agent. `forget` also deletes the conversation on Sarvam. */
export async function halt(session: string, forget: boolean) {
  const id = sessionOf(session);
  await talk(`/v1/conversations/${id}/stop`, { body: {} }).catch(() => {});
  if (forget) await talk(`/v1/conversations/${id}`, { method: "DELETE" });
}
