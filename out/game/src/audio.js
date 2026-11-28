// A handful of original sounds, synthesized with oscillators so the game needs no audio files: a chime
// for shards, a knock for blocks, a rising sweep for the flip, and a low fall for the void.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (context === null) {
      try {
        context = new AudioContext();
      } catch {
        muted = true;
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(frequency, duration, type, volume, glideTo) {
    const audio = ensure();
    if (audio === null) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(glideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  return {
    unlock: () => ensure(),
    mined: () => tone(190, 0.09, 'square', 0.05, 120),
    placed: () => tone(320, 0.1, 'triangle', 0.06, 210),
    flip: () => tone(120, 0.42, 'sawtooth', 0.045, 460),
    shard: () => {
      tone(660, 0.22, 'sine', 0.08, 990);
      setTimeout(() => tone(990, 0.3, 'sine', 0.05), 90);
    },
    win: () => {
      [523, 659, 784, 1046].forEach((frequency, index) =>
        setTimeout(() => tone(frequency, 0.4, 'triangle', 0.06), index * 130),
      );
    },
    lost: () => tone(180, 0.8, 'sine', 0.07, 55),
  };
}
