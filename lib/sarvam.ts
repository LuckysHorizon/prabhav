import { z } from "zod";

/**
 * Every call Prabhav makes to Sarvam's models goes through `call` in this file.
 *
 *   Sarvam's latest TTS model, and Bulbul as its backup
 *                  POST /text-to-speech         lib/voice.ts
 *   Saaras         POST /speech-to-text         lib/hear.ts
 *   Dictate        POST /v2/dictate             lib/dictate.ts
 *   Sarvam Translate  POST /translate          lib/letters.ts
 *   Transliteration   POST /transliterate      lib/letters.ts
 *   Sarvam 105B    POST /v1/chat/completions    lib/talk.ts
 *   Token Factory  POST /v2/chat/completions    lib/writing.ts, lib/rework.ts, lib/short.ts, lib/scan.ts, lib/describe.ts, lib/saathi.ts, lib/pilot.ts
 *   Sarvam Prism   POST /v2/systemone           lib/writing.ts
 *   Document AI    POST /doc-ai/v1/job/parse    lib/scan.ts
 *   Voice cloning  POST /voices/clone           lib/voice.ts
 *
 * Managed Agents has an address of its own, so lib/agents.ts calls it.
 */
const base = "https://api.sarvam.ai";

/** Safe to show to people. Sarvam's own message stays on the server. */
export class SarvamError extends Error {
  readonly kind: "setup" | "credits" | "busy" | "rejected" | "unreadable";
  readonly status: number;
  constructor(kind: SarvamError["kind"], status = 0) {
    super(kind);
    this.kind = kind;
    this.status = status;
  }
}

