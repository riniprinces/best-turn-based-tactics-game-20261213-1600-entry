// Thornbanner — WebAudio synthesis: UI, combat and a gentle ambient pad. No audio files.
'use strict';

const Snd = { ctx: null, master: null, padOn: false };

function sndInit() {
  if (Snd.ctx) { if (Snd.ctx.state === 'suspended') Snd.ctx.resume(); return; }
  try {
    Snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
    Snd.master = Snd.ctx.createGain();
    Snd.master.gain.value = TB.muted ? 0 : 0.5;
    Snd.master.connect(Snd.ctx.destination);
    sndPad();
  } catch (e) { /* audio is optional */ }
}
function sndPad() {
  if (!Snd.ctx || Snd.padOn) return;
  Snd.padOn = true;
  const g = Snd.ctx.createGain(); g.gain.value = 0.035; g.connect(Snd.master);
  [110, 164.8, 220, 261.6].forEach((f, i) => {
    const o = Snd.ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle';
    o.frequency.value = f; o.detune.value = i * 3 - 4;
    const og = Snd.ctx.createGain(); og.gain.value = i < 2 ? 0.6 : 0.22;
    const lfo = Snd.ctx.createOscillator(); lfo.frequency.value = 0.05 + i * 0.017;
    const lg = Snd.ctx.createGain(); lg.gain.value = 0.12;
    lfo.connect(lg); lg.connect(og.gain);
    o.connect(og); og.connect(g); o.start(); lfo.start();
  });
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!Snd.ctx || TB.muted) return;
  const t0 = Snd.ctx.currentTime + (delay || 0);
  const o = Snd.ctx.createOscillator(), g = Snd.ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(Snd.master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseBurst(dur, vol, freq) {
  if (!Snd.ctx || TB.muted) return;
  const n = Math.floor(Snd.ctx.sampleRate * dur);
  const buf = Snd.ctx.createBuffer(1, n, Snd.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = Snd.ctx.createBufferSource(); src.buffer = buf;
  const f = Snd.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
  const g = Snd.ctx.createGain(); g.gain.value = vol || 0.2;
  src.connect(f); f.connect(g); g.connect(Snd.master); src.start();
}
const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08, 880); },
  move() { noiseBurst(0.12, 0.05, 500); tone(220, 0.1, 'sine', 0.04, 180); },
  swing() { noiseBurst(0.14, 0.12, 1600); },
  bow() { tone(900, 0.16, 'sawtooth', 0.05, 300); noiseBurst(0.1, 0.06, 2400); },
  hit() { noiseBurst(0.16, 0.22, 700); tone(140, 0.18, 'square', 0.1, 70); },
  crit() { noiseBurst(0.25, 0.3, 1100); tone(880, 0.3, 'square', 0.1, 220); tone(1320, 0.22, 'triangle', 0.1, 440, 0.03); },
  miss() { noiseBurst(0.18, 0.08, 2600); },
  fire() { noiseBurst(0.45, 0.22, 420); tone(90, 0.45, 'sawtooth', 0.08, 45); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, null, i * 0.09)); },
  buff() { tone(392, 0.2, 'triangle', 0.09, 587); tone(587, 0.25, 'triangle', 0.07, 784, 0.08); },
  death() { tone(330, 0.5, 'sawtooth', 0.08, 55); noiseBurst(0.4, 0.1, 300); },
  level() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.1)); },
  turn() { tone(494, 0.12, 'triangle', 0.06, 659); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.1, null, i * 0.22)); },
  error() { tone(160, 0.15, 'square', 0.06, 120); },
};
function sndToggleMute() {
  TB.muted = !TB.muted;
  if (Snd.master) Snd.master.gain.value = TB.muted ? 0 : 0.5;
}
