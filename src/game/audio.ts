/** Zero-dependency procedural Web Audio engine for Solis Coast. */
export class SolisAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private muted = false;
  private started = false;

  public unlock(fromUserGesture = true): void {
    if (!fromUserGesture) return;
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.34;
      this.masterGain.connect(this.ctx.destination);

      // Engine harmonic synth (idle -> redline roar)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 460;
      this.engineGain.connect(engineFilter);
      engineFilter.connect(this.masterGain);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 58;
      this.engineOsc.connect(this.engineGain);
      this.engineOsc.start();

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 29;
      this.engineSubOsc.connect(this.engineGain);
      this.engineSubOsc.start();

      // Tire screech filtered white noise
      const bufSize = this.ctx.sampleRate * 1.5;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1850;
      this.screechFilter.Q.value = 4.5;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      noise.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      noise.start();

      // Police siren oscillator
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 660;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      this.started = true;
    } catch {
      // Audio unavailable in restricted sandbox
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.34, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateLoop(params: {
    inVehicle: boolean;
    rpm: number;
    drifting: boolean;
    nitroActive: boolean;
    wantedStars: number;
    paused: boolean;
    time: number;
  }): void {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;

    if (params.paused) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, t, 0.05);
      this.sirenGain?.gain.setTargetAtTime(0, t, 0.08);
      return;
    }

    if (params.inVehicle && this.engineOsc && this.engineSubOsc && this.engineGain) {
      const pitch = 48 + params.rpm * 115 + (params.nitroActive ? 28 : 0);
      this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(pitch * 0.5, t, 0.06);
      const vol = 0.08 + params.rpm * 0.14 + (params.nitroActive ? 0.06 : 0);
      this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
    } else {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.1);
    }

    if (this.screechGain && this.screechFilter) {
      const scVol = params.inVehicle && params.drifting ? 0.12 : 0;
      this.screechGain.gain.setTargetAtTime(scVol, t, 0.05);
      if (scVol > 0) {
        this.screechFilter.frequency.setTargetAtTime(1700 + Math.sin(params.time * 18) * 180, t, 0.04);
      }
    }

    if (this.sirenGain && this.sirenOsc) {
      const sVol = params.wantedStars > 0 ? 0.055 : 0;
      this.sirenGain.gain.setTargetAtTime(sVol, t, 0.15);
      if (sVol > 0) {
        const wail = 620 + Math.sin(params.time * 3.8) * 260;
        this.sirenOsc.frequency.setTargetAtTime(wail, t, 0.05);
      }
    }
  }

  public playImpact(strength: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.45, Math.max(0.06, strength / 32));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.18);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  public playPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      g.gain.setValueAtTime(0.16, t + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.25);
    });
  }

  public playDoorLatch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.07);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.12);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playGunshot(kind: 'carbine' | 'pistol'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = kind === 'carbine' ? 0.19 : 0.13;

    // 1. Sub-bass punch thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'carbine' ? 165 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + dur * 0.65);
    g.gain.setValueAtTime(kind === 'carbine' ? 0.42 : 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.72);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur * 0.76);

    // 2. Crisp supersonic crack noise burst
    const bufLen = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.24));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'carbine' ? 1550 : 2100, t);
    filter.Q.value = 0.75;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(kind === 'carbine' ? 0.55 : 0.4, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(t);
  }

  public playReload(kind: 'carbine' | 'pistol'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const cues =
      kind === 'carbine'
        ? [
            { at: 0.05, f1: 520, f2: 210, d: 0.06, v: 0.16 }, // mag release
            { at: 0.52, f1: 280, f2: 140, d: 0.08, v: 0.22 }, // mag lock
            { at: 0.88, f1: 780, f2: 340, d: 0.09, v: 0.2 },  // bolt rack
          ]
        : [
            { at: 0.04, f1: 680, f2: 260, d: 0.05, v: 0.14 },
            { at: 0.42, f1: 360, f2: 180, d: 0.07, v: 0.2 },
            { at: 0.72, f1: 920, f2: 410, d: 0.07, v: 0.18 },
          ];
    for (const c of cues) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(c.f1, t + c.at);
      osc.frequency.exponentialRampToValueAtTime(c.f2, t + c.at + c.d);
      g.gain.setValueAtTime(c.v, t + c.at);
      g.gain.exponentialRampToValueAtTime(0.001, t + c.at + c.d + 0.02);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t + c.at);
      osc.stop(t + c.at + c.d + 0.03);
    }
  }

  public dispose(): void {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.started = false;
  }
}
