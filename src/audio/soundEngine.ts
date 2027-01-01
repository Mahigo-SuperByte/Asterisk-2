import type { MusicTrackId } from '../types/os';
import { MidiTrackPlayer } from './midiPlayer';

export interface MusicTrackInfo {
  id: MusicTrackId;
  title: string;
  mood: string;
  bpm: number;
  chords: number[][];
  midiUrl?: string;
}

export const MUSIC_TRACKS: MusicTrackInfo[] = [
  {
    id: 'citrus-wii',
    title: 'Citrus Menu Waltz',
    mood: 'Airy Wii-inspired electric piano',
    bpm: 92,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ],
  },
  {
    id: 'mosambi-breeze',
    title: 'Mosambi Breeze',
    mood: 'Sunlit sweet-lime marimba',
    bpm: 104,
    chords: [
      [293.66, 369.99, 440.0, 523.25], // D7sus
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 392.0], // A7
    ],
  },
  {
    id: 'lemon-lounge',
    title: 'Lemon Zest Lounge',
    mood: 'Warm relaxed studio Rhodes',
    bpm: 80,
    chords: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [155.56, 196.0, 233.08, 293.66], // Ebmaj7
    ],
  },
  {
    id: 'carbon-drift',
    title: 'Midnight Carbon',
    mood: 'Switch OLED nocturnal pads',
    bpm: 74,
    chords: [
      [196.0, 233.08, 293.66, 369.99],
      [174.61, 207.65, 261.63, 311.13],
      [155.56, 196.0, 233.08, 293.66],
      [146.83, 174.61, 220.0, 261.63],
    ],
  },
  {
    id: 'artisan-chic',
    title: 'Artisan Chic',
    mood: 'Mahigo MyLife · Artisan Runway (MIDI)',
    bpm: 122,
    chords: [],
    midiUrl: '/assets/aistudio/mahigo-artisan_runway_3af7b61f.mid',
  },
  {
    id: 'market',
    title: 'Market',
    mood: 'Mahigo MyLife · Market (MIDI)',
    bpm: 106,
    chords: [],
    midiUrl: '/assets/aistudio/mahigo-market_64e56d42.mid',
  },
  {
    id: 'community-bakery',
    title: 'Inside of Community Bakery',
    mood: 'Mahigo MyLife · Bakery Waltz (MIDI)',
    bpm: 108,
    chords: [],
    midiUrl: '/assets/aistudio/mahigo-bakery_waltz_f8fcb016.mid',
  },
  {
    id: 'mahigo-plaza',
    title: 'Mahigo MyLife Plaza',
    mood: 'Mahigo MyLife · Plaza (MIDI)',
    bpm: 112,
    chords: [],
    midiUrl: '/assets/aistudio/mahigo-plaza_3a37f9b0.mid',
  },
];

class CitrusSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private step = 0;
  private isPlayingBgm = false;
  private currentTrack: MusicTrackId = 'citrus-wii';
  private sfxEnabled = true;
  private musicVolume = 0.35;
  private sfxVolume = 0.55;
  private visualizerLevels = [0.2, 0.35, 0.25, 0.4, 0.3, 0.22, 0.38, 0.28];
  private midiPlayer = new MidiTrackPlayer();
  private visualizerDecayTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.musicVolume * 0.3;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.45;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setPreferences(opts: {
    musicEnabled: boolean;
    musicVolume: number;
    sfxEnabled: boolean;
    sfxVolume: number;
    musicTrack: MusicTrackId;
  }): void {
    this.sfxEnabled = opts.sfxEnabled;
    this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));

    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.musicVolume * 0.3, this.ctx.currentTime, 0.08);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.45, this.ctx.currentTime, 0.05);
    }

    const trackChanged = this.currentTrack !== opts.musicTrack;
    this.currentTrack = opts.musicTrack;

    if (!opts.musicEnabled) {
      this.stopBgm();
    } else if (this.isPlayingBgm && trackChanged) {
      this.stopBgm();
      this.startBgm();
    }
  }

  public startBgm(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isPlayingBgm) return;
    this.isPlayingBgm = true;
    const track = MUSIC_TRACKS.find((t) => t.id === this.currentTrack) ?? MUSIC_TRACKS[0];

    if (track.midiUrl && this.bgmGain) {
      this.visualizerDecayTimer = window.setInterval(() => {
        this.visualizerLevels = this.visualizerLevels.map((lv) => Math.max(0.12, lv * 0.82));
      }, 90);
      void this.midiPlayer
        .start(track.midiUrl, ctx, this.bgmGain, (band, intensity) => {
          const idx = Math.max(0, Math.min(7, band));
          const level = Math.min(1, intensity * (0.45 + this.musicVolume * 0.55));
          this.visualizerLevels[idx] = Math.max(this.visualizerLevels[idx], level);
          if (idx > 0) this.visualizerLevels[idx - 1] = Math.max(this.visualizerLevels[idx - 1], level * 0.6);
          if (idx < 7) this.visualizerLevels[idx + 1] = Math.max(this.visualizerLevels[idx + 1], level * 0.6);
        })
        .catch(() => {
          this.stopBgm();
        });
      return;
    }

    const beatMs = Math.round((60 / track.bpm) * 500);

    const scheduleStep = () => {
      if (!this.isPlayingBgm || !this.ctx || !this.bgmGain) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.step / 4) % track.chords.length;
      const chord = track.chords[chordIdx];
      const subStep = this.step % 4;

      if (subStep === 0) {
        // Warm pad chord
        chord.forEach((freq, i) => {
          if (!this.ctx || !this.bgmGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.03);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.11, now + 0.14);
          g.gain.exponentialRampToValueAtTime(0.0001, now + beatMs / 260);
          osc.connect(g);
          g.connect(this.bgmGain);
          osc.start(now + i * 0.03);
          osc.stop(now + beatMs / 240 + 0.1);
        });
      }

      // Gentle plucked marimba/chime arpeggio
      const noteFreq = chord[subStep % chord.length] * (subStep === 3 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(noteFreq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.45);

      this.visualizerLevels = this.visualizerLevels.map((_, idx) => {
        const energy = idx === (this.step + idx) % 8 ? 0.92 : 0.25 + ((idx * 17 + this.step * 29) % 55) / 100;
        return Math.min(1, energy * (0.4 + this.musicVolume * 0.6));
      });

      this.step += 1;
    };

    scheduleStep();
    this.bgmTimer = window.setInterval(scheduleStep, beatMs);
  }

  public stopBgm(): void {
    this.isPlayingBgm = false;
    this.midiPlayer.stop();
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.visualizerDecayTimer !== null) {
      window.clearInterval(this.visualizerDecayTimer);
      this.visualizerDecayTimer = null;
    }
    this.visualizerLevels = this.visualizerLevels.map(() => 0.1);
  }

  public getVisualizerLevels(): number[] {
    return this.visualizerLevels;
  }

  public isBgmRunning(): boolean {
    return this.isPlayingBgm;
  }

  private playTone(opts: {
    freq: number;
    endFreq?: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    delay?: number;
  }): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, start);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + opts.duration);
    }
    const peak = opts.gain ?? 0.22;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + opts.duration + 0.02);
  }

  public playHover(): void {
    this.playTone({ freq: 620, endFreq: 740, duration: 0.055, type: 'sine', gain: 0.08 });
  }

  public playSelect(): void {
    this.playTone({ freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.18 });
    this.playTone({ freq: 783.99, duration: 0.14, type: 'sine', gain: 0.16, delay: 0.045 });
  }

  public playLaunch(): void {
    this.playTone({ freq: 392, endFreq: 784, duration: 0.16, type: 'sine', gain: 0.16 });
    this.playTone({ freq: 523.25, duration: 0.22, type: 'triangle', gain: 0.18, delay: 0.07 });
    this.playTone({ freq: 659.25, duration: 0.28, type: 'sine', gain: 0.16, delay: 0.14 });
  }

  public playBack(): void {
    this.playTone({ freq: 520, endFreq: 350, duration: 0.11, type: 'sine', gain: 0.12 });
  }

  public playPurchase(): void {
    this.playTone({ freq: 587.33, duration: 0.1, type: 'triangle', gain: 0.2 });
    this.playTone({ freq: 880, duration: 0.14, type: 'triangle', gain: 0.2, delay: 0.07 });
    this.playTone({ freq: 1174.66, duration: 0.28, type: 'sine', gain: 0.22, delay: 0.14 });
  }

  public playInstall(): void {
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      this.playTone({ freq: f, duration: 0.18, type: 'triangle', gain: 0.16, delay: idx * 0.06 });
    });
  }

  public playPop(): void {
    this.playTone({ freq: 440, endFreq: 680, duration: 0.08, type: 'triangle', gain: 0.14 });
  }

  public playJump(): void {
    this.playTone({ freq: 290, endFreq: 610, duration: 0.14, type: 'sine', gain: 0.18 });
  }

  public playCoin(): void {
    this.playTone({ freq: 880, duration: 0.07, type: 'triangle', gain: 0.16 });
    this.playTone({ freq: 1318.5, duration: 0.12, type: 'sine', gain: 0.16, delay: 0.045 });
  }

  public playHit(): void {
    this.playTone({ freq: 180, endFreq: 65, duration: 0.22, type: 'sawtooth', gain: 0.18 });
  }

  public playError(): void {
    this.playTone({ freq: 240, endFreq: 190, duration: 0.15, type: 'triangle', gain: 0.16 });
  }
}

export const soundEngine = new CitrusSoundEngine();
