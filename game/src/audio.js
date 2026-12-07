// All sound is synthesised with WebAudio: no audio files, nothing to load.
// A kick is a filtered thump, a whistle is two tones, a goal is a rising
// horn over crowd noise, and the crowd itself is looped filtered noise
// whose volume follows the excitement of the match.

export function createAudio() {
  let context = null;
  let crowdGain = null;
  let muted = false;
  let crowdLevel = 0.05;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      // Crowd bed: brown-ish noise through a low-pass, always running once built.
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = context.createGain();
      crowdGain.gain.value = crowdLevel;
      source.connect(filter).connect(crowdGain).connect(context.destination);
      source.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone({ frequency, endFrequency, duration, type, gain, when = 0 }) {
    if (!context) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function thump(power) {
    if (!context) return;
    const start = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(150, start);
    oscillator.frequency.exponentialRampToValueAtTime(45, start + 0.12);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.5 * power, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.16);
  }

  return {
    /** Call on the first user gesture; browsers need one before any sound. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (context) void context.resume();
      if (crowdGain) crowdGain.gain.value = muted ? 0 : crowdLevel;
    },
    isMuted() {
      return muted;
    },
    /** The crowd bed follows the match: louder after a goal, quiet at kickoff. */
    setExcitement(level) {
      crowdLevel = 0.04 + 0.16 * Math.max(0, Math.min(1, level));
      if (crowdGain && !muted) crowdGain.gain.setTargetAtTime(crowdLevel, context.currentTime, 0.4);
    },
    kick(power = 1) {
      if (!ensure() || muted) return;
      thump(Math.max(0.3, Math.min(1, power)));
    },
    whistle(long = false) {
      if (!ensure() || muted) return;
      tone({ frequency: 2350, duration: long ? 0.7 : 0.18, type: 'square', gain: 0.07 });
      tone({ frequency: 2350, duration: long ? 0.7 : 0.18, type: 'square', gain: 0.07, when: long ? 0.85 : 0.22 });
      if (long) tone({ frequency: 2350, duration: 0.7, type: 'square', gain: 0.07, when: 1.7 });
    },
    goal() {
      if (!ensure() || muted) return;
      tone({ frequency: 392, endFrequency: 784, duration: 0.9, type: 'sawtooth', gain: 0.09 });
      tone({ frequency: 523, endFrequency: 1046, duration: 0.9, type: 'sawtooth', gain: 0.06, when: 0.08 });
      this.setExcitement(1);
    },
    save() {
      if (!ensure() || muted) return;
      tone({ frequency: 880, endFrequency: 440, duration: 0.25, type: 'triangle', gain: 0.1 });
    },
  };
}
