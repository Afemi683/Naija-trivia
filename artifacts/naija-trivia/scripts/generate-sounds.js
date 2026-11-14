const fs = require("fs");
const path = require("path");

const sampleRate = 22050;

function createWavBuffer(samples, sRate = sampleRate) {
  const numChannels = 1;
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sRate * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);

  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);

  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const intSample = s < 0 ? s * 32768 : s * 32767;
    buffer.writeInt16LE(Math.floor(intSample), 44 + i * 2);
  }

  return buffer;
}

// 1. Correct Answer Sound (Joyful 2-tone chime: D5 -> A5 with bell harmonics)
function generateCorrectSound() {
  const dur = 0.6;
  const totalSamples = Math.floor(sampleRate * dur);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let s = 0;
    // Note 1: 587.33 Hz (first 0.12s)
    if (t < 0.12) {
      const env = Math.sin((t / 0.12) * Math.PI);
      s = 0.4 * Math.sin(2 * Math.PI * 587.33 * t) * env;
    }
    // Note 2: 880 Hz + 1760 Hz bell chime (0.12s to end with exponential decay)
    if (t >= 0.1) {
      const dt = t - 0.1;
      const decay = Math.exp(-dt * 6);
      const fundamental = Math.sin(2 * Math.PI * 880 * dt);
      const harmonic = 0.35 * Math.sin(2 * Math.PI * 1760 * dt);
      const shimmer = 0.15 * Math.sin(2 * Math.PI * 2640 * dt);
      s += 0.55 * (fundamental + harmonic + shimmer) * decay;
    }
    samples[i] = s;
  }
  return samples;
}

// 2. Wrong / Fail Answer Sound (Dissonant double game buzzer)
function generateWrongSound() {
  const dur = 0.55;
  const totalSamples = Math.floor(sampleRate * dur);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let s = 0;

    // Buzz 1: 0s to 0.16s (Low F3 174Hz + B2 123Hz tritone)
    if (t < 0.16) {
      const decay = Math.exp(-t * 8);
      const saw1 = (2 * ((174.61 * t) % 1) - 1);
      const saw2 = (2 * ((123.47 * t) % 1) - 1);
      s = 0.45 * (saw1 + saw2) * decay;
    }
    // Brief gap between 0.16s and 0.2s
    // Buzz 2: 0.2s to 0.55s (Low D3 146Hz sliding down to 110Hz)
    if (t >= 0.2) {
      const dt = t - 0.2;
      const decay = Math.exp(-dt * 5);
      const freq = 146.83 * Math.exp(-dt * 1.5);
      const saw = (2 * ((freq * dt) % 1) - 1);
      const sub = Math.sin(2 * Math.PI * (freq * 0.5) * dt);
      s = 0.5 * (saw * 0.7 + sub * 0.3) * decay;
    }
    samples[i] = s;
  }
  return samples;
}

// 3. Tick Sound (Woodblock tap)
function generateTickSound() {
  const dur = 0.06;
  const totalSamples = Math.floor(sampleRate * dur);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-t * 70);
    const s = 0.5 * Math.sin(2 * Math.PI * 920 * t) * decay;
    samples[i] = s;
  }
  return samples;
}

// 4. Talking Drum Tap (Dun-dun bend)
function generateDrumSound() {
  const dur = 0.35;
  const totalSamples = Math.floor(sampleRate * dur);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-t * 9);
    // Pitch curve: 200Hz -> 320Hz -> 170Hz
    const pitch = 200 + 120 * Math.sin((t / 0.35) * Math.PI);
    const s = 0.65 * Math.sin(2 * Math.PI * pitch * t) * decay;
    samples[i] = s;
  }
  return samples;
}

// 5. Streak Hot Fanfare (4-note victory arpeggio: C5 -> E5 -> G5 -> C6)
function generateStreakSound() {
  const dur = 0.8;
  const totalSamples = Math.floor(sampleRate * dur);
  const samples = new Float32Array(totalSamples);
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const stepDur = 0.12;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let s = 0;
    for (let n = 0; n < notes.length; n++) {
      const noteStart = n * stepDur;
      if (t >= noteStart) {
        const dt = t - noteStart;
        const decay = Math.exp(-dt * (n === notes.length - 1 ? 4 : 8));
        const fundamental = Math.sin(2 * Math.PI * notes[n] * dt);
        const overtone = 0.3 * Math.sin(2 * Math.PI * notes[n] * 2 * dt);
        s += 0.3 * (fundamental + overtone) * decay;
      }
    }
    samples[i] = s;
  }
  return samples;
}

