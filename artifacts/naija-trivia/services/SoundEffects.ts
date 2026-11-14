import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

type AudioListener = () => void;

class SoundEffectsService {
  private ctx: any = null;
  private isSfxMuted: boolean = false;
  private isMusicMuted: boolean = false;
  private isMusicPlaying: boolean = false;
  private musicInterval: any = null;
  private currentStep: number = 0;
  private masterMusicGain: any = null;
  private listeners: Set<AudioListener> = new Set();
  private isUnlocked: boolean = false;

  constructor() {
    this.initAudioContext();
  }

  private initAudioContext() {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.setupUnlockListeners();
        }
      } catch (e) {
        console.warn("AudioContext initialization warning:", e);
      }
    }
  }

  /**
   * Browser Autoplay Policy: Modern browsers require a user gesture to start AudioContext.
   * We attach non-intrusive one-time listeners to unlock immediately upon the first click/touch.
   */
  private setupUnlockListeners() {
    if (typeof window === "undefined" || !window.document) return;

    const unlock = () => {
      this.resumeContext();
      this.isUnlocked = true;
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", unlock);
    };

    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  public resumeContext() {
    if (!this.ctx && Platform.OS === "web" && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // ─────────────────────────────────────────────────────────────
  // Sound Effects Controls
  // ─────────────────────────────────────────────────────────────

  public setSfxMuted(muted: boolean) {
    this.isSfxMuted = muted;
    this.notify();
  }

  public getSfxMuted(): boolean {
    return this.isSfxMuted;
  }

  public toggleSfx(): boolean {
    this.setSfxMuted(!this.isSfxMuted);
    return this.isSfxMuted;
  }

  // ─────────────────────────────────────────────────────────────
  // Background Music Controls (Afrobeat Highlife Synth Loop)
  // ─────────────────────────────────────────────────────────────

  public getMusicPlaying(): boolean {
    return this.isMusicPlaying && !this.isMusicMuted;
  }

  public startBackgroundMusic() {
    this.resumeContext();
    this.isMusicMuted = false;
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;
    this.notify();

    if (!this.ctx) return;

    // Create a master gain for background music with gentle ambient volume
    try {
      if (!this.masterMusicGain) {
        this.masterMusicGain = this.ctx.createGain();
        this.masterMusicGain.gain.setValueAtTime(0.14, this.ctx.currentTime);
        this.masterMusicGain.connect(this.ctx.destination);
      }
    } catch (e) {}

    const stepDurationMs = 145; // ~104 BPM 16th note steps

    if (this.musicInterval) clearInterval(this.musicInterval);
    this.currentStep = 0;

    this.musicInterval = setInterval(() => {
      if (!this.isMusicPlaying || this.isMusicMuted || !this.ctx) return;
      this.playAfrobeatStep(this.currentStep);
      this.currentStep = (this.currentStep + 1) % 16;
    }, stepDurationMs);
  }

  public stopBackgroundMusic() {
    this.isMusicPlaying = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    this.notify();
  }

  public toggleMusic(): boolean {
    if (this.isMusicPlaying && !this.isMusicMuted) {
      this.stopBackgroundMusic();
      return false;
    } else {
      this.startBackgroundMusic();
      return true;
    }
  }

  /**
   * Procedural Afrobeat Groove Generator:
   * Combines African talking drum rhythm, Kalimba melody, shaker percussion, and warm bass.
   */
  private playAfrobeatStep(step: number) {
    if (!this.ctx || this.ctx.state !== "running" || !this.masterMusicGain) return;
    const now = this.ctx.currentTime;

    // 1. Shaker / Shekere groove on even 16ths
    if (step % 2 === 0) {
      this.triggerShaker(now, step % 4 === 0 ? 0.04 : 0.02);
    }

    // 2. African Talking Drum / Log Drum beat (accented syncopation)
    if (step === 0 || step === 6 || step === 10) {
      this.triggerDrum(now, step === 0 ? 160 : 210, 0.22);
    }
    if (step === 4 || step === 12) {
      this.triggerDrum(now, 260, 0.16); // High pitch talking drum snap
    }

    // 3. Warm Bassline (A minor / Pentatonic groove: A -> C -> D -> E)
    const bassMap: Record<number, number> = {
      0: 110.0, // A2
      4: 110.0,
      6: 130.81, // C3
      10: 146.83, // D3
      14: 164.81, // E3
    };
    if (bassMap[step]) {
      this.triggerBass(now, bassMap[step]);
    }

    // 4. Melodic Kalimba / African Thumb Piano (Pentatonic: A4, C5, D5, E5, G5)
    const kalimbaMap: Record<number, number> = {
      0: 440.0, // A4
      2: 523.25, // C5
      6: 659.25, // E5
      8: 783.99, // G5
      11: 659.25, // E5
      14: 587.33, // D5
    };
    if (kalimbaMap[step]) {
      this.triggerKalimba(now, kalimbaMap[step]);
    }
  }

  private triggerDrum(time: number, startFreq: number, vol: number) {
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(startFreq, time);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.5, time + 0.12);

      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

      osc.connect(gain);
      gain.connect(this.masterMusicGain);

      osc.start(time);
      osc.stop(time + 0.16);
    } catch (e) {}
  }

  private triggerShaker(time: number, vol: number) {
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(2400 + Math.random() * 800, time);

      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

      osc.connect(gain);
      gain.connect(this.masterMusicGain);

      osc.start(time);
      osc.stop(time + 0.05);
    } catch (e) {}
  }

  private triggerBass(time: number, freq: number) {
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);

      gain.gain.setValueAtTime(0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

      osc.connect(gain);
      gain.connect(this.masterMusicGain);

      osc.start(time);
      osc.stop(time + 0.25);
    } catch (e) {}
  }

  private triggerKalimba(time: number, freq: number) {
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);

      // Add metallic harmonic overtone
      const overtone = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2.76, time);

      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

      overtoneGain.gain.setValueAtTime(0.04, time);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      gain.connect(this.masterMusicGain);
      overtoneGain.connect(this.masterMusicGain);

      osc.start(time);
      overtone.start(time);
      osc.stop(time + 0.38);
      overtone.stop(time + 0.15);
    } catch (e) {}
  }

  // ─────────────────────────────────────────────────────────────
  // In-Game Sound Effects (Fail / Correct / Ticks / Streaks)
  // ─────────────────────────────────────────────────────────────

  /**
   * CORRECT ANSWER SOUND:
   * Bright, delightful double-tone triumph with sparkling harmonics (C5 -> E5 -> G5 -> C6 ding!)
   */
  public playCorrect() {
    if (this.isSfxMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      // Arpeggiated C Major 7th chord with high chime
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]; // C5, E5, G5, C6, E6

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0, now + idx * 0.05);
        gain.gain.linearRampToValueAtTime(0.35, now + idx * 0.05 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.45);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.5);
      });
    } catch (e) {}
  }

  /**
   * FAIL / WRONG ANSWER SOUND:
   * Classic unmistakable low game buzzer ("wah-wah-wah" slide down with saw wave grit)
   */
  public playWrong() {
    if (this.isSfxMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;

      // Two rapid dissonant buzzes (Low Eb -> Low C)
      const buzzFrequencies = [
        { freq1: 174.61, freq2: 123.47, start: 0, dur: 0.16 }, // F3 + B2 (Tritone dissonance)
        { freq1: 146.83, freq2: 103.83, start: 0.18, dur: 0.35 }, // D3 + Ab2 (Downward slide)
      ];

      buzzFrequencies.forEach(({ freq1, freq2, start, dur }) => {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = "sawtooth";
        osc2.type = "triangle";

        osc1.frequency.setValueAtTime(freq1, now + start);
        osc1.frequency.linearRampToValueAtTime(freq1 * 0.8, now + start + dur);

        osc2.frequency.setValueAtTime(freq2, now + start);
        osc2.frequency.linearRampToValueAtTime(freq2 * 0.75, now + start + dur);

        gain.gain.setValueAtTime(0.3, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now + start);
        osc2.start(now + start);
        osc1.stop(now + start + dur + 0.05);
        osc2.stop(now + start + dur + 0.05);
      });
    } catch (e) {}
  }

  /**
   * Timer Tick: Crisp wooden percussion
   */
  public playTick(isUrgent = false) {
    if (this.isSfxMuted) return;
    Haptics.impactAsync(
      isUrgent ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
    ).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(isUrgent ? 950 : 540, now);

      gain.gain.setValueAtTime(isUrgent ? 0.22 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isUrgent ? 0.08 : 0.04));

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) {}
  }

  /**
   * African Talking Drum Tap (Dun-dun resonant bend for UI buttons)
   */
  public playTalkingDrum(pitchMod = 1) {
    if (this.isSfxMuted) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(200 * pitchMod, now);
      osc.frequency.exponentialRampToValueAtTime(320 * pitchMod, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(170 * pitchMod, now + 0.28);

      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.35);
    } catch (e) {}
  }

  /**
   * Power-up / Lifeline Activation
   */
  public playPowerup() {
    if (this.isSfxMuted) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(1300, now + 0.3);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.4);
    } catch (e) {}
  }

  /**
   * Multi-chord hot streak celebration fanfare
   */
  public playStreakFanfare() {
    if (this.isSfxMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    this.resumeContext();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const chords = [
        [523.25, 659.25], // C5, E5
        [587.33, 739.99], // D5, F#5
        [659.25, 830.61], // E5, G#5
        [783.99, 1046.5], // G5, C6
      ];

      chords.forEach((chord, idx) => {
        chord.forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();

          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now + idx * 0.1);

          gain.gain.setValueAtTime(0, now + idx * 0.1);
          gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.1 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.32);

          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.start(now + idx * 0.1);
          osc.stop(now + idx * 0.1 + 0.36);
        });
      });
    } catch (e) {}
  }
}

export const soundEffects = new SoundEffectsService();
export default soundEffects;