/** Adds up what one request cost, in rupees, from public prices. */
export class Meter {
  rupees = 0;
  calls: { name: string; ms: number; rupees: number }[] = [];
  add(name: string, ms: number, rupees: number) {
    this.rupees += rupees;
    this.calls.push({ name, ms, rupees });
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sends a POST, or a GET when there is no body. `retries` is how often a busy service is asked again. */
export async function call(path: string, body?: unknown, timeout = 60_000, retries = 2): Promise<unknown> {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new SarvamError("setup");
  const form = body instanceof FormData;

  for (let attempt = 0; ; attempt++) {
    let response: Response | undefined;
    try {
      response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "api-subscription-key": key,
          ...(form || body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: form ? body : body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      if (attempt >= 1) throw new SarvamError("busy");
    }
    if (response?.ok) return response.json();
    if (response) {
      const { status } = response;
      const temporary = status === 429 || status >= 500;
      if (!temporary || attempt >= retries) {
        await response.body?.cancel();
        const kind =
          status === 402 ? "credits"
          : status === 401 || status === 403 ? "setup"
          : temporary ? "busy"
          : "rejected";
        throw new SarvamError(kind, status);
      }
      const asked = Number(response.headers.get("retry-after")) * 1000;
      await response.body?.cancel();
      await wait(Math.min(asked || 600 * 2 ** attempt, 5000) + Math.random() * 300);
    } else {
      await wait(600 + Math.random() * 300);
    }
  }
}

const reply = z.object({
  choices: z.array(z.object({
    finish_reason: z.string().nullish(),
    message: z.object({ content: z.string().nullish() }),
  })).min(1),
  usage: z.object({
    prompt_tokens: z.number(),
    completion_tokens: z.number(),
    prompt_tokens_details: z.object({ cached_tokens: z.number().nullish() }).nullish(),
  }),
});

/** Prices in rupees per million tokens: input, cached input, output. */
const models = {
  "sarvam-105b-conversations": { path: "/v1/chat/completions", price: [10, 0.25, 25], extra: {} },
  // Hosted in Sarvam's Token Factory. Thinking is off: in our tests the lines stayed as good, ten times sooner.
  "deepseekv4.1-flash-1017-interactive": { path: "/v2/chat/completions", price: [25, 0.5, 105], extra: { reasoning_effort: "none" } },
  // The same model without the fast lane, and a newer one. They take over when the fast lane is full.
  "deepseekv4.1-flash-1017": { path: "/v2/chat/completions", price: [14, 0.25, 55], extra: { reasoning_effort: "none" } },
  "deepseekv4.1-flash-1214": { path: "/v2/chat/completions", price: [14, 0.25, 55], extra: { reasoning_effort: "none" } },
} as const;
type Model = keyof typeof models;
const next: Partial<Record<Model, Model>> = {
  "deepseekv4.1-flash-1017-interactive": "deepseekv4.1-flash-1017",
  "deepseekv4.1-flash-1017": "deepseekv4.1-flash-1214",
};
/** Models that were just overloaded, and until when they are passed over. */
const full = new Map<Model, number>();

type Ask = {
  name: string;
  model: Model;
  system: string;
  user: string;
  /** Pictures to look at, as data: addresses. */
  images?: string[];
  maxTokens: number;
  temperature?: number;
  meter: Meter;
};

/** Asks a model, and its stand-ins when it is overloaded. */
export async function chat(options: Ask, format?: object): Promise<string> {
  for (let model = options.model; ; ) {
    const backup = next[model];
    if (backup && (full.get(model) ?? 0) > Date.now()) { model = backup; continue; }
    try { return await chatWith({ ...options, model }, format, backup ? 0 : 2); }
    catch (error) {
      // Only when the service itself said so. After a timeout there is no time left for another model.
      if (!backup || !(error instanceof SarvamError) || error.kind !== "busy" || !error.status) throw error;
      full.set(model, Date.now() + 30_000);
      console.log(JSON.stringify({ event: "stand-in", from: model, to: backup, status: error.status }));
      model = backup;
    }
  }
}

async function chatWith(options: Ask, format: object | undefined, retries: number): Promise<string> {
  const { path, price, extra } = models[options.model];
  const start = Date.now();
  const result = reply.parse(await call(path, {
    model: options.model,
    messages: [
      { role: "system", content: options.system },
      {
        role: "user",
        content: options.images ? [{ type: "text", text: options.user }, ...options.images.map((url) => ({ type: "image_url", image_url: { url } }))] : options.user,
      },
    ],
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens,
    ...extra,
    ...(format ? { response_format: format } : {}),
  }, 40_000, retries));
  const { prompt_tokens, completion_tokens, prompt_tokens_details } = result.usage;
  const cached = prompt_tokens_details?.cached_tokens ?? 0;
  options.meter.add(options.name, Date.now() - start,
    ((prompt_tokens - cached) * price[0] + cached * price[1] + completion_tokens * price[2]) / 1e6);
  return result.choices[0].message.content ?? "";
}

/** Asks for a reply that must match `shape`. Tries once more if it does not. */
export async function ask<T extends z.ZodType>(options: Ask & { shape: T }): Promise<z.infer<T>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await chat(options, {
      type: "json_schema",
      json_schema: { name: options.name, strict: true, schema: z.toJSONSchema(options.shape) },
    });
    try {
      return options.shape.parse(JSON.parse(text));
    } catch {
      // Cut off or malformed. One more try, then give up.
    }
  }
  throw new SarvamError("unreadable");
}

const scores = z.object({
  answers: z.record(z.string(), z.object({ score: z.number() })),
  usage: z.object({ input_tokens: z.number() }),
});

/** Scores many things in one request with Sarvam Prism. */
export async function score(
  state: unknown,
  questions: Record<string, { instructions: string; criteria: string[] }>,
  meter: Meter,
) {
  const start = Date.now();
  const result = scores.parse(await call("/v2/systemone", {
    model: "sarvam-prism",
    state,
    questions: Object.fromEntries(
      Object.entries(questions).map(([id, q]) => [id, { type: "score", ...q }]),
    ),
  }, 20_000));
  meter.add("rank", Date.now() - start, (result.usage.input_tokens * 4) / 1e6);
  return Object.fromEntries(Object.entries(result.answers).map(([id, a]) => [id, a.score]));
}
