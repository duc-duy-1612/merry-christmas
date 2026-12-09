/**
 * Zero-dependency Web Audio API Christmas Celesta & Music-Box Synthesizer.
 * Plays a recognizable, dreamy music-box medley (Silent Night + We Wish You a Merry Christmas)
 * plus crystalline interaction cues without bundling any external audio files.
 */

interface MelodyEvent {
  freq: number;
  bass?: number;
  beats: number;
}

// Note frequencies (Hz)
const G4 = 392.0;
const A4 = 440.0;
const B4 = 493.88;
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const F5 = 698.46;
const Fs5 = 739.99;
const G5 = 783.99;
const A5 = 880.0;
const B5 = 987.77;
const C6 = 1046.5;

const G3 = 196.0;
const A3 = 220.0;
const B3 = 246.94;
const C4 = 261.63;
const D4 = 293.66;
const E4 = 329.63;

// Recognizable, gentle holiday music-box medley (Silent Night -> We Wish You a Merry Christmas)
const CHRISTMAS_MEDLEY: readonly MelodyEvent[] = [
  // --- Silent Night (G major, gentle waltz lilt) ---
  { freq: G5, bass: G3, beats: 1.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, beats: 1.0 },
  { freq: E5, bass: B3, beats: 3.0 },

  { freq: G5, bass: G3, beats: 1.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, beats: 1.0 },
  { freq: E5, bass: B3, beats: 3.0 },

  { freq: D5 * 2, bass: D4, beats: 2.0 }, // D6
  { freq: D5 * 2, beats: 1.0 },
  { freq: B5, bass: G3, beats: 3.0 },

  { freq: C6, bass: C4, beats: 2.0 },
  { freq: C6, beats: 1.0 },
  { freq: G5, bass: G3, beats: 3.0 },

  { freq: A5, bass: C4, beats: 2.0 },
  { freq: A5, beats: 1.0 },
  { freq: C6, bass: C4, beats: 1.5 },
  { freq: B5, beats: 0.5 },
  { freq: A5, beats: 1.0 },
  { freq: G5, bass: G3, beats: 1.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, beats: 1.0 },
  { freq: E5, bass: B3, beats: 3.0 },

  { freq: D5 * 2, bass: D4, beats: 2.0 },
  { freq: D5 * 2, beats: 1.0 },
  { freq: F5 * 2, bass: D4, beats: 1.5 }, // F6 -> soft sparkle
  { freq: D5 * 2, beats: 0.5 },
  { freq: B5, beats: 1.0 },
  { freq: C6, bass: C4, beats: 3.0 },
  { freq: E5 * 2, bass: E4, beats: 3.0 },

  { freq: C6, bass: G3, beats: 1.0 },
  { freq: G5, beats: 1.0 },
  { freq: E5, beats: 1.0 },
  { freq: G5, bass: D4, beats: 1.5 },
  { freq: Fs5, beats: 0.5 },
  { freq: D5, beats: 1.0 },
  { freq: C5, bass: G3, beats: 3.5 },

  // --- We Wish You a Merry Christmas (soft music-box reprise) ---
  { freq: D5, bass: G3, beats: 1.0 },
  { freq: G5, bass: G3, beats: 1.0 },
  { freq: G5, beats: 0.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, beats: 0.5 },
  { freq: Fs5, beats: 0.5 },
  { freq: E5, bass: C4, beats: 1.0 },
  { freq: E5, beats: 1.0 },
  { freq: E5, beats: 1.0 },

  { freq: A5, bass: A3, beats: 1.0 },
  { freq: A5, beats: 0.5 },
  { freq: B5, beats: 0.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, beats: 0.5 },
  { freq: Fs5, bass: D4, beats: 1.0 },
  { freq: D5, beats: 1.0 },
  { freq: D5, beats: 1.0 },

  { freq: B5, bass: B3, beats: 1.0 },
  { freq: B5, beats: 0.5 },
  { freq: C6, beats: 0.5 },
  { freq: B5, beats: 0.5 },
  { freq: A5, beats: 0.5 },
  { freq: G5, bass: E4, beats: 1.0 },
  { freq: E5, beats: 1.0 },
  { freq: D5, beats: 0.5 },
  { freq: D5, beats: 0.5 },
  { freq: E5, bass: C4, beats: 1.0 },
  { freq: A5, bass: D4, beats: 1.0 },
  { freq: Fs5, beats: 1.0 },
  { freq: G5, bass: G3, beats: 3.0 },

  // Gentle breathing rest before loop
  { freq: B4, bass: G3, beats: 1.0 },
  { freq: A4, beats: 1.0 },
  { freq: G4, bass: G3, beats: 2.5 },
];

