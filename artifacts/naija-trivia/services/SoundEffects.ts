import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

class SoundEffectsService {
  private ctx: any = null;
  private isMuted: boolean = false;
  private bgOscillator: any = null;
  private bgGain: any = null;
  private isBgPlaying: boolean = false;

  constructor() {
    this.initAudioContext();
  }

  private initAudioContext() {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch (e) {
        // AudioContext initialization fallback
      }
    }
  }

  private resumeContext() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted && this.isBgPlaying) {
      this.stopAmbientRhythm();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  /**
   * Correct Answer Sound: Ascending harmonious chime (C5 -> E5 -> G5 -> C6)
   */
  public playCorrect() {
    if (this.isMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0, now + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.4);
      });
    } catch (e) {}
  }

  /**
   * Wrong Answer Sound: Low dissonant buzz with decay
   */
  public playWrong() {
    if (this.isMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

    try {
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";

      osc1.frequency.setValueAtTime(160, now);
      osc1.frequency.linearRampToValueAtTime(90, now + 0.35);

      osc2.frequency.setValueAtTime(140, now);
      osc2.frequency.linearRampToValueAtTime(80, now + 0.35);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.4);
      osc2.stop(now + 0.4);
    } catch (e) {}
  }

  /**
   * Timer Tick: Crisp wooden clave / clock tick
   */
  public playTick(isUrgent = false) {
    if (this.isMuted) return;
    Haptics.impactAsync(
      isUrgent ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
    ).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(isUrgent ? 880 : 540, now);

      gain.gain.setValueAtTime(isUrgent ? 0.2 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isUrgent ? 0.08 : 0.04));

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) {}
  }

  /**
   * African Talking Drum Resonance Rhythm (Dun-dun resonant bend)
   */
  public playTalkingDrum(pitchMod = 1) {
    if (this.isMuted) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      // Mimics a talking drum pitch squeeze from 220Hz up to 340Hz and back
      osc.frequency.setValueAtTime(200 * pitchMod, now);
      osc.frequency.exponentialRampToValueAtTime(320 * pitchMod, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(180 * pitchMod, now + 0.28);

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.35);
    } catch (e) {}
  }

  /**
   * Power-up / Lifeline Activation Sound (Cosmic frequency sweep)
   */
  public playPowerup() {
    if (this.isMuted) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.3);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.4);
    } catch (e) {}
  }

  /**
   * Streak Hot Fanfare: Multi-tone celebratory triumph
   */
  public playStreakFanfare() {
    if (this.isMuted) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    if (!this.ctx) return;
    this.resumeContext();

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
          gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.1 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.3);

          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.start(now + idx * 0.1);
          osc.stop(now + idx * 0.1 + 0.35);
        });
      });
    } catch (e) {}
  }

  /**
   * Ambient Nigerian Highlife / Kalimba subtle background beat
   */
  public startAmbientRhythm() {
    if (this.isMuted || this.isBgPlaying || !this.ctx) return;
    this.resumeContext();
    this.isBgPlaying = true;
  }

  public stopAmbientRhythm() {
    this.isBgPlaying = false;
  }
}

export const soundEffects = new SoundEffectsService();
export default soundEffects;
