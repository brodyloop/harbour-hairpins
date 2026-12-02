// audio.js — tiny synthesised sound, no audio files: countdown beeps, a
// rising engine hum, a scrape hiss. Created on first user gesture.
export function makeAudio() {
  let ctx = null, muted = false, engine = null, engineGain = null;
  const audio = {
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    ensure() {
      if (ctx || muted) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        engine = ctx.createOscillator();
        engineGain = ctx.createGain();
        engine.type = 'sawtooth';
        engine.frequency.value = 55;
        engineGain.gain.value = 0;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 320;
        engine.connect(filter).connect(engineGain).connect(ctx.destination);
        engine.start();
      } catch { ctx = null; }
    },
    beep(final) {
      if (!ctx || muted) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = final ? 880 : 440;
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.5 : 0.18));
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.55);
    },
    engine(speed01, drifting) {
      if (!ctx || muted || !engine) return;
      engine.frequency.value = 55 + speed01 * 165 + (drifting ? 22 : 0);
      engineGain.gain.value = 0.028 + speed01 * 0.03;
    },
    scrape() {
      if (!ctx || muted) return;
      const len = 0.09, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = 0.05;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
      src.connect(f).connect(g).connect(ctx.destination); src.start();
    },
  };
  return audio;
}
