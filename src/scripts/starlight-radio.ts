// Starlight Radio — Hybrid Local MP3 + Built-in Warm Web Audio Celesta / Ambient Pad Engine
// Strictly opt-in (never autoplays); gentle filtered harmonics & stereo delay tail.

export interface RadioTrack {
  id: string;
  title: string;
  subtitle: string;
  kind: 'synth' | 'audio';
  src?: string;
  preset?: 'nocturne' | 'philia' | 'drift';
}

const BUILTIN_TRACKS: RadioTrack[] = [
  {
    id: 'builtin-nocturne',
    title: '柔灯夜曲',
    subtitle: 'Nocturne in Rose · 星夜八音盒',
    kind: 'synth',
    preset: 'nocturne',
  },
  {
    id: 'builtin-philia',
    title: '花期八音盒',
    subtitle: 'Philia Music Box · 远方来信',
    kind: 'synth',
    preset: 'philia',
  },
  {
    id: 'builtin-drift',
    title: '星穹漂流',
    subtitle: 'Starlight Drift · 柔光环境音',
    kind: 'synth',
    preset: 'drift',
  },
];

// Gentle musical progressions (Hz)
const PRESETS = {
  nocturne: {
    stepMs: 680,
    chords: [
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0],  // A
    ],
    melody: [587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 554.37, 587.33],
  },
  philia: {
    stepMs: 600,
    chords: [
      [349.23, 440.0, 523.25, 659.25], // Fmaj7
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
    ],
    melody: [698.46, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 698.46],
  },
  drift: {
    stepMs: 820,
    chords: [
      [207.65, 261.63, 311.13, 392.0], // Abmaj7
      [174.61, 207.65, 261.63, 311.13], // Fm7
      [277.18, 349.23, 415.3, 523.25], // Dbmaj7
      [233.08, 293.66, 349.23, 466.16], // Bbm/Eb feel
    ],
    melody: [523.25, 622.25, 698.46, 830.61, 698.46, 622.25, 523.25, 466.16],
  },
};

const VOL_KEY = 'lumidouce:radio-vol';

class StarlightRadioEngine {
  private tracks: RadioTrack[] = [...BUILTIN_TRACKS];
  private index = 0;
  private playing = false;
  private volume = 0.45;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private stepTimer: number | null = null;
  private stepCount = 0;
  private synthProgress = 0;
  private listeners = new Set<() => void>();

  constructor() {
    try {
      const saved = Number(localStorage.getItem(VOL_KEY));
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 1) this.volume = saved;
    } catch {}
    void this.loadExternalPlaylist();
  }

  private async loadExternalPlaylist(): Promise<void> {
    try {
      const res = await fetch('/audio/playlist.json');
      if (!res.ok) return;
      const data = (await res.json()) as {
        tracks?: Array<{ title?: string; artist?: string; src?: string }>;
      };
      if (!Array.isArray(data.tracks) || data.tracks.length === 0) return;
      const custom: RadioTrack[] = data.tracks
        .filter((t) => t && typeof t.src === 'string' && t.src.trim())
        .map((t, i) => ({
          id: `custom-${i}`,
          title: t.title || `自选曲目 ${i + 1}`,
          subtitle: t.artist || '本地轻音乐',
          kind: 'audio',
          src: t.src!,
        }));
      if (custom.length > 0) {
        // Don't swap the track list underneath a running/selected track: the UI would show a
        // custom track while the synth keeps playing (or vice versa).
        const current = this.tracks[this.index];
        this.tracks = [...custom, ...BUILTIN_TRACKS];
        const keep = this.tracks.findIndex((t) => t.id === current?.id);
        this.index = this.playing && keep >= 0 ? keep : 0;
        this.emit();
      }
    } catch {}
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  getState() {
    const track = this.tracks[this.index] || BUILTIN_TRACKS[0];
    let progress = this.synthProgress;
    if (track.kind === 'audio' && this.audioEl && this.audioEl.duration > 0) {
      progress = (this.audioEl.currentTime / this.audioEl.duration) * 100;
    }
    return {
      track,
      index: this.index,
      total: this.tracks.length,
      playing: this.playing,
      volume: this.volume,
      progress,
    };
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try { localStorage.setItem(VOL_KEY, String(this.volume)); } catch {}
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.42, this.ctx.currentTime, 0.05);
    }
    if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
    this.emit();
  }

  private ensureAudioContext(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume * 0.42;

    // Warm hall delay loop
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.38;
    const fbGain = this.ctx.createGain();
    fbGain.gain.value = 0.28;
    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1750;

    this.delayNode.connect(damp);
    damp.connect(fbGain);
    fbGain.connect(this.delayNode);
    damp.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  private triggerCelesta(freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const h2Gain = this.ctx.createGain();
    h2Gain.gain.value = 0.14;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + dur);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(filter);
    osc2.connect(h2Gain);
    h2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    env.connect(this.delayNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  private triggerPadChord(freqs: number[], dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.075, now + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    filter.connect(env);
    env.connect(this.masterGain);

    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.5, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.08);
    });
  }

  private stopAllSources(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private startCurrentTrack(): void {
    this.stopAllSources();
    const track = this.tracks[this.index] || BUILTIN_TRACKS[0];

    if (track.kind === 'audio' && track.src) {
      if (!this.audioEl) {
        this.audioEl = new Audio();
        this.audioEl.addEventListener('timeupdate', () => this.emit());
        this.audioEl.addEventListener('ended', () => this.next());
      }
      // Always assign the origin-resolved URL: a relative `src` would otherwise resolve against
      // the current page path, and never compare equal, restarting the track on every resume.
      const absSrc = new URL(track.src, window.location.origin).href;
      if (this.audioEl.src !== absSrc) {
        this.audioEl.src = absSrc;
      }
      this.audioEl.volume = this.volume;
      void this.audioEl.play().catch((err: unknown) => {
        // pause()/src swaps (rapid next/prev) reject the superseded play() with AbortError;
        // that must not flip the freshly started track to the paused state.
        if (err instanceof DOMException && err.name === 'AbortError') return;
        this.playing = false;
        this.emit();
      });
      return;
    }

    // Built-in generative celesta & pad
    this.ensureAudioContext();
    const preset = PRESETS[track.preset || 'nocturne'];
    this.stepCount = 0;

    const tick = () => {
      if (!this.playing) return;
      const chordIdx = Math.floor(this.stepCount / 4) % preset.chords.length;
      const chord = preset.chords[chordIdx];

      if (this.stepCount % 4 === 0) {
        this.triggerPadChord(chord, (preset.stepMs * 4.4) / 1000);
      }

      // Arpeggiate softly + occasional crystalline top melody
      const note = chord[this.stepCount % chord.length];
      this.triggerCelesta(note * 2, 1.85, 0.11);

      if (this.stepCount % 2 === 0) {
        const mel = preset.melody[(this.stepCount / 2) % preset.melody.length];
        window.setTimeout(() => {
          if (this.playing) this.triggerCelesta(mel, 2.2, 0.085);
        }, preset.stepMs * 0.42);
      }

      this.stepCount += 1;
      this.synthProgress = ((this.stepCount % 32) / 32) * 100;
      this.emit();
    };

    tick();
    this.stepTimer = window.setInterval(tick, preset.stepMs);
  }

  togglePlay(): void {
    this.playing = !this.playing;
    if (this.playing) {
      this.startCurrentTrack();
    } else {
      this.stopAllSources();
    }
    this.emit();
  }

  next(): void {
    this.index = (this.index + 1) % this.tracks.length;
    this.synthProgress = 0;
    if (this.playing) this.startCurrentTrack();
    this.emit();
  }

  prev(): void {
    this.index = (this.index - 1 + this.tracks.length) % this.tracks.length;
    this.synthProgress = 0;
    if (this.playing) this.startCurrentTrack();
    this.emit();
  }
}

