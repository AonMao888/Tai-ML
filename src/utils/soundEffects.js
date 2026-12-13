/**
 * Zero-asset Web Audio sound design for Shan Arena.
 *
 * Every effect is synthesized from oscillators and a tiny noise buffer, so the
 * game never waits on a network sound file. The AudioContext is only created
 * after a user gesture (init), as required by browsers.
 */

const SOUND_MANIFEST_URL = '/assets/sound/manifest.json';
const SOUND_BASE = '/assets/sound/';

class ShanSoundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.customBuffers = new Map();
    this.customLoading = null;
  }

  init() {
    if (typeof window === 'undefined') return null;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.customLoading) this.loadCustomSounds();
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.02);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  createNoiseBuffer() {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * 0.4);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Loads optional user-provided audio from public/assets/sound. A missing
   * manifest or file is expected and simply leaves the synth fallback active.
   */
  loadCustomSounds() {
    if (typeof fetch !== 'function') return Promise.resolve();
    this.customLoading = fetch(SOUND_MANIFEST_URL)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then(async (manifest) => {
        if (!manifest || typeof manifest !== 'object' || !this.ctx) return;
        const entries = Object.entries(manifest).filter(
          ([key, file]) => typeof key === 'string' && typeof file === 'string' && file.trim(),
        );
        await Promise.all(
          entries.map(async ([key, file]) => {
            try {
              const url =
                file.startsWith('/') || /^https?:\/\//i.test(file) ? file : SOUND_BASE + file;
              const response = await fetch(url);
              if (!response.ok) return;
              const arrayBuffer = await response.arrayBuffer();
              const buffer = await new Promise((resolve, reject) => {
                this.ctx.decodeAudioData(arrayBuffer, resolve, reject);
              });
              this.customBuffers.set(key, buffer);
            } catch {
              // Keep the synthesized fallback for this key.
            }
          }),
        );
      })
      .catch(() => {});
    return this.customLoading;
  }

  playCustom(key, { volume = 0.7, rate = 1 } = {}) {
    if (!this.ready()) return false;
    const buffer = this.customBuffers.get(key);
    if (!buffer) return false;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(this.master);
    source.start();
    return true;
  }

  ready() {
    if (this.muted) return false;
    if (!this.ctx) this.init();
    return Boolean(this.ctx && this.master && this.ctx.state !== 'closed');
  }

  tone({
    frequency = 440,
    endFrequency = null,
    duration = 0.16,
    type = 'sine',
    volume = 0.25,
    delay = 0,
    attack = 0.008,
  }) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, frequency), t);
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  noise({ duration = 0.12, volume = 0.18, delay = 0, highpass = 400 }) {
    if (!this.ready() || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  click() {
    if (this.playCustom('click', { volume: 0.55 })) return;
    this.tone({ frequency: 620, endFrequency: 470, duration: 0.055, type: 'triangle', volume: 0.11 });
  }

  hover() {
    if (this.playCustom('hover', { volume: 0.35 })) return;
    this.tone({ frequency: 880, duration: 0.035, type: 'sine', volume: 0.045 });
  }

  hit(heavy = false) {
    if (this.playCustom('hit', { volume: heavy ? 0.9 : 0.55, rate: heavy ? 0.78 : 1 })) return;
    this.noise({ duration: heavy ? 0.18 : 0.09, volume: heavy ? 0.24 : 0.12, highpass: 220 });
    this.tone({
      frequency: heavy ? 120 : 180,
      endFrequency: heavy ? 55 : 90,
      duration: heavy ? 0.2 : 0.1,
      type: 'square',
      volume: heavy ? 0.12 : 0.06,
    });
  }

  skillCast(element = 'spirit') {
    if (this.playCustom('skill', { volume: 0.68 })) return;
    const base = element === 'fire' ? 260 : element === 'wind' ? 520 : 390;
    this.tone({ frequency: base, endFrequency: base * 1.8, duration: 0.18, type: 'triangle', volume: 0.15 });
    this.tone({
      frequency: base * 1.5,
      endFrequency: base * 2.4,
      duration: 0.24,
      type: 'sine',
      volume: 0.11,
      delay: 0.03,
    });
    this.noise({ duration: 0.1, volume: 0.06, highpass: 1100 });
  }

  ultimate() {
    if (this.playCustom('ultimate', { volume: 0.85 })) return;
    [0, 0.08, 0.17, 0.28].forEach((delay, index) => {
      this.tone({
        frequency: 196 * (index + 1),
        endFrequency: 196 * (index + 1.8),
        duration: 0.4,
        type: index % 2 ? 'triangle' : 'sine',
        volume: 0.12,
        delay,
      });
    });
    this.noise({ duration: 0.4, volume: 0.12, highpass: 300 });
  }

  levelUp() {
    if (this.playCustom('levelUp', { volume: 0.75 })) return;
    [392, 523, 659, 784].forEach((frequency, index) => {
      this.tone({ frequency, duration: 0.18, type: 'sine', volume: 0.12, delay: index * 0.07 });
    });
  }

  shrineAlert() {
    if (this.playCustom('shrineAlert', { volume: 0.8 })) return;
    this.tone({ frequency: 130, endFrequency: 110, duration: 0.7, type: 'sine', volume: 0.22 });
    this.tone({ frequency: 196, duration: 0.9, type: 'triangle', volume: 0.08, delay: 0.06 });
  }

  shrineDestroyed() {
    if (this.playCustom('shrineBreak', { volume: 0.85 })) return;
    this.noise({ duration: 0.8, volume: 0.24, highpass: 100 });
    this.tone({ frequency: 90, endFrequency: 38, duration: 1, type: 'sawtooth', volume: 0.16 });
    this.tone({ frequency: 330, endFrequency: 110, duration: 0.8, type: 'triangle', volume: 0.12 });
  }

  victory() {
    if (this.playCustom('victory', { volume: 0.85 })) return;
    [523, 659, 784, 1046].forEach((frequency, index) => {
      this.tone({
        frequency,
        duration: 0.5,
        type: 'triangle',
        volume: 0.14,
        delay: index * 0.12,
      });
    });
    this.tone({ frequency: 262, duration: 1.1, type: 'sine', volume: 0.09, delay: 0.2 });
  }

  defeat() {
    if (this.playCustom('defeat', { volume: 0.85 })) return;
    [392, 330, 262, 196].forEach((frequency, index) => {
      this.tone({
        frequency,
        endFrequency: frequency * 0.88,
        duration: 0.55,
        type: 'triangle',
        volume: 0.13,
        delay: index * 0.16,
      });
    });
  }

  waveHorn() {
    if (this.playCustom('waveHorn', { volume: 0.62 })) return;
    this.tone({ frequency: 174, endFrequency: 220, duration: 0.4, type: 'sawtooth', volume: 0.055 });
    this.tone({ frequency: 220, duration: 0.5, type: 'sine', volume: 0.045, delay: 0.12 });
  }
}

export const soundEffects = new ShanSoundscape();

export const sfx = soundEffects;
export default soundEffects;
