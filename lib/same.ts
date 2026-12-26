import { z } from "zod";
import { call, type Meter, SarvamError } from "./sarvam.ts";
import { rate, wav } from "./voice.ts";

/**
 * Checks that the voice in a video belongs to the person giving permission. Sarvam's speaker separation listens to both
 * recordings joined into one. If it hears two people, or can't be sure, the voice isn't copied.
 */
const pause = 0.5;
const files = z.object({ job_id: z.string() });
const links = z.object({ upload_urls: z.record(z.string(), z.object({ file_url: z.url({ protocol: /^https$/ }) })) });
const states = z.object({ job_state: z.string(), job_details: z.array(z.object({ outputs: z.array(z.object({ file_name: z.string() })).nullish() })).nullish() });
const results = z.object({ download_urls: z.record(z.string(), z.object({ file_url: z.url({ protocol: /^https$/ }) })) });
const entry = z.object({ speaker_id: z.string(), start_time_seconds: z.number(), end_time_seconds: z.number() });
const separated = z.object({ diarized_transcript: z.object({ entries: z.array(entry) }).nullish() });

export type Turn = z.infer<typeof entry>;

/** `cut` is where the permission ends and the video begins. Both sides have to be heard, by one speaker only. */
export function verdict(turns: Turn[], cut: number, end: number): "same" | "other" | "unsure" {
  if (new Set(turns.map((t) => t.speaker_id)).size > 1) return "other";
  const heard = (from: number, to: number) => turns.reduce((sum, t) => sum + Math.max(0, Math.min(t.end_time_seconds, to) - Math.max(t.start_time_seconds, from)), 0);
  return heard(0, cut) >= 2 && heard(cut, end) >= 2 ? "same" : "unsure";
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function sameVoice(permission: Buffer, clip: Buffer, meter: Meter, patience = 90_000) {
  const joined = Buffer.concat([permission, Buffer.alloc(rate * pause * 2), clip]), cut = permission.length / 2 / rate + pause / 2, end = joined.length / 2 / rate;
  const turns = await separate(joined, rate, meter, patience);
  return turns ? verdict(turns, cut, end) : "unsure" as const;
}

/** Who speaks when, as Sarvam's speaker separation hears it. Null when it couldn't tell. */
export async function separate(sound: Buffer, hz: number, meter: Meter, patience = 90_000): Promise<Turn[] | null> {
  const start = Date.now(), name = "check.wav", jobs = "/speech-to-text/job/v1", end = sound.length / 2 / hz;
  const { job_id } = files.parse(await call(jobs, { job_parameters: { model: "saaras:v4", mode: "codemix", language_code: "unknown", with_diarization: true } }, 20_000));
  const { upload_urls } = links.parse(await call(`${jobs}/upload-files`, { job_id, files: [name] }, 20_000));
  const sent = await fetch(upload_urls[name].file_url, { method: "PUT", headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "audio/wav" }, body: new Uint8Array(wav(sound, hz)), signal: AbortSignal.timeout(20_000) });
  if (!sent.ok) throw new SarvamError("busy", sent.status);
  await call(`${jobs}/${job_id}/start`, {}, 20_000);
  meter.add("same", 0, (end / 60) * 0.59);
  for (;;) {
    await wait(1500);
    const now = states.parse(await call(`${jobs}/${job_id}/status`, undefined, 20_000));
    const output = now.job_details?.[0]?.outputs?.[0]?.file_name;
    if (now.job_state === "Completed" && output) {
      const { download_urls } = results.parse(await call(`${jobs}/download-files`, { job_id, files: [output] }, 20_000));
      const reply = await fetch(download_urls[output].file_url, { signal: AbortSignal.timeout(20_000) });
      if (!reply.ok) throw new SarvamError("busy", reply.status);
      return separated.parse(await reply.json()).diarized_transcript?.entries ?? [];
    }
    if (["Completed", "Failed"].includes(now.job_state)) return null;
    if (Date.now() - start > patience) throw new SarvamError("busy");
  }
}