export function initStarlightRadio(): void {
  const pill = document.getElementById('radio-pill');
  const panel = document.getElementById('radio-panel');
  const closeBtn = document.getElementById('radio-close');
  const playBtn = document.getElementById('radio-play');
  const prevBtn = document.getElementById('radio-prev');
  const nextBtn = document.getElementById('radio-next');
  const titleEl = document.getElementById('radio-title');
  const subEl = document.getElementById('radio-sub');
  const pillLabel = document.getElementById('radio-pill-label');
  const progressEl = document.getElementById('radio-progress');
  const volInput = document.getElementById('radio-volume') as HTMLInputElement | null;

  if (!pill || !panel) return;

  const engine = new StarlightRadioEngine();
  let panelOpen = false;

  function render() {
    const s = engine.getState();
    if (titleEl) titleEl.textContent = s.track.title;
    if (subEl) subEl.textContent = s.track.subtitle;
    if (playBtn) playBtn.textContent = s.playing ? '暂停' : '播放';
    if (pillLabel) pillLabel.textContent = s.playing ? s.track.title : '留声';
    if (progressEl) progressEl.style.width = `${Math.max(4, s.progress).toFixed(1)}%`;
    if (volInput) volInput.value = String(Math.round(s.volume * 100));
    pill?.classList.toggle('is-playing', s.playing);

    document.querySelectorAll('[data-radio-label]').forEach((el) => {
      el.textContent = s.playing ? `星夜留声 · ${s.track.title}` : '星夜留声';
    });
  }

  function setPanel(open: boolean) {
    panelOpen = open;
    panel?.classList.toggle('hidden', !open);
    pill?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && panel && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.animate(
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.97)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }

  engine.subscribe(render);
  render();

  pill.addEventListener('click', () => setPanel(!panelOpen));
  closeBtn?.addEventListener('click', () => setPanel(false));
  playBtn?.addEventListener('click', () => engine.togglePlay());
  prevBtn?.addEventListener('click', () => engine.prev());
  nextBtn?.addEventListener('click', () => engine.next());
  volInput?.addEventListener('input', () => {
    engine.setVolume(Number(volInput.value) / 100);
  });

  document.addEventListener('click', (e) => {
    if (!panelOpen) return;
    const t = e.target as Node;
    if (!panel.contains(t) && !pill.contains(t)) {
      const btn = (e.target as HTMLElement | null)?.closest?.('[data-radio-label]');
      if (!btn) setPanel(false);
    }
  });

  (window as unknown as Record<string, unknown>).__toggleStarlightRadio = () => {
    setPanel(!panelOpen);
  };
}
