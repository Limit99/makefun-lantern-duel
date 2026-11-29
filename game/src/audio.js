// Synthesised sound effects only: no audio files, no network. Every sound
// is a short WebAudio burst built when it is needed, so the game stays a set
// of static files. The context is created on the first user gesture; until
// then the game is silent rather than blocked.

export function createAudio() {
  let context = null;
  let muted = false;

  // The context is created only by unlock(), on a user gesture: creating
  // one earlier makes the browser warn on every sound and stays suspended.
  // Until then every sound is a silent no-op rather than a blocked attempt.
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      if (context.state === 'suspended') void context.resume();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = context;
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: a failed blip never stops the fight.
    }
  }

  function noise(dur, gain, lowpass) {
    if (muted) return;
    const ctx = context;
    if (!ctx) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      src.connect(filter).connect(amp).connect(ctx.destination);
      src.start();
    } catch {
      // See tone(): garnish only.
    }
  }

  return {
    /** Call on any user gesture so later sounds are allowed to play. */
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    jab() { noise(0.07, 0.25, 1800); tone(220, 0.07, 'square', 0.10, 110); },
    heavy() { noise(0.14, 0.4, 900); tone(140, 0.16, 'sawtooth', 0.16, 55); },
    block() { tone(520, 0.06, 'triangle', 0.14, 380); noise(0.05, 0.12, 3200); },
    jump() { noise(0.12, 0.10, 2400); },
    bolt() { tone(880, 0.18, 'sawtooth', 0.10, 220); noise(0.16, 0.14, 2600); },
    ko() { tone(98, 0.7, 'sine', 0.30, 48); tone(196, 0.5, 'triangle', 0.12, 90); noise(0.4, 0.25, 500); },
    bell() { tone(1240, 0.5, 'sine', 0.18, 1180); tone(1860, 0.4, 'sine', 0.08, 1800); },
  };
}
