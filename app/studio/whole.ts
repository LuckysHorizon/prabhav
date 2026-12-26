import type { InputAudioTrack } from "mediabunny";

/**
 * A stretch of a file's sound as one piece. A file holds its sound in tiny parts, about 47 a second.
 * Playing each part into a mix took seconds for a short clip, so they are copied side by side here and played once.
 */
export async function whole(sound: InputAudioTrack, from: number, seconds: number): Promise<AudioBuffer | null> {
  const { AudioBufferSink } = await import("mediabunny");
  let all: AudioBuffer | null = null;
  for await (const { buffer, timestamp } of new AudioBufferSink(sound).buffers(from, from + seconds)) {
    all ??= new AudioBuffer({ length: Math.max(1, Math.ceil(seconds * buffer.sampleRate)), numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
    // The first part often begins a little before the stretch does.
    const at = Math.round((timestamp - from) * all.sampleRate), skip = Math.max(0, -at), start = Math.max(0, at);
    if (skip >= buffer.length || start >= all.length) continue;
    for (let c = 0; c < all.numberOfChannels; c++) all.copyToChannel(buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)).subarray(skip), c, start);
  }
  return all;
}
