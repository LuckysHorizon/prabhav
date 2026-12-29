/** How loud each part of a recording is, from 0 to 1, for drawing it. */
export async function shapeOf(recording: Blob, parts: number): Promise<number[]> {
  const samples = new Int16Array(await recording.slice(44, 44 + 2 * Math.floor((recording.size - 44) / 2)).arrayBuffer()), size = Math.max(1, Math.floor(samples.length / parts));
  const loud = Array.from({ length: parts }, (_, i) => { let sum = 0; const from = i * size, to = Math.min(samples.length, from + size); for (let k = from; k < to; k++) sum += samples[k] ** 2; return Math.sqrt(sum / Math.max(1, to - from)); });
  const most = Math.max(1, ...loud);
  return loud.map((v) => v / most);
}

/** Turns our recording into a file that chat apps take: M4A where the browser can make it, else Ogg, else the plain recording. */
export async function pack(recording: Blob, name: string): Promise<File> {
  try {
    const m = await import("mediabunny"), context = new AudioContext();
    let sound: AudioBuffer;
    try { sound = await context.decodeAudioData(await recording.arrayBuffer()); } finally { context.close().catch(() => {}); }
    // Phones expect 48,000 samples a second, and some encoders refuse less.
    const offline = new OfflineAudioContext(1, Math.ceil(sound.duration * 48000), 48000), source = offline.createBufferSource();
    source.buffer = sound; source.connect(offline.destination); source.start();
    const clear = await offline.startRendering(), codec = await m.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 1, sampleRate: 48000 });
    if (codec) {
      const target = new m.BufferTarget(), output = new m.Output({ format: codec === "aac" ? new m.Mp4OutputFormat({ fastStart: "in-memory" }) : new m.OggOutputFormat(), target });
      const track = new m.AudioBufferSource({ codec, quality: new m.Quality({ bitrate: codec === "aac" ? 96e3 : 48e3 }) });
      output.addAudioTrack(track);
      // Whoever opens the file's details can see what it is.
      output.setMetadataTags({ title: name, comment: "AI voice, made with Prabhav" });
      await output.start();
      await track.add(clear);
      track.close();
      await output.finalize();
      if (target.buffer) return codec === "aac" ? new File([target.buffer], `${name}.m4a`, { type: "audio/mp4" }) : new File([target.buffer], `${name}.ogg`, { type: "audio/ogg" });
    }
  } catch (error) { console.warn("The smaller file couldn't be made", error); }
  return new File([recording], `${name}.wav`, { type: "audio/wav" });
}
