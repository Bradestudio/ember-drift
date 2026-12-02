// Synthesised sound, no audio files: a WebAudio engine hum, countdown beeps,
// a checkpoint chime and a finish fanfare. Everything is guarded so the game
// plays silently when audio is unavailable, and nothing starts before a gesture.
export function makeAudio() {
  const audio = { ctx: null, engine: null, engineGain: null, muted: false, started: false };

  function ensure() {
    if (audio.started) return audio.ctx !== null;
    audio.started = true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 55;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engine.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engine.start();
      return true;
    } catch {
      audio.ctx = null;
      return false;
    }
  }

  function beep(freq, dur, vol, when = 0) {
    if (!ensure() || audio.muted || !audio.ctx) return;
    try {
      const t = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      /* silent */
    }
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
      if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      return audio.muted;
    },
    get muted() {
      return audio.muted;
    },
    /** Engine pitch follows speed; call every frame while racing. */
    engine(speed, top, boosting) {
      if (!ensure() || audio.muted || !audio.ctx || !audio.engineGain) return;
      const target = speed < 5 ? 0 : 0.028 + (speed / top) * 0.05 + (boosting ? 0.02 : 0);
      audio.engine.frequency.setTargetAtTime(52 + (speed / top) * 165 + (boosting ? 40 : 0), audio.ctx.currentTime, 0.08);
      audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.1);
    },
    engineOff() {
      if (audio.engineGain && audio.ctx) audio.engineGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
    },
    count(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.16, 0.12);
    },
    checkpoint() {
      beep(660, 0.1, 0.08);
      beep(990, 0.14, 0.08, 0.09);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.32, 0.1, i * 0.13));
    },
    bump() {
      beep(140, 0.08, 0.07);
    },
  };
}
