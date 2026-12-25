/** Turns the microphone into 16 kHz, 16-bit sound and hands it over 40 milliseconds at a time. */
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.sum = 0; this.count = 0; this.at = 0; this.out = new Int16Array(640); this.n = 0; }
  process([input]) {
    const sound = input[0];
    if (!sound) return true;
    for (let i = 0; i < sound.length; i++) {
      this.sum += sound[i]; this.count++; this.at++;
      if (this.at < this.step) continue;
      this.at -= this.step;
      this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = 0; this.count = 0;
      if (this.n === 640) { this.port.postMessage(this.out.buffer, [this.out.buffer]); this.out = new Int16Array(640); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("mic", Mic);