// 6. Afrobeat Background Music Loop (4 bars of African rhythm ~4.8 seconds)
function generateAfrobeatLoop() {
  const bpm = 105;
  const beatDur = 60 / bpm; // ~0.571s per beat
  const totalDur = beatDur * 8; // 8 beats ~4.57s
  const totalSamples = Math.floor(sampleRate * totalDur);
  const samples = new Float32Array(totalSamples);

  // Bass notes for 8 beats: A2 (beat 0), C3 (beat 2), D3 (beat 4), E3 (beat 6)
  const bassNotes = [110, 110, 130.81, 130.81, 146.83, 146.83, 164.81, 164.81];

  // Kalimba melody notes
  const kalimbaNotes = [440, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatDur) % 8;
    const beatPhase = (t % beatDur) / beatDur;
    let s = 0;

    // Talking Drum kick on beat start and syncopated upbeat (0.625)
    if (beatPhase < 0.25) {
      const dt = beatPhase * beatDur;
      const pitch = (beatIndex % 2 === 0 ? 180 : 240) * Math.exp(-dt * 8);
      const drum = 0.35 * Math.sin(2 * Math.PI * pitch * dt) * Math.exp(-dt * 12);
      s += drum;
    }

    // Shekere / Shaker on 8th notes (beatPhase near 0 and 0.5)
    const shakerPhase = (beatPhase * 2) % 1;
    if (shakerPhase < 0.15) {
      const dt = shakerPhase * (beatDur / 2);
      const whiteNoise = (Math.random() * 2 - 1);
      const shaker = 0.08 * whiteNoise * Math.exp(-dt * 30);
      s += shaker;
    }

    // Warm Bass
    const dtBass = beatPhase * beatDur;
    const bassFreq = bassNotes[beatIndex];
    const bass = 0.22 * Math.sin(2 * Math.PI * bassFreq * dtBass) * Math.exp(-dtBass * 2.5);
    s += bass;

    // Melodic Kalimba bell tone
    const dtKal = beatPhase * beatDur;
    const kalFreq = kalimbaNotes[beatIndex];
    const kalimba = 0.15 * Math.sin(2 * Math.PI * kalFreq * dtKal) * Math.exp(-dtKal * 4);
    const kalOvertone = 0.06 * Math.sin(2 * Math.PI * kalFreq * 2.76 * dtKal) * Math.exp(-dtKal * 8);
    s += (kalimba + kalOvertone);

    samples[i] = s;
  }
  return samples;
}

// Execute Generation
const audioDir = path.resolve(__dirname, "../assets/audio");
if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

const sounds = {
  correct: generateCorrectSound(),
  wrong: generateWrongSound(),
  tick: generateTickSound(),
  drum: generateDrumSound(),
  streak: generateStreakSound(),
  bg_music: generateAfrobeatLoop(),
};

const base64Map = {};

for (const [name, samples] of Object.entries(sounds)) {
  const buf = createWavBuffer(samples);
  const filePath = path.join(audioDir, `${name}.wav`);
  fs.writeFileSync(filePath, buf);
  const b64 = buf.toString("base64");
  base64Map[name] = `data:audio/wav;base64,${b64}`;
  console.log(`Generated: ${filePath} (${(buf.length / 1024).toFixed(1)} KB)`);
}

// Generate SoundAssets.ts
const tsContent = `// Auto-generated self-contained Base64 WAV sound assets
// Compatible with HTML5 Audio, Web Audio, and native platforms

export const SOUND_DATA_URIS = {
  correct: "${base64Map.correct}",
  wrong: "${base64Map.wrong}",
  tick: "${base64Map.tick}",
  drum: "${base64Map.drum}",
  streak: "${base64Map.streak}",
  bg_music: "${base64Map.bg_music}",
} as const;

export type SoundKey = keyof typeof SOUND_DATA_URIS;
`;

const tsPath = path.resolve(__dirname, "../services/SoundAssets.ts");
fs.writeFileSync(tsPath, tsContent);
console.log(`Generated SoundAssets.ts successfully at ${tsPath}`);
