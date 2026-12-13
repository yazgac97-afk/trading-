// Tiny WebAudio cues (no audio files). Muted when the setting is off.
let ctx: AudioContext | null = null;
let enabled = true;
export const setSound = (on: boolean) => { enabled = on; };

function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.06, delay = 0) {
  if (!enabled) return;
  try {
    ctx ||= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t0 = ctx.currentTime + delay / 1000;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
  } catch { /* audio unavailable */ }
}
export const sfx = {
  good: () => { tone(880, 90, 'sine'); tone(1320, 120, 'sine', 0.05, 80); },
  bad: () => tone(196, 220, 'triangle', 0.08),
  fill: () => tone(660, 70, 'square', 0.03),
  tick: () => tone(1000, 30, 'square', 0.02),
  news: () => { tone(523, 80, 'sine'); tone(659, 80, 'sine', 0.05, 90); tone(784, 120, 'sine', 0.05, 180); },
  end: () => { tone(523, 120); tone(392, 160, 'sine', 0.06, 130); tone(262, 260, 'sine', 0.06, 290); },
};
