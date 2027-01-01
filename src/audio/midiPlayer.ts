export interface MidiNoteEvent {
  startSec: number;
  durationSec: number;
  channel: number;
  program: number;
  note: number;
  velocity: number; // 0..1
}

export interface ParsedMidi {
  format: number;
  division: number;
  bpm: number;
  loopDurationSec: number;
  notes: MidiNoteEvent[];
}

interface RawNoteEvent {
  tick: number;
  kind: 'on' | 'off';
  channel: number;
  note: number;
  velocity: number;
  program: number;
}

interface TempoChange {
  tick: number;
  usPerQuarter: number;
}

function readVarLen(bytes: Uint8Array, pos: number): { value: number; next: number } {
  let value = 0;
  let i = pos;
  while (i < bytes.length) {
    const b = bytes[i++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { value, next: i };
}

function readUint16BE(bytes: Uint8Array, pos: number): number {
  return (bytes[pos] << 8) | bytes[pos + 1];
}

function readUint32BE(bytes: Uint8Array, pos: number): number {
  return (
    ((bytes[pos] << 24) >>> 0) +
    (bytes[pos + 1] << 16) +
    (bytes[pos + 2] << 8) +
    bytes[pos + 3]
  );
}

function midiNoteToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function parseMidi(buffer: ArrayBuffer | Uint8Array): ParsedMidi {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 14) {
    throw new Error('Invalid MIDI file: too short.');
  }
  const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (header !== 'MThd') {
    throw new Error('Invalid MIDI file: missing MThd header.');
  }
  const headerLen = readUint32BE(bytes, 4);
  const format = readUint16BE(bytes, 8);
  const trackCount = readUint16BE(bytes, 10);
  const division = readUint16BE(bytes, 12);
  if (division === 0 || (division & 0x8000) !== 0) {
    throw new Error('Unsupported MIDI time division.');
  }

  const tempos: TempoChange[] = [];
  const rawEvents: RawNoteEvent[] = [];
  let offset = 8 + headerLen;

  for (let t = 0; t < trackCount && offset + 8 <= bytes.length; t++) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkLen = readUint32BE(bytes, offset + 4);
    const start = offset + 8;
    const end = Math.min(bytes.length, start + chunkLen);
    offset = end;

    if (chunkId !== 'MTrk') continue;

    let pos = start;
    let tick = 0;
    let runningStatus = 0;
    const programs = new Array<number>(16).fill(0);

    while (pos < end) {
      const dt = readVarLen(bytes, pos);
      tick += dt.value;
      pos = dt.next;
      if (pos >= end) break;

      let status = bytes[pos];
      if (status & 0x80) {
        pos += 1;
        if (status < 0xf0) runningStatus = status;
      } else {
        status = runningStatus;
      }

      if (status === 0xff) {
        const metaType = bytes[pos++];
        const lenInfo = readVarLen(bytes, pos);
        pos = lenInfo.next;
        if (metaType === 0x51 && lenInfo.value === 3 && pos + 3 <= end) {
          const usPerQuarter =
            (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          tempos.push({ tick, usPerQuarter });
        }
        pos += lenInfo.value;
      } else if (status === 0xf0 || status === 0xf7) {
        const lenInfo = readVarLen(bytes, pos);
        pos = lenInfo.next + lenInfo.value;
      } else {
        const type = status & 0xf0;
        const ch = status & 0x0f;
        if (type === 0xc0) {
          programs[ch] = bytes[pos] ?? 0;
          pos += 1;
        } else if (type === 0xd0) {
          pos += 1;
        } else {
          const d1 = bytes[pos] ?? 0;
          const d2 = bytes[pos + 1] ?? 0;
          pos += 2;
          if (type === 0x90 && d2 > 0) {
            rawEvents.push({
              tick,
              kind: 'on',
              channel: ch,
              note: d1,
              velocity: d2 / 127,
              program: programs[ch],
            });
          } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
            rawEvents.push({
              tick,
              kind: 'off',
              channel: ch,
              note: d1,
              velocity: 0,
              program: programs[ch],
            });
          }
        }
      }
    }
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const initialUsPerQuarter = tempos.length > 0 ? tempos[0].usPerQuarter : 500000;
  const bpm = Math.round(60000000 / initialUsPerQuarter);

  // Build piecewise linear tick -> seconds converter
  const tempoMap: Array<{ tick: number; sec: number; usPerQuarter: number }> = [
    { tick: 0, sec: 0, usPerQuarter: initialUsPerQuarter },
  ];
  for (const tc of tempos) {
    if (tc.tick === 0) {
      tempoMap[0].usPerQuarter = tc.usPerQuarter;
      continue;
    }
    const prev = tempoMap[tempoMap.length - 1];
    const deltaTicks = tc.tick - prev.tick;
    const sec = prev.sec + (deltaTicks * prev.usPerQuarter) / (division * 1_000_000);
    tempoMap.push({ tick: tc.tick, sec, usPerQuarter: tc.usPerQuarter });
  }

  const tickToSec = (targetTick: number): number => {
    let seg = tempoMap[0];
    for (let i = 1; i < tempoMap.length; i++) {
      if (tempoMap[i].tick <= targetTick) seg = tempoMap[i];
      else break;
    }
    return seg.sec + ((targetTick - seg.tick) * seg.usPerQuarter) / (division * 1_000_000);
  };

  // Match note-on / note-off pairs per channel + note
  rawEvents.sort((a, b) => a.tick - b.tick || (a.kind === 'off' ? -1 : 1));
  const active = new Map<string, RawNoteEvent[]>();
  const notes: MidiNoteEvent[] = [];
  let maxNoteOnTick = 0;

  for (const ev of rawEvents) {
    const key = `${ev.channel}:${ev.note}`;
    if (ev.kind === 'on') {
      maxNoteOnTick = Math.max(maxNoteOnTick, ev.tick);
      const stack = active.get(key) ?? [];
      stack.push(ev);
      active.set(key, stack);
    } else {
      const stack = active.get(key);
      const started = stack?.shift();
      if (started) {
        const startSec = tickToSec(started.tick);
        const endSec = tickToSec(ev.tick);
        notes.push({
          startSec,
          durationSec: Math.max(0.05, endSec - startSec),
          channel: started.channel,
          program: started.program,
          note: started.note,
          velocity: started.velocity,
        });
      }
    }
  }

  // Close any dangling note-ons cleanly
  for (const [, stack] of active) {
    for (const started of stack) {
      notes.push({
        startSec: tickToSec(started.tick),
        durationSec: 0.2,
        channel: started.channel,
        program: started.program,
        note: started.note,
        velocity: started.velocity,
      });
    }
  }

  notes.sort((a, b) => a.startSec - b.startSec);

  // Align loop length to the full 4/4 bar boundary for seamless looping
  const ticksPerBar = division * 4;
  const loopTicks = Math.max(
    ticksPerBar,
    Math.ceil((maxNoteOnTick + 1) / ticksPerBar) * ticksPerBar,
  );
  const loopDurationSec = tickToSec(loopTicks);

  return {
    format,
    division,
    bpm,
    loopDurationSec,
    notes,
  };
}

export class MidiTrackPlayer {
  private cache = new Map<string, ParsedMidi>();
  private noiseBuffer: AudioBuffer | null = null;
  private timer: number | null = null;
  private running = false;
  private playToken = 0;
  private loopStartCtxTime = 0;
  private nextEventIdx = 0;
  private currentMidi: ParsedMidi | null = null;

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private scheduleNote(
    ctx: AudioContext,
    dest: AudioNode,
    ev: MidiNoteEvent,
    when: number,
    onVisualPulse?: (band: number, intensity: number) => void,
  ): void {
    const vel = Math.max(0.08, Math.min(1, ev.velocity));

    // GM Percussion channel (channel 9)
    if (ev.channel === 9) {
      if (ev.note === 35 || ev.note === 36) {
        // Kick drum
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, when);
        osc.frequency.exponentialRampToValueAtTime(42, when + 0.11);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.48 * vel, when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
        osc.connect(g);
        g.connect(dest);
        osc.start(when);
        osc.stop(when + 0.24);
        onVisualPulse?.(0, vel);
      } else if (ev.note === 38 || ev.note === 40) {
        // Snare
        const noise = ctx.createBufferSource();
        noise.buffer = this.ensureNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1850, when);
        filter.Q.setValueAtTime(0.9, when);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.28 * vel, when);
        ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(dest);
        noise.start(when);
        noise.stop(when + 0.16);

        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(195, when);
        body.frequency.exponentialRampToValueAtTime(110, when + 0.07);
        bg.gain.setValueAtTime(0.18 * vel, when);
        bg.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
        body.connect(bg);
        bg.connect(dest);
        body.start(when);
        body.stop(when + 0.1);
        onVisualPulse?.(3, vel * 0.9);
      } else if (ev.note === 42 || ev.note === 44 || ev.note === 46) {
        // Closed / Open Hi-Hat
        const isOpen = ev.note === 46;
        const dur = isOpen ? 0.22 : 0.055;
        const noise = ctx.createBufferSource();
        noise.buffer = this.ensureNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(isOpen ? 6800 : 7800, when);
        const g = ctx.createGain();
        g.gain.setValueAtTime((isOpen ? 0.14 : 0.11) * vel, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        noise.connect(hp);
        hp.connect(g);
        g.connect(dest);
        noise.start(when);
        noise.stop(when + dur + 0.02);
        onVisualPulse?.(7, vel * (isOpen ? 0.85 : 0.55));
      }
      return;
    }

    const freq = midiNoteToFreq(ev.note);
    const dur = Math.min(2.4, Math.max(0.07, ev.durationSec));

    if (ev.program >= 32 && ev.program <= 39) {
      // Electric / Fingered Bass (Channel 1 in Artisan Runway)
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq, when);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, when);
      lp.frequency.exponentialRampToValueAtTime(280, when + Math.min(0.25, dur));

      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.28 * vel, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.08);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(when);
      sub.start(when);
      osc.stop(when + dur + 0.1);
      sub.stop(when + dur + 0.1);
      onVisualPulse?.(1, vel * 0.9);
      return;
    }

    if (ev.program >= 80 && ev.program <= 87) {
      // Chic Lead Synth (Program 81 — soft filtered sawtooth)
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, when);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, when);
      lp.frequency.exponentialRampToValueAtTime(980, when + Math.min(0.35, dur));
      lp.Q.setValueAtTime(1.2, when);

      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.11 * vel, when + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.1);

      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(when);
      osc.stop(when + dur + 0.12);
      const band = 2 + (ev.note % 4);
      onVisualPulse?.(band, vel * 0.8);
      return;
    }

    if (ev.program === 12) {
      // Marimba (Program 12 in Plaza) — warm woody triangle + short mallet overtone
      const body = ctx.createOscillator();
      const mallet = ctx.createOscillator();
      const malletGain = ctx.createGain();
      const g = ctx.createGain();

      body.type = 'triangle';
      body.frequency.setValueAtTime(freq, when);
      mallet.type = 'sine';
      mallet.frequency.setValueAtTime(freq * 4, when);
      malletGain.gain.setValueAtTime(0.12, when);
      malletGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);

      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.2 * vel, when + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.24, Math.min(0.6, dur + 0.1)));

      body.connect(g);
      mallet.connect(malletGain);
      malletGain.connect(g);
      g.connect(dest);
      body.start(when);
      mallet.start(when);
      const stopAt = when + Math.max(0.28, Math.min(0.65, dur + 0.14));
      body.stop(stopAt);
      mallet.stop(stopAt);
      const band = 4 + (ev.note % 4);
      onVisualPulse?.(band, vel * 0.85);
      return;
    }

    if (ev.program >= 8 && ev.program <= 15) {
      // Music Box / Glockenspiel / Celesta (Program 10 in Market & Bakery Waltz)
      const bell = ctx.createOscillator();
      const sparkle = ctx.createOscillator();
      const sparkleGain = ctx.createGain();
      const g = ctx.createGain();

      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, when);
      sparkle.type = 'sine';
      sparkle.frequency.setValueAtTime(freq * 3, when);
      sparkleGain.gain.setValueAtTime(0.14, when);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);

      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.15 * vel, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.38, dur + 0.28));

      bell.connect(g);
      sparkle.connect(sparkleGain);
      sparkleGain.connect(g);
      g.connect(dest);
      bell.start(when);
      sparkle.start(when);
      const stopAt = when + Math.max(0.42, dur + 0.32);
      bell.stop(stopAt);
      sparkle.stop(stopAt);
      const band = 5 + (ev.note % 3);
      onVisualPulse?.(band, vel * 0.85);
      return;
    }

    // Electric Piano (Program 4 — warm sine + tine overtone)
    const carrier = ctx.createOscillator();
    const tine = ctx.createOscillator();
    const tineGain = ctx.createGain();
    const g = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, when);
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq * 2, when);
    tineGain.gain.setValueAtTime(0.18, when);
    tineGain.gain.exponentialRampToValueAtTime(0.001, when + 0.12);

    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.16 * vel, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.28, dur + 0.16));

    carrier.connect(g);
    tine.connect(tineGain);
    tineGain.connect(g);
    g.connect(dest);
    carrier.start(when);
    tine.start(when);
    const stopAt = when + Math.max(0.32, dur + 0.2);
    carrier.stop(stopAt);
    tine.stop(stopAt);
    const band = 4 + (ev.note % 3);
    onVisualPulse?.(band, vel * 0.78);
  }

  public async start(
    url: string,
    ctx: AudioContext,
    dest: AudioNode,
    onVisualPulse?: (band: number, intensity: number) => void,
  ): Promise<void> {
    this.stop();
    const myToken = ++this.playToken;
    this.running = true;

    let midi = this.cache.get(url) ?? null;
    if (!midi) {
      const res = await fetch(url);
      if (!res.ok) {
        this.running = false;
        throw new Error(`Failed to load MIDI track (${res.status}).`);
      }
      const buf = await res.arrayBuffer();
      midi = parseMidi(buf);
      this.cache.set(url, midi);
    }

    if (!this.running || myToken !== this.playToken) return;

    this.currentMidi = midi;
    this.loopStartCtxTime = ctx.currentTime + 0.04;
    this.nextEventIdx = 0;

    const lookaheadSec = 0.14;
    const pump = () => {
      if (!this.running || myToken !== this.playToken || !this.currentMidi) return;
      const now = ctx.currentTime;
      const horizon = now + lookaheadSec;
      const notes = this.currentMidi.notes;
      const loopDur = this.currentMidi.loopDurationSec;

      if (notes.length === 0 || loopDur <= 0) return;

      while (true) {
        const ev = notes[this.nextEventIdx];
        const when = this.loopStartCtxTime + ev.startSec;
        if (when > horizon) break;
        if (when >= now - 0.05) {
          this.scheduleNote(ctx, dest, ev, Math.max(now, when), onVisualPulse);
        }
        this.nextEventIdx += 1;
        if (this.nextEventIdx >= notes.length) {
          this.nextEventIdx = 0;
          this.loopStartCtxTime += loopDur;
        }
      }
    };

    pump();
    this.timer = window.setInterval(pump, 25);
  }

  public stop(): void {
    this.running = false;
    this.playToken += 1;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.currentMidi = null;
  }
}
