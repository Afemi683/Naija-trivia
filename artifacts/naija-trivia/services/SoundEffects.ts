import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { SOUND_DATA_URIS, SoundKey } from "./SoundAssets";

type AudioListener = () => void;

class SoundEffectsService {
  private isSfxMuted: boolean = false;
  private isMusicMuted: boolean = false;
  private isMusicPlaying: boolean = false;
  private bgAudioElement: any = null;
  private audioCache: Partial<Record<SoundKey, any>> = {};
  private listeners: Set<AudioListener> = new Set();
  private isUnlocked: boolean = false;

  constructor() {
    this.initAudio();
  }

  private initAudio() {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        // Pre-instantiate audio objects
        Object.keys(SOUND_DATA_URIS).forEach((key) => {
          const k = key as SoundKey;
          const a = new window.Audio(SOUND_DATA_URIS[k]);
          a.preload = "auto";
          this.audioCache[k] = a;
        });

        // Setup background music audio element
        if (this.audioCache.bg_music) {
          this.bgAudioElement = this.audioCache.bg_music;
          this.bgAudioElement.loop = true;
          this.bgAudioElement.volume = 0.22;
        }

        this.setupUserGestureUnlock();
      } catch (e) {
        console.warn("Audio initialization warning:", e);
      }
    }
  }

  /**
   * Browser Autoplay Requirement:
   * Browsers allow sound immediately once the user touches or clicks anywhere on the page.
   */
  private setupUserGestureUnlock() {
    if (typeof window === "undefined" || !window.document) return;

    const unlock = () => {
      this.isUnlocked = true;
      // If user had toggled background music, start it upon first touch
      if (this.isMusicPlaying && !this.isMusicMuted && this.bgAudioElement) {
        this.bgAudioElement.play().catch(() => {});
      }
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", unlock);
    };

    window.addEventListener("click", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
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

  private playSound(key: SoundKey, volume = 0.8) {
    if (this.isSfxMuted) return;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        let audio = this.audioCache[key];
        if (!audio) {
          audio = new window.Audio(SOUND_DATA_URIS[key]);
          this.audioCache[key] = audio;
        }
        audio.currentTime = 0;
        audio.volume = Math.max(0, Math.min(1, volume));
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // If play was rejected by autoplay before first interaction, clone and retry
            try {
              const clone = audio.cloneNode();
              clone.volume = volume;
              clone.play().catch(() => {});
            } catch (err) {}
          });
        }
      } catch (e) {}
    }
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
  // Background Music Controls
  // ─────────────────────────────────────────────────────────────

  public getMusicPlaying(): boolean {
    return this.isMusicPlaying && !this.isMusicMuted;
  }

  public startBackgroundMusic() {
    this.isMusicMuted = false;
    this.isMusicPlaying = true;
    this.notify();

    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        if (!this.bgAudioElement) {
          this.bgAudioElement = new window.Audio(SOUND_DATA_URIS.bg_music);
          this.bgAudioElement.loop = true;
          this.bgAudioElement.volume = 0.22;
        }
        this.bgAudioElement.currentTime = 0;
        this.bgAudioElement.play().catch((err: any) => {
          console.log("Music play deferred until user gesture:", err?.name);
        });
      } catch (e) {}
    }
  }

  public stopBackgroundMusic() {
    this.isMusicPlaying = false;
    this.notify();

    if (this.bgAudioElement) {
      try {
        this.bgAudioElement.pause();
      } catch (e) {}
    }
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

  // ─────────────────────────────────────────────────────────────
  // In-Game Events: Correct, Fail, Ticks, Drum, Streaks
  // ─────────────────────────────────────────────────────────────

  /**
   * CORRECT ANSWER SOUND:
   * Double chime bell (D5 -> A5) with joyful sparkling resonance!
   */
  public playCorrect() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    this.playSound("correct", 0.95);
  }

  /**
   * FAIL / WRONG ANSWER SOUND:
   * Heavy unmistakable arcade buzzer (dissonant downward slide)!
   */
  public playWrong() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    this.playSound("wrong", 0.95);
  }

  /**
   * Timer Tick:
   * Woodblock click
   */
  public playTick(isUrgent = false) {
    Haptics.impactAsync(
      isUrgent ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
    ).catch(() => {});
    this.playSound("tick", isUrgent ? 0.7 : 0.4);
  }

  /**
   * Talking Drum Tap:
   * Resonant pitch-bend percussion
   */
  public playTalkingDrum(pitchMod = 1) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    this.playSound("drum", 0.85);
  }

  /**
   * Power-up / Lifeline Activation
   */
  public playPowerup() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    this.playSound("correct", 0.7);
  }

  /**
   * Hot Streak Celebratory Fanfare (4-note victory arpeggio)
   */
  public playStreakFanfare() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    this.playSound("streak", 1.0);
  }
}

export const soundEffects = new SoundEffectsService();
export default soundEffects;
