// Tiny synthesized sound effects: no audio files, just a WebAudio oscillator.
// Created on the first user gesture; silent until then, and M toggles mute.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  unlock() {
    if (this.context) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name) {
    if (this.muted || !this.context) return;
    try {
      const now = this.context.currentTime;
      const notes = {
        scan: [[660, 0.09, 'sine', 0.12]],
        tick: [[440, 0.04, 'square', 0.05]],
        thud: [[90, 0.18, 'sawtooth', 0.16]],
        dock: [[330, 0.1, 'sine', 0.1], [494, 0.14, 'sine', 0.1]],
        discovery: [[523, 0.1, 'sine', 0.12], [659, 0.1, 'sine', 0.12], [784, 0.2, 'sine', 0.12]],
        warning: [[220, 0.12, 'square', 0.07], [196, 0.12, 'square', 0.07]],
      }[name];
      if (!notes) return;
      notes.forEach(([freq, dur, type, gain], i) => {
        const osc = this.context.createOscillator();
        const amp = this.context.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        amp.gain.setValueAtTime(gain, now + i * 0.09);
        amp.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + dur);
        osc.connect(amp).connect(this.context.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + dur);
      });
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }
}
