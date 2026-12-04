export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_BAND_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;

export interface EqPreset {
  id: string;
  name: string;
  gains: number[];
}

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'cinema', name: 'Cinema', gains: [4, 3, 2, 0, -1, 0, 2, 3, 4, 3] },
  { id: 'bass', name: 'Bass Boost', gains: [8, 7, 5, 2, 0, 0, 0, 1, 2, 2] },
  { id: 'anime', name: 'Anime OST', gains: [3, 4, 2, 0, 1, 3, 4, 5, 4, 3] },
  { id: 'vocal', name: 'Vocal', gains: [-2, -1, 0, 2, 5, 6, 4, 2, 0, -1] },
  { id: 'night', name: 'Night Mode', gains: [-4, -2, 0, 2, 3, 3, 2, 0, -2, -4] },
];

export class VideoAudioDsp {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private attachedEl: HTMLMediaElement | null = null;

  public attach(mediaEl: HTMLMediaElement): void {
    if (this.attachedEl === mediaEl && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      if (!this.source) {
        this.source = this.ctx.createMediaElementSource(mediaEl);
        this.gainNode = this.ctx.createGain();
        this.filters = EQ_FREQUENCIES.map((freq, idx) => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type =
            idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
          filter.frequency.value = freq;
          filter.Q.value = 1.1;
          filter.gain.value = 0;
          return filter;
        });

        let prev: AudioNode = this.source;
        for (const f of this.filters) {
          prev.connect(f);
          prev = f;
        }
        prev.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);
      }

      this.attachedEl = mediaEl;
    } catch {
      // Cross-origin streams without CORS fallback gracefully to native HTMLMediaElement audio
    }
  }

  public setBandGains(gains: number[]): void {
    this.filters.forEach((f, idx) => {
      if (typeof gains[idx] === 'number') {
        f.gain.value = Math.max(-12, Math.min(12, gains[idx]));
      }
    });
  }

  public setBoostVolume(percent: number): void {
    // 0..200% mapped to gain 0..2.0
    if (this.gainNode) {
      this.gainNode.gain.value = Math.max(0, Math.min(2.0, percent / 100));
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }
}

export async function extractVideoToWavDownload(
  mediaUrl: string,
  outputName: string
): Promise<boolean> {
  try {
    const res = await fetch(mediaUrl);
    if (!res.ok) return false;
    const arr = await res.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const decodeCtx = new AudioCtx();
    const audioBuffer = await decodeCtx.decodeAudioData(arr);
    const wavBlob = audioBufferToWavBlob(audioBuffer);
    await decodeCtx.close();

    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${outputName.replace(/\.[^.]+$/, '')}_audio.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const view = new DataView(new ArrayBuffer(length));

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, length - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, buffer.length * numChannels * 2, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}
