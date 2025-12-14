
// Utility to handle raw PCM audio from Gemini API

export interface AudioController {
  stop: () => void;
  completed: Promise<void>;
}

export class DroneSynthesizer {
    private oscillators: OscillatorNode[] = [];
    private gainNodes: GainNode[] = [];
    private masterGain: GainNode | null = null;
    private filter: BiquadFilterNode | null = null;
    private isPlaying: boolean = false;

    constructor() {}

    public start() {
        if (this.isPlaying) return;
        
        const ctx = PcmAudioPlayer.getSharedContext();
        if (!ctx) return;
        
        if (ctx.state === 'suspended') ctx.resume();

        this.masterGain = ctx.createGain();
        this.masterGain.gain.setValueAtTime(0, ctx.currentTime);
        this.masterGain.connect(ctx.destination);
        
        // Warm Lowpass Filter
        this.filter = ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 400;
        this.filter.connect(this.masterGain);

        // Frequencies for a C# Drone (Om-like)
        // Root (C#2), Fifth (G#2), Octave (C#3)
        const freqs = [138.59, 207.65, 277.18]; 
        const gains = [0.15, 0.1, 0.05];

        freqs.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.type = i === 0 ? 'sine' : 'triangle';
            osc.frequency.value = freq;
            
            // Add slight detune for organic feel
            osc.detune.value = Math.random() * 4 - 2;

            gain.gain.value = gains[i];
            
            osc.connect(gain);
            gain.connect(this.filter!);
            
            osc.start();
            this.oscillators.push(osc);
            this.gainNodes.push(gain);
        });

        // Fade in
        this.masterGain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + 3);
        this.isPlaying = true;
    }

    public stop() {
        if (!this.isPlaying || !this.masterGain) return;
        
        const ctx = PcmAudioPlayer.getSharedContext();
        if (ctx) {
             // Fade out
            this.masterGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1);
            setTimeout(() => {
                this.oscillators.forEach(osc => { try { osc.stop(); osc.disconnect(); } catch(e){} });
                this.gainNodes.forEach(g => g.disconnect());
                this.filter?.disconnect();
                this.masterGain?.disconnect();
                this.oscillators = [];
                this.gainNodes = [];
                this.isPlaying = false;
            }, 1100);
        }
    }
}

export class PcmAudioPlayer {
  private static sharedContext: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  
  // Data Storage
  private fullPcmData: Float32Array = new Float32Array(0);
  private sampleRate: number;
  
  // State
  private isPlaying: boolean = false;
  private startTime: number = 0; // Context time when playback started (for getCurrentTime)
  private startOffset: number = 0; // Offset into the buffer where playback started
  private playbackRate: number = 1.0;
  
  // Streaming State
  private nextChunkStartTime: number = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private onEndedCallback: (() => void) | null = null;

  constructor(sampleRate: number = 24000) {
    this.sampleRate = sampleRate;
    this.initContext();
  }

  private initContext() {
    if (!PcmAudioPlayer.sharedContext) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      PcmAudioPlayer.sharedContext = new AudioContextClass({ 
          sampleRate: this.sampleRate,
          latencyHint: 'interactive' 
      });
    }

    this.ensureContext();

    // Create Gain Node for Volume
    if (!this.gainNode && PcmAudioPlayer.sharedContext) {
        this.gainNode = PcmAudioPlayer.sharedContext.createGain();
        this.gainNode.connect(PcmAudioPlayer.sharedContext.destination);
    }

