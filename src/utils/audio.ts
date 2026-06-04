/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private musicIntervalId: any = null;
  private musicVolumeNode: GainNode | null = null;
  private sfxVolumeNode: GainNode | null = null;
  private musicVolume: number = 0.4;
  private sfxVolume: number = 0.6;
  private isMusicPlaying: boolean = false;
  private tempo: number = 132; // BPM for game track
  private beatStep: number = 0;

  constructor() {
    // Avoid running on server side during build compiles if any
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        this.ctx = new AudioCtxClass();
        
        // Setup final master outputs
        this.musicVolumeNode = this.ctx.createGain();
        this.sfxVolumeNode = this.ctx.createGain();
        
        this.musicVolumeNode.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
        this.sfxVolumeNode.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
        
        this.musicVolumeNode.connect(this.ctx.destination);
        this.sfxVolumeNode.connect(this.ctx.destination);
      }
    }
    
    // Resume context if suspended
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolumes(music: number, sfx: number) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    
    if (this.musicVolumeNode && this.ctx) {
      this.musicVolumeNode.gain.setValueAtTime(music, this.ctx.currentTime);
    }
    if (this.sfxVolumeNode && this.ctx) {
      this.sfxVolumeNode.gain.setValueAtTime(sfx, this.ctx.currentTime);
    }
  }

  // Play button click FX
  public playClick() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    
    osc.connect(gain);
    gain.connect(this.sfxVolumeNode);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  // Play coin collection chime (two golden clean high-frequencies)
  public playCoin() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const now = this.ctx.currentTime;
    
    // First high tone
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(987.77, now); // B5 note
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc1.connect(gain1);
    gain1.connect(this.sfxVolumeNode);
    osc1.start(now);
    osc1.stop(now + 0.16);

    // Second higher tone delayed by 50ms (classic arcade pickup)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1318.51, now + 0.05); // E6 note
    gain2.gain.setValueAtTime(0.15, now + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc2.connect(gain2);
    gain2.connect(this.sfxVolumeNode);
    osc2.start(now + 0.05);
    osc2.stop(now + 0.22);
  }

  // Play jumping spring FX
  public playJump() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, this.ctx.currentTime + 0.2);
    
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);
    
    osc.connect(gain);
    gain.connect(this.sfxVolumeNode);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.22);
  }

  // Play sliding swish
  public playSlide() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    // Slide uses filtered noise or deep sine sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.25);
    
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.26);
    
    osc.connect(gain);
    gain.connect(this.sfxVolumeNode);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.27);
  }

  // Play item upgrades
  public playUpgrade() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
    
    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.08);
      
      gain.gain.setValueAtTime(0.12, now + index * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.01, now + index * 0.08 + 0.15);
      
      osc.connect(gain);
      gain.connect(this.sfxVolumeNode!);
      osc.start(now + index * 0.08);
      osc.stop(now + index * 0.08 + 0.18);
    });
  }

  // Play crash explosion
  public playCrash() {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const now = this.ctx.currentTime;
    
    // low bass booming oscillator
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(20, now + 0.4);
    
    oscGain.gain.setValueAtTime(0.4, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(oscGain);
    oscGain.connect(this.sfxVolumeNode);
    osc.start(now);
    osc.stop(now + 0.5);

    // simple noise source simulations
    const bufferSize = this.ctx.sampleRate * 0.4; // 0.4 seconds
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(50, now + 0.35);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    noiseNode.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxVolumeNode);
    noiseNode.start(now);
    noiseNode.stop(now + 0.4);
  }

  // Play power up pickup chime
  public playPowerUp(id: string) {
    this.initContext();
    if (!this.ctx || !this.sfxVolumeNode || this.sfxVolume <= 0) return;

    const now = this.ctx.currentTime;
    
    // Musical sweeping upward arpeggio
    let startFreq = 440;
    if (id === 'magnet') startFreq = 523.25; // C5
    else if (id === 'double') startFreq = 587.33; // D5
    else if (id === 'shield') startFreq = 659.25; // E5
    else if (id === 'boost') startFreq = 783.99; // G5
    else if (id === 'hoverboard') startFreq = 880.00; // A5

    const steps = [0, 4, 7, 12, 16]; // Major/minor-ish sweeps
    steps.forEach((step, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      
      const pitch = startFreq * Math.pow(2, step / 12);
      osc.frequency.setValueAtTime(pitch, now + i * 0.05);
      
      gain.gain.setValueAtTime(0.12, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.25);
      
      osc.connect(gain);
      gain.connect(this.sfxVolumeNode!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.3);
    });
  }

  // Procedural synthesized techno background beat!
  public startMusic() {
    this.initContext();
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;
    
    if (!this.ctx || !this.musicVolumeNode) return;
    
    const intervalMs = (60 / this.tempo) * 1000 / 2; // eighth notes
    this.beatStep = 0;

    const tick = () => {
      if (!this.isMusicPlaying || !this.ctx || this.musicVolume <= 0) return;
      
      const now = this.ctx.currentTime;
      
      // Drum Kick on beat 0, 4, 8, 12
      if (this.beatStep % 4 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.frequency.setValueAtTime(150, now);
        kickOsc.frequency.exponentialRampToValueAtTime(35, now + 0.12);
        
        kickGain.gain.setValueAtTime(0.2, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        kickOsc.connect(kickGain);
        kickGain.connect(this.musicVolumeNode!);
        kickOsc.start(now);
        kickOsc.stop(now + 0.16);
      }
      
      // Hihat click on offbeats: 2, 6, 10, 14
      if (this.beatStep % 4 === 2) {
        const hatOsc = this.ctx.createOscillator();
        const hatGain = this.ctx.createGain();
        hatOsc.type = 'triangle';
        hatOsc.frequency.setValueAtTime(10000, now);
        
        hatGain.gain.setValueAtTime(0.04, now);
        hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        
        hatOsc.connect(hatGain);
        hatGain.connect(this.musicVolumeNode!);
        hatOsc.start(now);
        hatOsc.stop(now + 0.06);
      }
      
      // Retro Techno Bass Synth Line!
      // A small moving bass pattern in A minor: A1 (55Hz), C2 (65Hz), E2 (82Hz), G2 (98Hz)
      const bassNotes = [55.00, 55.00, 65.41, 65.41, 82.41, 82.41, 73.42, 55.00];
      const noteFreq = bassNotes[this.beatStep % bassNotes.length];
      
      // Melodic notes overlay (plucky square wave) every even step
      const synthOsc = this.ctx.createOscillator();
      const synthGain = this.ctx.createGain();
      
      if (this.beatStep % 2 === 0) {
        synthOsc.type = 'sawtooth';
        synthOsc.frequency.setValueAtTime(noteFreq, now);
        
        synthGain.gain.setValueAtTime(0.06, now);
        synthGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        
        synthOsc.connect(synthGain);
        synthGain.connect(this.musicVolumeNode!);
        synthOsc.start(now);
        synthOsc.stop(now + 0.2);
      }

      // Add a higher level melody on some steps
      const melodyNotes = [220.00, 261.63, 329.63, 392.00, 440.00, 523.25];
      if (this.beatStep % 8 === 0 || this.beatStep % 8 === 3 || this.beatStep % 8 === 5) {
        const melOsc = this.ctx.createOscillator();
        const melGain = this.ctx.createGain();
        melOsc.type = 'sine';
        
        // random pleasant selection
        const idx = (this.beatStep + Math.floor(this.beatStep / 8)) % melodyNotes.length;
        melOsc.frequency.setValueAtTime(melodyNotes[idx], now);
        
        melGain.gain.setValueAtTime(0.035, now);
        melGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        
        melOsc.connect(melGain);
        melGain.connect(this.musicVolumeNode!);
        melOsc.start(now);
        melOsc.stop(now + 0.25);
      }
      
      this.beatStep = (this.beatStep + 1) % 16;
    };

    // run using standard accurate timer interval
    this.musicIntervalId = setInterval(tick, intervalMs);
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicIntervalId) {
      clearInterval(this.musicIntervalId);
      this.musicIntervalId = null;
    }
  }
}

export const audioSystem = new WebAudioEngine();
