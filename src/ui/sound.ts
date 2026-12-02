/** Small synthesized Web Audio effects. No audio files. */

export type Effect = 'fire' | 'splash' | 'hit' | 'sink' | 'victory' | 'defeat' | 'place' | 'error';

const VOLUME = 0.18;

class Sound {
  private ctx: AudioContext | undefined;
  private master: GainNode | undefined;
  muted = false;

  private context(): AudioContext | undefined {
    if (this.muted) return undefined;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = VOLUME;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return undefined;
    }
  }

  private tone(freq: number, endFreq: number, start: number, dur: number, type: OscillatorType, gain = 1): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), start + dur);
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(g).connect(this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, filterFreq: number, gain = 1): void {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.frequency.exponentialRampToValueAtTime(100, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(start);
  }

  play(effect: Effect): void {
    const ctx = this.context();
    if (!ctx) return;
    const t = ctx.currentTime;
    switch (effect) {
      case 'fire':
        this.tone(900, 200, t, 0.18, 'triangle', 0.5);
        break;
      case 'splash':
        this.noise(t, 0.45, 1800, 0.7);
        break;
      case 'hit':
        this.tone(140, 40, t, 0.35, 'sine', 1);
        this.noise(t, 0.25, 4000, 0.8);
        break;
      case 'sink':
        this.tone(320, 60, t, 0.9, 'sawtooth', 0.35);
        this.noise(t + 0.05, 0.8, 1200, 0.6);
        break;
      case 'victory':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, t + i * 0.12, 0.3, 'triangle', 0.6));
        break;
      case 'defeat':
        [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.97, t + i * 0.2, 0.4, 'triangle', 0.6));
        break;
      case 'place':
        this.tone(600, 400, t, 0.06, 'square', 0.25);
        break;
      case 'error':
        this.tone(160, 140, t, 0.15, 'square', 0.3);
        break;
    }
  }
}

export const sound = new Sound();
