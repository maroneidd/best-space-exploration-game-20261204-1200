// Tiny synthesised sound effects (WebAudio, no files): a blip for a scan, a
// chime for a discovery, a clink for cargo, a thud for a hit. Everything is
// guarded — a browser without audio just plays silent.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      amp.gain.setValueAtTime(gain, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    scan() { tone(880, 0.18, 'sine', 0.12, 1320); },
    discover() { tone(523, 0.12, 'triangle', 0.14); setTimeout(() => tone(784, 0.2, 'triangle', 0.14), 90); },
    collect() { tone(660, 0.08, 'square', 0.06, 990); },
    sell() { tone(392, 0.1, 'triangle', 0.12); setTimeout(() => tone(587, 0.16, 'triangle', 0.12), 80); },
    hit() { tone(140, 0.22, 'sawtooth', 0.16, 70); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.13), i * 110)); },
  };
}
