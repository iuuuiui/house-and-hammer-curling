// Synthesised rink sounds: sliding rumble, stone clack, brush swish, chime.
// No audio files, so the game stays a handful of offline text files.
let ctx = null, master = null, rumble = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
export function setRumble(level) {
  if (!ctx) return;
  if (level <= 0.01) {
    if (rumble) { try { rumble.src.stop(); } catch { /* already stopped */ } rumble = null; }
    return;
  }
  if (!rumble) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2); src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master); src.start();
    rumble = { src, gain, filter };
  }
  rumble.gain.gain.setTargetAtTime(Math.min(0.22, level * 0.22), ctx.currentTime, 0.08);
  rumble.filter.frequency.setTargetAtTime(300 + level * 700, ctx.currentTime, 0.1);
}
export function clack(power) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.5, 0.12 + power * 0.3), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.18);
}
export function swish() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.18);
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.linearRampToValueAtTime(2200, t + 0.14);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  src.connect(filter).connect(gain).connect(master); src.start(t);
}
export function chime(good) {
  if (!ctx) return;
  const notes = good ? [659, 880, 1318] : [392, 330, 262];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.55);
  });
}