class HolidaySoundEngine {
  private ctx: AudioContext | null = null;
  private muted = true;
  private melodyTimeout: number | null = null;
  private melodyStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Unlocks audio automatically when crush taps "CHẠM ĐỂ MỞ QUÀ" on the Intro Gate */
  startWithIntroUnlock(): boolean {
    this.muted = false;
    this.ensureContext();
    // Magical crystalline opening sweep
    const sweep = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    sweep.forEach((f, i) => {
      this.playChime(f, 0.068, 1.35, i * 0.075);
    });
    this.melodyStep = 0;
    this.stopMusicBox();
    this.melodyTimeout = window.setTimeout(() => {
      this.scheduleNextMelodyNote();
    }, 950);
    return true;
  }

  toggle(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.ensureContext();
      this.playChime(880, 0.1, 0.55);
      this.playChime(1318.5, 0.08, 0.7, 0.08);
      this.startMusicBox();
    } else {
      this.stopMusicBox();
    }
    return !this.muted;
  }

  enableIfFirstGesture(): void {
    if (!this.muted) {
      this.ensureContext();
    }
  }

  playChime(freq: number, volume = 0.08, duration = 0.9, delay = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Celesta music-box bell shimmer
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(volume * 0.22, now + 0.012);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.46);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    gain.connect(ctx.destination);
    overtoneGain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration * 0.55);
  }

  playStarDing(): void {
    this.playChime(1046.5, 0.085, 1.1, 0);
    this.playChime(1567.98, 0.065, 1.2, 0.07);
    this.playChime(2093.0, 0.048, 1.3, 0.14);
  }

  playGiftHover(): void {
    this.playChime(1174.66, 0.042, 0.45, 0);
  }

  playGiftOpen(): void {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      this.playChime(f, 0.075, 0.85, i * 0.065);
    });
  }

  playSnowShake(): void {
    const shimmer = [1318.5, 1567.98, 1760, 2093, 2349.3, 1975.5];
    shimmer.forEach((f, i) => {
      this.playChime(f, 0.03, 0.4, i * 0.045);
    });
  }

  playLetterOpen(): void {
    this.playChime(523.25, 0.065, 1.1, 0);
    this.playChime(659.25, 0.065, 1.1, 0.1);
    this.playChime(783.99, 0.075, 1.25, 0.2);
    this.playChime(1046.5, 0.075, 1.5, 0.32);
  }

  /** Warm celebratory chord when all 4/4 gifts are discovered */
  playSecretUnlock(): void {
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];
    chord.forEach((f, i) => {
      this.playChime(f, 0.062, 1.9, i * 0.08);
    });
  }

  playFireworkSpark(): void {
    this.playChime(1396.91 + Math.random() * 600, 0.024, 0.32, 0);
  }

  private startMusicBox(): void {
    this.stopMusicBox();
    this.scheduleNextMelodyNote();
  }

  private scheduleNextMelodyNote(): void {
    if (this.muted) return;
    const ev = CHRISTMAS_MEDLEY[this.melodyStep % CHRISTMAS_MEDLEY.length]!;
    if (!document.hidden) {
      const noteDur = Math.min(2.2, Math.max(0.85, ev.beats * 0.65));
      this.playChime(ev.freq, 0.032, noteDur, 0);
      if (ev.bass) {
        this.playChime(ev.bass, 0.022, Math.min(2.6, noteDur * 1.35), 0);
      }
    }
    this.melodyStep++;
    const stepMs = Math.round(ev.beats * 460);
    this.melodyTimeout = window.setTimeout(() => {
      this.scheduleNextMelodyNote();
    }, stepMs);
  }

  private stopMusicBox(): void {
    if (this.melodyTimeout !== null) {
      window.clearTimeout(this.melodyTimeout);
      this.melodyTimeout = null;
    }
  }

  dispose(): void {
    this.stopMusicBox();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundEngine = new HolidaySoundEngine();
