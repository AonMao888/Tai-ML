/**
 * Regenerates the default Shan Arena sound files in public/assets/sound.
 * These are intentionally simple synthesized WAVs: replace them with your own
 * recordings at any time, or edit the manifest to point at different files.
 *
 * Usage: node scripts/generate-sfx.js
 */

const fs = require('fs');
const path = require('path');

const SR = 22050;
const OUT = path.join(__dirname, '..', 'public', 'assets', 'sound');

function make(duration, render) {
  const data = new Float32Array(Math.floor(duration * SR));
  render(data);
  let peak = 0;
  for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]));
  const gain = peak > 0 ? 0.86 / peak : 1;
  for (let i = 0; i < data.length; i += 1) data[i] *= gain;
  return data;
}

function tone(data, { start = 0, dur = 0.2, from = 440, to = null, type = 'sine', amp = 0.4, attack = 0.006, decay = null }) {
  const startIndex = Math.floor(start * SR);
  const count = Math.floor(dur * SR);
  const end = to === null ? from : to;
  const release = decay || dur;
  for (let i = 0; i < count && startIndex + i < data.length; i += 1) {
    const t = i / SR;
    const progress = i / Math.max(1, count - 1);
    const freq = from + (end - from) * progress;
    const phase = 2 * Math.PI * (from * t + 0.5 * (end - from) * t * t / dur);
    let wave = Math.sin(phase);
    if (type === 'triangle') wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
    if (type === 'square') wave = Math.sin(phase) >= 0 ? 1 : -1;
    if (type === 'saw') wave = 2 * ((freq * t) % 1) - 1;
    const env = Math.min(1, t / attack) * Math.exp(-t / release);
    data[startIndex + i] += wave * amp * env;
  }
}

function noise(data, { start = 0, dur = 0.12, amp = 0.2, decay = 0.05, highpass = 0 }) {
  const startIndex = Math.floor(start * SR);
  const count = Math.floor(dur * SR);
  let previous = 0;
  for (let i = 0; i < count && startIndex + i < data.length; i += 1) {
    const t = i / SR;
    const raw = Math.random() * 2 - 1;
    const filtered = highpass ? raw - previous * (highpass / (highpass + SR)) : raw;
    previous = raw;
    data[startIndex + i] += filtered * amp * Math.exp(-t / decay);
  }
}

function writeWav(name, data) {
  const buffer = Buffer.alloc(44 + data.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + data.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SR, 24);
  buffer.writeUInt32LE(SR * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i += 1) {
    buffer.writeInt16LE(Math.max(-1, Math.min(1, data[i])) * 32767, 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), buffer);
  return { name, bytes: buffer.length };
}

fs.mkdirSync(OUT, { recursive: true });

const files = [];

files.push(writeWav('click.wav', make(0.08, (d) => {
  tone(d, { dur: 0.06, from: 680, to: 470, type: 'triangle', amp: 0.45, decay: 0.035 });
})));

files.push(writeWav('hit.wav', make(0.2, (d) => {
  noise(d, { dur: 0.11, amp: 0.5, decay: 0.045, highpass: 240 });
  tone(d, { dur: 0.15, from: 170, to: 62, type: 'square', amp: 0.28, decay: 0.08 });
})));

files.push(writeWav('skill.wav', make(0.36, (d) => {
  tone(d, { dur: 0.28, from: 390, to: 710, type: 'triangle', amp: 0.35, decay: 0.2 });
  tone(d, { start: 0.04, dur: 0.3, from: 580, to: 950, type: 'sine', amp: 0.25, decay: 0.18 });
  noise(d, { dur: 0.1, amp: 0.12, decay: 0.04, highpass: 1000 });
})));

files.push(writeWav('ultimate.wav', make(1.45, (d) => {
  tone(d, { dur: 1.4, from: 196, to: 190, type: 'sine', amp: 0.35, decay: 0.7 });
  tone(d, { start: 0.02, dur: 1.23, from: 294, to: 288, type: 'triangle', amp: 0.22, decay: 0.65 });
  tone(d, { start: 0.08, dur: 1.1, from: 392, to: 384, type: 'sine', amp: 0.15, decay: 0.55 });
  noise(d, { dur: 0.35, amp: 0.07, decay: 0.15, highpass: 500 });
})));

files.push(writeWav('shrine-alert.wav', make(1.05, (d) => {
  tone(d, { dur: 1, from: 130, to: 108, type: 'sine', amp: 0.55, decay: 0.55 });
  tone(d, { start: 0.06, dur: 0.85, from: 196, to: 188, type: 'triangle', amp: 0.18, decay: 0.45 });
})));

files.push(writeWav('shrine-break.wav', make(1.25, (d) => {
  noise(d, { dur: 0.8, amp: 0.5, decay: 0.3, highpass: 160 });
  tone(d, { dur: 1.1, from: 92, to: 38, type: 'saw', amp: 0.36, decay: 0.5 });
  tone(d, { dur: 0.8, from: 330, to: 110, type: 'triangle', amp: 0.22, decay: 0.35 });
})));

files.push(writeWav('victory.wav', make(1.55, (d) => {
  [523, 659, 784, 1046].forEach((freq, index) => {
    tone(d, { start: index * 0.12, dur: 0.7, from: freq, to: freq * 1.01, type: 'triangle', amp: 0.27, decay: 0.45 });
  });
  tone(d, { start: 0.2, dur: 1.2, from: 262, to: 258, type: 'sine', amp: 0.13, decay: 0.6 });
})));

files.push(writeWav('defeat.wav', make(1.7, (d) => {
  [392, 330, 262, 196].forEach((freq, index) => {
    tone(d, { start: index * 0.16, dur: 0.75, from: freq, to: freq * 0.88, type: 'triangle', amp: 0.3, decay: 0.42 });
  });
})));

files.push(writeWav('level-up.wav', make(0.8, (d) => {
  [392, 523, 659, 784].forEach((freq, index) => {
    tone(d, { start: index * 0.075, dur: 0.38, from: freq, to: freq * 1.02, type: 'sine', amp: 0.27, decay: 0.2 });
  });
})));

files.push(writeWav('wave-horn.wav', make(0.85, (d) => {
  tone(d, { dur: 0.42, from: 174, to: 220, type: 'saw', amp: 0.18, decay: 0.25 });
  tone(d, { start: 0.12, dur: 0.55, from: 220, to: 218, type: 'sine', amp: 0.16, decay: 0.3 });
})));

console.log(`Generated ${files.length} sound files in ${OUT}`);
files.forEach((file) => console.log(`  ${file.name} (${file.bytes} bytes)`));
