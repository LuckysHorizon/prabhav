// Hands the microphone's sound to Saathi in small pieces. It stays in the page: nothing is sent from here.
registerProcessor("saathi-ears", class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.at = 0; }
  process(inputs) {
    const sound = inputs[0]?.[0];
    if (sound) {
      for (let i = 0; i < sound.length; i++) {
        this.block[this.at++] = sound[i];
        if (this.at === this.block.length) { this.port.postMessage(this.block); this.at = 0; }
      }
    }
    return true;
  }
});
