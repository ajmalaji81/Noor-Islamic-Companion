// The three offline alarm tones as sound files, so Android can play them while the app is closed.
// Same notes as the Web Audio versions in js/alarm.js.
import fs from 'node:fs';
const RATE = 22050;
const TONES = {
  chime: [[293.66, 0, 1.2], [311.13, 0.45, 1.1], [369.99, 0.9, 1.4], [392, 1.45, 1.5], [440, 2.05, 1.8], [392, 2.75, 1.3], [369.99, 3.3, 1.4], [293.66, 3.9, 2.4]],
  bell: [[523.25, 0, 1.4], [659.25, 0.35, 1.5], [783.99, 0.7, 2]],
  pulse: [[440, 0, 1], [554.37, 0.45, 1.2], [440, 1, 1.4]]
};
fs.mkdirSync('audio/alarm', { recursive: true });
for (const [name, notes] of Object.entries(TONES)) {
  const length = Math.ceil((Math.max(...notes.map(([, s, d]) => s + d)) + 0.3) * RATE);
  const mix = new Float32Array(length);
  for (const [freq, start, dur] of notes) {
    for (let i = 0; i < dur * RATE; i++) {
      const t = i / RATE;
      const envelope = Math.min(1, t / 0.04) * Math.exp((-4 * t) / dur) * Math.min(1, (dur - t) / 0.08);
      mix[Math.floor(start * RATE) + i] += envelope * (Math.sin(2 * Math.PI * freq * t) + 0.16 * Math.sin(4 * Math.PI * freq * t));
    }
  }
  const peak = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const wav = Buffer.alloc(44 + length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(length * 2, 40);
  mix.forEach((v, i) => wav.writeInt16LE(Math.round((v / peak) * 29000), 44 + i * 2));
  fs.writeFileSync(`audio/alarm/${name}.wav`, wav);
  console.log(name, (wav.length / 1024).toFixed(0), 'KB');
}
