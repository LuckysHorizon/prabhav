import { lendMic } from "../voice/mic.ts";
import type { Said } from "./script.ts";

/** One live call between the actor's microphone and the scene partner, over Sarvam's Voice Agents. */
export type Turn = "partner" | "you";
/** `quiet`: the partner hung up, which it does when it hears nothing for a while. */
type Why = "over" | "quiet" | "lost";
type Events = { onReady: () => void; onSaid: (said: Said) => void; onTurn: (turn: Turn) => void; onLoud: (level: number) => void; onEnd: (why: Why) => void };
export type Start = { url: string; opening: string; speaks: string };

const hz = 22050;
const toText = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); };
const toSound = (text: string) => { const raw = atob(text), bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0)); return new Int16Array(bytes.buffer, 0, bytes.length >> 1); };

/** Asks for the microphone first, so nothing is paid for when it's blocked. */
export async function openMic() {
  lendMic(true);
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((error) => { lendMic(false); throw error; });
  const context = new AudioContext();
  try {
    await context.resume();
    await context.audioWorklet.addModule("/rehearse/mic.js");
  } catch (error) {
    mic.getTracks().forEach((t) => t.stop());
    lendMic(false);
    context.close();
    throw error;
  }
  return { context, close: () => { mic.getTracks().forEach((t) => t.stop()); lendMic(false); if (context.state !== "closed") context.close(); }, mic };
}
export type Mic = Awaited<ReturnType<typeof openMic>>;

export function startCall(room: Mic, start: Start, on: Events) {
  const { context } = room, socket = new WebSocket(start.url), playing = new Set<AudioBufferSourceNode>();
  let next = 0, over = false, turn: Turn | "" = "", loudAt = 0, ready = false;
  const send = (message: object) => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ origin: "client", timestamp: Date.now() / 1000, ...message })); };
  const setTurn = (to: Turn) => { if (turn !== to) { turn = to; on.onTurn(to); } };
  const hush = () => { playing.forEach((s) => { try { s.stop(); } catch { /* Already finished. */ } }); playing.clear(); next = 0; };

  const source = context.createMediaStreamSource(room.mic), worklet = new AudioWorkletNode(context, "mic", { numberOfOutputs: 1 });
  worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
    if (over) return;
    if (turn === "you") on.onLoud(level(new Int16Array(data)));
    send({ type: "client.media.audio_chunk", audio_base64: toText(new Uint8Array(data)), format: "audio/wav", sample_rate: 16000 });
  };
  source.connect(worklet).connect(context.destination); // It makes no sound of its own. Being connected keeps it running.

  /** The partner's sound never stops: between lines it is a quiet room. So a turn is decided by how loud it is. */
  function hear(sound: Int16Array<ArrayBuffer>) {
    if (!sound.length) return;
    const buffer = context.createBuffer(1, sound.length, hz), data = buffer.getChannelData(0);
    for (let i = 0; i < sound.length; i++) data[i] = sound[i] / 32768;
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    const at = Math.max(next, context.currentTime + 0.06);
    node.start(at);
    next = at + buffer.duration;
    playing.add(node);
    node.onended = () => playing.delete(node);
    const loud = level(sound);
    setTimeout(() => {
      if (over || !playing.has(node)) return;
      if (loud > 0.1) { loudAt = performance.now(); setTurn("partner"); }
      else if (turn === "partner" && performance.now() - loudAt > 700) setTurn("you");
      if (turn === "partner") on.onLoud(loud);
    }, Math.max(0, (at - context.currentTime) * 1000));
  }

  function end(why: Why) {
    if (over) return;
    send({ type: "client.action.interaction_end" });
    over = true;
    hush();
    worklet.port.onmessage = null;
    source.disconnect();
    worklet.disconnect();
    room.close();
    clearTimeout(slow);
    // A moment for the goodbye to leave, so the call isn't kept open.
    setTimeout(() => socket.close(), 400);
    on.onEnd(why);
  }
  const slow = setTimeout(() => { if (!ready) end("lost"); }, 12_000);

  socket.onopen = () => send({ type: "client.action.interaction_start", agent_variables: { user_name: "Actor", call_summary: "None" }, initial_language_name: start.speaks, initial_bot_message: start.opening });
  socket.onmessage = ({ data }) => {
    if (over) return;
    let m: { type?: string; event_id?: string; audio_base64?: string; role?: string; content?: string };
    try { m = JSON.parse(data); } catch { return; }
    if (m.type === "server.system.ping") send({ type: "client.system.pong", event_id: m.event_id });
    else if (m.type === "server.media.audio_chunk" && m.audio_base64) hear(toSound(m.audio_base64));
    else if (m.type === "server.action.interaction_connected") { if (!ready) { ready = true; clearTimeout(slow); on.onReady(); } }
    else if (m.type === "server.event.user_interrupt") { hush(); setTurn("you"); }
    else if (m.type === "server.event.transcription" && m.content?.trim()) on.onSaid({ who: m.role === "user" ? "you" : "partner", text: m.content.trim() });
    else if (m.type === "server.action.interaction_end") end("quiet");
  };
  socket.onclose = () => end(ready ? "over" : "lost");
  return { end: () => end("over") };
}

function level(sound: Int16Array) {
  let most = 0;
  for (let i = 0; i < sound.length; i += 4) most = Math.max(most, Math.abs(sound[i]));
  return most / 32768;
}
