const quietest = -48;

/** Measures what is being heard, for the bars beside the timeline. Sound goes in at `input` and on to the speakers. */
export function meter(context: AudioContext) {
  const input = context.createGain(), sides = context.createChannelSplitter(2);
  input.channelCount = 2; input.channelCountMode = "explicit";
  input.connect(context.destination); input.connect(sides);
  const ears = [0, 1].map((side) => { const ear = context.createAnalyser(); ear.fftSize = 1024; sides.connect(ear, side); return ear; });
  const data = new Float32Array(1024), levels = [0, 0];
  /** From 0 to 1 for each side. It rises at once and falls slowly, so it can be read. */
  const read = () => ears.map((ear, i) => {
    ear.getFloatTimeDomainData(data);
    let most = 0;
    for (const v of data) most = Math.max(most, Math.abs(v));
    const now = Math.min(1, Math.max(0, 1 - (20 * Math.log10(Math.max(most, 1e-6))) / quietest));
    return levels[i] = Math.max(now, levels[i] - 0.03);
  });
  return { input, read };
}
