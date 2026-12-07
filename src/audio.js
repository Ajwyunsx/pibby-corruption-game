/**
 * Procedural WebAudio Dark Room, Breathing Atmosphere, Heartbeat, Glitch Liquid & Manic Laugh Engine.
 * Zero external audio files — works 100% offline on mobile browsers after first tap.
 */
export class CorruptionAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.initialized = false;

    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneGain = null;
    this.breathFilter = null;
    this.breathGain = null;

    this.lastHeartbeat = 0;
    this.lastLaughBurst = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.42 : 0.0;
      this.master.connect(this.ctx.destination);

      // 1. Deep Oppressive Dark Room Sub-Drone
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.14;
      const droneFilter = this.ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 115;

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc1.frequency.value = 44;

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = 65.4;

      this.droneOsc1.connect(droneFilter);
      this.droneOsc2.connect(droneFilter);
      droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.master);
      this.droneOsc1.start();
      this.droneOsc2.start();

      // 2. Organic Filtered Noise Breathing Layer (黑暗呼吸感音效)
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      this.breathFilter = this.ctx.createBiquadFilter();
      this.breathFilter.type = 'bandpass';
      this.breathFilter.frequency.value = 260;
      this.breathFilter.Q.value = 2.6;

      this.breathGain = this.ctx.createGain();
      this.breathGain.gain.value = 0.04;

      noiseSrc.connect(this.breathFilter);
      this.breathFilter.connect(this.breathGain);
      this.breathGain.connect(this.master);
      noiseSrc.start();

      this.initialized = true;
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.42 : 0.0, this.ctx.currentTime, 0.08);
    }
  }

  update(time, state) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { corruption, breath, surge, isPossessing, laughAmount } = state;

    // Breathing filter & amplitude modulation synced to screen darkness breath
    this.breathFilter.frequency.setTargetAtTime(190 + breath * 260 + corruption * 120, now, 0.12);
    this.breathGain.gain.setTargetAtTime(0.025 + breath * 0.06 + (isPossessing ? 0.04 : 0), now, 0.12);

    // Drone pitch drops darker as dominance increases
    this.droneOsc1.frequency.setTargetAtTime(44 - corruption * 8 - surge * 6, now, 0.15);
    this.droneGain.gain.setTargetAtTime(0.12 + corruption * 0.10 + surge * 0.12, now, 0.1);

    // Heartbeat thump (speeds up dramatically during possession!)
    const bpm = isPossessing ? 118 : 54 + corruption * 28;
    const beatInterval = 60 / bpm;
    if (time - this.lastHeartbeat >= beatInterval) {
      this.lastHeartbeat = time;
      this.playHeartbeat(0.18 + corruption * 0.18 + (isPossessing ? 0.25 : 0));
    }

    // Periodic eerie hollow laugh pulse when in active Manic Laugh pose
    if (laughAmount > 0.78 && state.poseMode === 'manic_laugh' && time - this.lastLaughBurst > 1.85) {
      this.lastLaughBurst = time;
      this.playManicLaugh();
    }
  }

  playHeartbeat(volume = 0.28) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const thump = (offset, amp) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(66, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.16);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(amp, now + offset + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.20);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.22);
    };
    thump(0, volume);
    thump(0.18, volume * 0.65);
  }

  playGlitchBurst(intensity = 0.6) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 0.09 + intensity * 0.12;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140 + Math.random() * 720, now);
    osc.frequency.setValueAtTime(90 + Math.random() * 1100, now + dur * 0.35);
    osc.frequency.setValueAtTime(65 + Math.random() * 480, now + dur * 0.7);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 950 + Math.random() * 900;
    bp.Q.value = 3.2;

    g.gain.setValueAtTime(0.12 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playDominanceDrop() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 1.35);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(70, now + 1.3);

    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.5);
  }

  /**
   * Subtle wet dark-liquid footstep sound when walking Pibby around the dark room.
   */
  playFootstep(corruption = 0.5) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + corruption * 65, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.085);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09 + corruption * 0.05, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Synthesizes an eerie glitched cartoon-horror laughing cadence ("ha-ha-ha-HA!")
   */
  playManicLaugh() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const syllables = 5;
    for (let i = 0; i < syllables; i++) {
      const t = now + i * 0.165;
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      const baseF = 420 - i * 24 + (i === syllables - 1 ? 65 : 0);
      osc.frequency.setValueAtTime(baseF, t);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.78, t + 0.12);

      // Creepy glitchy vibrato
      mod.frequency.value = 34 + i * 5;
      modGain.gain.value = 28;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      // Vowel 'A' formant filter
      filter.type = 'bandpass';
      filter.frequency.value = 1050 + (i % 2) * 240;
      filter.Q.value = 4.5;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.master);

      osc.start(t);
      mod.start(t);
      osc.stop(t + 0.15);
      mod.stop(t + 0.15);
    }
  }
}
