class BuzzerAudioEngine {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private muted: boolean = false;
  private currentFreq: number = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTone(frequency: number) {
    if (this.muted || frequency <= 20 || frequency > 15000) {
      this.stop();
      return;
    }

    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      if (!this.osc || !this.gain) {
        this.osc = this.ctx.createOscillator();
        this.gain = this.ctx.createGain();
        this.osc.type = 'square';
        this.gain.gain.setValueAtTime(0.035, this.ctx.currentTime);
        this.osc.connect(this.gain);
        this.gain.connect(this.ctx.destination);
        this.osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
        this.osc.start();
        this.currentFreq = frequency;
      } else if (Math.abs(this.currentFreq - frequency) > 1) {
        this.osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
        this.currentFreq = frequency;
      }
    } catch {
      // Ignore Web Audio restrictions when autoplay blocked
    }
  }

  public stop() {
    try {
      if (this.osc) {
        this.osc.stop();
        this.osc.disconnect();
        this.osc = null;
      }
      if (this.gain) {
        this.gain.disconnect();
        this.gain = null;
      }
      this.currentFreq = 0;
    } catch {
      this.osc = null;
      this.gain = null;
    }
  }
}

export const audioEngine = new BuzzerAudioEngine();