    // Create Analyser
    if (!this.analyser && PcmAudioPlayer.sharedContext && this.gainNode) {
        this.analyser = PcmAudioPlayer.sharedContext.createAnalyser();
        this.analyser.fftSize = 256; // Increased for better resolution on mandala
        this.analyser.smoothingTimeConstant = 0.85;
        this.analyser.connect(this.gainNode);
    }
  }
  
  public static getSharedContext() {
      return PcmAudioPlayer.sharedContext;
  }
  
  public static playBell() {
      const ctx = PcmAudioPlayer.sharedContext;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      
      const t = ctx.currentTime;
      const fundamental = 432; // Healing frequency

      // 1. Fundamental Tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental, t);
      
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.3, t + 0.05); // Attack
      gain.gain.exponentialRampToValueAtTime(0.001, t + 4); // Long Decay
      
      osc.start(t);
      osc.stop(t + 4);

      // 2. Harmonic (Metallic overtone)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(fundamental * 2.5, t); // Non-integer harmonic for bell sound
      
      gain2.gain.setValueAtTime(0, t);
      gain2.gain.linearRampToValueAtTime(0.05, t + 0.02); 
      gain2.gain.exponentialRampToValueAtTime(0.001, t + 2); // Shorter decay
      
      osc2.start(t);
      osc2.stop(t + 2);
  }

  public async ensureContext() {
      if (PcmAudioPlayer.sharedContext && PcmAudioPlayer.sharedContext.state === 'suspended') {
          try {
              await PcmAudioPlayer.sharedContext.resume();
          } catch (e) {
              console.warn("Failed to resume audio context", e);
          }
      }
  }

  public setOnEnded(callback: () => void) {
      this.onEndedCallback = callback;
  }
  
  public setPlaybackRate(rate: number) {
      this.playbackRate = rate;
      // Update active sources immediately
      this.activeSources.forEach(source => {
          try { source.playbackRate.value = rate; } catch(e) {}
      });
  }

  // --- STREAMING METHODS ---

  public startStreaming() {
      this.stop(); // Clear previous state
      this.ensureContext();
      this.isPlaying = true;
      if (PcmAudioPlayer.sharedContext) {
          // Reset streaming cursor to NOW
          this.nextChunkStartTime = PcmAudioPlayer.sharedContext.currentTime;
          this.startTime = PcmAudioPlayer.sharedContext.currentTime; 
          this.startOffset = 0;
      }
  }

  public scheduleChunk(base64: string) {
      const chunkPcm = this.decodeToFloat32(base64);
      if (chunkPcm.length === 0) return;

      // 1. Append to full buffer (for seeking later)
      const newLen = this.fullPcmData.length + chunkPcm.length;
      const merged = new Float32Array(newLen);
      merged.set(this.fullPcmData);
      merged.set(chunkPcm, this.fullPcmData.length);
      this.fullPcmData = merged;

      // 2. Play this chunk immediately if we are in streaming mode
      if (this.isPlaying && PcmAudioPlayer.sharedContext) {
          this.playStreamChunk(chunkPcm);
      }
  }

  private playStreamChunk(pcmData: Float32Array) {
      if (!PcmAudioPlayer.sharedContext) return;

      const buffer = PcmAudioPlayer.sharedContext.createBuffer(1, pcmData.length, this.sampleRate);
      buffer.getChannelData(0).set(pcmData);

      const source = PcmAudioPlayer.sharedContext.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = this.playbackRate;
      
      if (this.analyser) {
          source.connect(this.analyser);
      } else if (this.gainNode) {
          source.connect(this.gainNode);
      }

      // Robust Scheduling Logic:
      // If we experienced an underrun (network lag), nextChunkStartTime might be in the past.
      // If so, we must jump to 'now' to resume playback immediately.
      const now = PcmAudioPlayer.sharedContext.currentTime;
      let startAt = this.nextChunkStartTime;
      
      // Allow a tiny tolerance (e.g., 50ms) where we still try to schedule seamlessly.
      // If lag is greater than that, reset cursor to now.
      if (startAt < now) {
          startAt = now; 
      }
      
      source.start(startAt);
      
      // Update cursor for NEXT chunk (account for playback rate if we want accurate duration, 
      // though streaming usually assumes 1x. For safety, we keep logic simple for stream)
      this.nextChunkStartTime = startAt + (buffer.duration / this.playbackRate);
      
      this.activeSources.push(source);
      
      source.onended = () => {
          const idx = this.activeSources.indexOf(source);
          if (idx > -1) this.activeSources.splice(idx, 1);
      };
  }

  // --- BUFFERED PLAYBACK METHODS ---

  public playFrom(offsetTime: number) {
      this.stopSourcesOnly();
      this.ensureContext();
      this.isPlaying = true;
      
      if (!PcmAudioPlayer.sharedContext || !this.gainNode) return;
      if (this.fullPcmData.length === 0) {
          this.isPlaying = false;
          return;
      }

      const offsetSamples = Math.floor(offsetTime * this.sampleRate);
      if (offsetSamples >= this.fullPcmData.length) {
          this.isPlaying = false;
          if (this.onEndedCallback) this.onEndedCallback();
          return;
      }

      const buffer = PcmAudioPlayer.sharedContext.createBuffer(1, this.fullPcmData.length, this.sampleRate);
      buffer.getChannelData(0).set(this.fullPcmData);

      const source = PcmAudioPlayer.sharedContext.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = this.playbackRate;
      
      if (this.analyser) {
          source.connect(this.analyser);
      } else {
          source.connect(this.gainNode);
      }

      this.activeSources.push(source);
      this.startOffset = offsetTime;
      this.startTime = PcmAudioPlayer.sharedContext.currentTime;

      source.start(0, offsetTime);
      
      source.onended = () => {
          const idx = this.activeSources.indexOf(source);
          if (idx > -1) this.activeSources.splice(idx, 1);
          
          // Only trigger ended if we are the last active source (buffered playback is 1 source)
          if (this.isPlaying && this.activeSources.length === 0) {
              if (this.onEndedCallback) this.onEndedCallback();
              this.isPlaying = false;
          }
      };
  }

  // --- CONTROLS ---

  public setVolume(value: number) {
      if (this.gainNode && PcmAudioPlayer.sharedContext) {
          this.gainNode.gain.setValueAtTime(Math.max(0, Math.min(1, value)), PcmAudioPlayer.sharedContext.currentTime);
      }
  }

  public getDuration(): number {
      if (this.sampleRate === 0) return 0;
      return (this.fullPcmData.length / this.sampleRate); // Duration doesn't change with rate physically, but playback time does
  }

  public getCurrentTime(): number {
      if (!this.isPlaying || !PcmAudioPlayer.sharedContext) return this.startOffset;
      
      const elapsed = (PcmAudioPlayer.sharedContext.currentTime - this.startTime) * this.playbackRate;
      const duration = this.getDuration();
      return Math.min(Math.max(0, this.startOffset + elapsed), duration);
  }

  public pause() {
      if (PcmAudioPlayer.sharedContext && this.isPlaying) {
         const elapsed = (PcmAudioPlayer.sharedContext.currentTime - this.startTime) * this.playbackRate;
         this.startOffset = this.startOffset + elapsed;
      }
      this.stopSourcesOnly();
      this.isPlaying = false;
  }

  public resume() {
      if (this.isPlaying) return;
      this.playFrom(this.startOffset);
  }

  public stop() {
      this.stopSourcesOnly();
      this.isPlaying = false;
      this.startOffset = 0;
      this.startTime = 0;
      this.nextChunkStartTime = 0;
      this.fullPcmData = new Float32Array(0); 
  }

  private stopSourcesOnly() {
      this.activeSources.forEach(source => {
          try { source.stop(); } catch(e) {}
          try { source.disconnect(); } catch(e) {}
      });
      this.activeSources = [];
  }

  public getAnalyser(): AnalyserNode | null {
      return this.analyser;
  }

  // Helper
  private decodeToFloat32(base64: string): Float32Array {
    try {
        if (!base64) return new Float32Array(0);
        const binaryString = atob(base64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const dataInt16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(dataInt16.length);
        for (let i = 0; i < dataInt16.length; i++) {
          float32[i] = dataInt16[i] / 32768.0;
        }
        return float32;
    } catch (e) {
        console.error("Audio Decode Error", e);
        return new Float32Array(0);
    }
  }
}

// Helper for Chat Interface (One-off play)
export const playPcmData = (base64: string): AudioController => {
  const player = new PcmAudioPlayer();
  player.scheduleChunk(base64);

  let resolveCompleted: () => void;
  const completed = new Promise<void>((resolve) => {
      resolveCompleted = resolve;
  });

  player.setOnEnded(() => {
      resolveCompleted();
  });

  player.playFrom(0);

  return {
      stop: () => {
          player.stop();
          resolveCompleted();
      },
      completed
  };
};
