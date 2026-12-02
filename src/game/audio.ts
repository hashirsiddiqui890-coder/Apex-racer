export class RacingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private kerbGain: GainNode | null = null;
  private radioStaticGain: GainNode | null = null;
  private radioStaticTimer: number | null = null;
  private cachedBestVoice: SpeechSynthesisVoice | null = null;
  private voicesBound = false;
  private initialized = false;
  private muted = false;
  private engineerCooldowns = new Map<string, number>();
  private lastVoiceStartMs = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.04);
    }
    if (muted) {
      this.stopSpeech();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopSpeech() {
    this.setRadioCarrier(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis cancel errors
      }
    }
  }

  public resetEngineerCooldowns() {
    this.engineerCooldowns.clear();
    this.lastVoiceStartMs = 0;
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.initialized && this.ctx) {
      this.setupEngineNodes();
    }
  }

  private setupEngineNodes() {
    if (!this.ctx || this.initialized) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.35;
    this.masterGain.connect(ctx.destination);

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 600;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.oscMain = ctx.createOscillator();
    this.oscMain.type = 'sawtooth';
    this.oscMain.frequency.value = 95;

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 47.5;

    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.type = 'sawtooth';
    this.oscHarmonic.frequency.value = 190;

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.32;

    this.oscMain.connect(this.engineFilter);
    this.oscSub.connect(this.engineFilter);
    this.oscHarmonic.connect(harmGain);
    harmGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.oscMain.start();
    this.oscSub.start();
    this.oscHarmonic.start();

    // Filtered noise for tyre scrub / screech
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1450;
    screechFilter.Q.value = 4.5;

    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;

    noiseSource.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    noiseSource.start();

    // Kerb rumble oscillator
    const kerbOsc = ctx.createOscillator();
    kerbOsc.type = 'square';
    kerbOsc.frequency.value = 34;
    const kerbFilter = ctx.createBiquadFilter();
    kerbFilter.type = 'lowpass';
    kerbFilter.frequency.value = 140;
    this.kerbGain = ctx.createGain();
    this.kerbGain.gain.value = 0;
    kerbOsc.connect(kerbFilter);
    kerbFilter.connect(this.kerbGain);
    this.kerbGain.connect(this.masterGain);
    kerbOsc.start();

    // F1 Pit-Wall Encrypted RF Radio Carrier Bed (warm bandlimited static during transmissions)
    const radioNoiseSource = ctx.createBufferSource();
    radioNoiseSource.buffer = noiseBuffer;
    radioNoiseSource.loop = true;
    const radioBandpass = ctx.createBiquadFilter();
    radioBandpass.type = 'bandpass';
    radioBandpass.frequency.value = 1480;
    radioBandpass.Q.value = 1.4;
    this.radioStaticGain = ctx.createGain();
    this.radioStaticGain.gain.value = 0;
    radioNoiseSource.connect(radioBandpass);
    radioBandpass.connect(this.radioStaticGain);
    this.radioStaticGain.connect(this.masterGain);
    radioNoiseSource.start();

    this.bindSpeechVoices();
    this.initialized = true;
  }

  private bindSpeechVoices() {
    if (this.voicesBound || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.voicesBound = true;
    const refresh = () => {
      this.cachedBestVoice = this.pickNaturalBritishEngineerVoice();
    };
    refresh();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    } catch {
      // Ignore environments without voiceschanged support
    }
  }

  private pickNaturalBritishEngineerVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -Infinity;

    for (const v of voices) {
      if (!/^en/i.test(v.lang)) continue;
      const name = v.name.toLowerCase();
      const lang = v.lang.toLowerCase();

      // Skip harsh robotic CLI speech synthesizers so pit radio never sounds like a robot
      if (/(espeak|mbrola|festival|speech-dispatcher|flite|sam|robot)/i.test(name)) {
        continue;
      }

      let score = 0;
      const isNaturalNeural = /(natural|neural|enhanced|premium|google uk english male|daniel|oliver|arthur|george|ryan|malcolm|alex)/i.test(name);

      if (isNaturalNeural) score += 90;
      if (lang.startsWith('en-gb') || lang.startsWith('en_gb')) score += 45;
      else if (lang.startsWith('en-au') || lang.startsWith('en-ie')) score += 20;

      if (/male|daniel|oliver|arthur|george|ryan|alex|malcolm/i.test(name)) {
        score += 24;
      }
      if (/female|hazel|serena|kate|libby|sonia|samantha|victoria|karen/i.test(name)) {
        score -= 10;
      }
      if (v.localService) score += 12;

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  private setRadioCarrier(active: boolean, durationGuardMs = 4500) {
    if (this.radioStaticTimer !== null) {
      window.clearTimeout(this.radioStaticTimer);
      this.radioStaticTimer = null;
    }
    if (!this.ctx || !this.radioStaticGain) return;
    const now = this.ctx.currentTime;
    if (active && !this.muted) {
      // Brief opening RF squelch burst + subtle carrier bed
      this.radioStaticGain.gain.cancelScheduledValues(now);
      this.radioStaticGain.gain.setValueAtTime(0.085, now);
      this.radioStaticGain.gain.exponentialRampToValueAtTime(0.018, now + 0.065);
      this.radioStaticTimer = window.setTimeout(() => {
        this.setRadioCarrier(false);
      }, durationGuardMs);
    } else {
      this.radioStaticGain.gain.setTargetAtTime(0, now, 0.025);
    }
  }

  public updateEngine(params: {
    active: boolean;
    rpm: number;
    throttle: number;
    lateralSlip: number;
    onKerb: boolean;
    speedMs: number;
  }) {
    if (!this.initialized || !this.ctx || !this.oscMain || !this.oscSub || !this.oscHarmonic || !this.engineFilter || !this.engineGain || !this.screechGain || !this.kerbGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (!params.active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.kerbGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    // V6 hybrid firing frequency mapped smoothly from 4200 to 13200 RPM
    const baseFreq = 65 + (params.rpm / 13200) * 265;
    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.03);

    const filterFreq = 380 + (params.rpm / 13200) * 1900 + params.throttle * 750;
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.04);

    const engVol = 0.14 + params.throttle * 0.14;
    this.engineGain.gain.setTargetAtTime(engVol, now, 0.04);

    const slipVol = Math.max(0, (params.lateralSlip - 0.35) * 0.18) * Math.min(1, params.speedMs / 18);
    this.screechGain.gain.setTargetAtTime(Math.min(0.22, slipVol), now, 0.05);

    const kerbVol = params.onKerb && params.speedMs > 10 ? 0.16 : 0;
    this.kerbGain.gain.setTargetAtTime(kerbVol, now, 0.03);
  }

  public playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.2) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCountdownLight(lightsOut = false) {
    if (lightsOut) {
      this.playTone(880, 0.32, 'triangle', 0.28);
    } else {
      this.playTone(440, 0.14, 'sine', 0.2);
    }
  }

  public playGearShift() {
    this.playTone(135, 0.055, 'triangle', 0.11);
  }

  public playCollision(intensity = 0.5) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    this.playTone(72, 0.18 + clamped * 0.12, 'sawtooth', 0.14 + clamped * 0.24);
    this.playTone(44, 0.24 + clamped * 0.14, 'triangle', 0.16 + clamped * 0.22);
    if (clamped > 0.35) {
      setTimeout(() => this.playTone(118, 0.1, 'square', clamped * 0.12), 28);
    }
  }

  public playFinishFanfare() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.28, 'triangle', 0.22), idx * 110);
    });
  }

  public playPitWheelGun() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(740, 0.06, 'sawtooth', 0.14);
    setTimeout(() => this.playTone(960, 0.08, 'sawtooth', 0.14), 65);
  }

  public playPitRelease() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(660, 0.1, 'sine', 0.2);
    setTimeout(() => this.playTone(990, 0.18, 'sine', 0.24), 100);
  }

  public playCameraShutter() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Crisp twin mechanical DSLR shutter blade clicks (high-passed white noise bursts)
    for (const offset of [0, 0.055]) {
      const len = Math.floor(ctx.sampleRate * 0.032);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(offset === 0 ? 0.42 : 0.3, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.032);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset);
    }
  }

  public playCrowdCheer(durationSec = 3.8) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(780, now);
    bp.frequency.linearRampToValueAtTime(1120, now + durationSec * 0.35);
    bp.frequency.linearRampToValueAtTime(690, now + durationSec);
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.35);
    g.gain.setValueAtTime(0.22, now + durationSec * 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playFireworkBurst() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.playTone(92, 0.16, 'triangle', 0.18);
    const len = Math.floor(ctx.sampleRate * 0.36);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const crackle = Math.random() > 0.88 ? 1.8 : 0.55;
      data[i] = (Math.random() * 2 - 1) * crackle * Math.exp(-i / (len * 0.34));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now + 0.03);
  }

  public playChampagnePop() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Cork pop thump + upward chirp + pressurized fizz spray
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
    oscGain.gain.setValueAtTime(0.32, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);

    const len = Math.floor(ctx.sampleRate * 1.15);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.52));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.24, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.18);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now + 0.04);
  }

  public playRadioChirp(opening = true) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (opening) {
      // Iconic F1 Pit-Wall telemetry double-pip + RF squelch click
      this.playTone(1320, 0.036, 'sine', 0.14);
      setTimeout(() => this.playTone(1760, 0.044, 'sine', 0.16), 42);
      this.setRadioCarrier(true);
    } else {
      // Closing PTT release squelch tail
      this.setRadioCarrier(false);
      this.playTone(940, 0.034, 'sine', 0.10);
    }
  }

  /**
   * GP Pit-Wall Race Engineer Radio (Web Audio telemetry squelch + natural British voice when available).
   * Avoids harsh robotic OS synths (eSpeak/Flite) by falling back cleanly to authentic RF cue pips.
   */
  public speakEngineer(
    category: string,
    text: string,
    options?: { urgent?: boolean; cooldownSec?: number }
  ): boolean {
    const nowMs = performance.now();
    const cooldownMs = (options?.cooldownSec ?? 12) * 1000;
    const prevCatMs = this.engineerCooldowns.get(category) ?? -Infinity;
    if (nowMs - prevCatMs < cooldownMs) return false;
    if (!options?.urgent && nowMs - this.lastVoiceStartMs < 3200) return false;

    this.engineerCooldowns.set(category, nowMs);
    this.lastVoiceStartMs = nowMs;

    if (this.muted) return true;

    this.playRadioChirp(true);

    const voice = this.cachedBestVoice ?? this.pickNaturalBritishEngineerVoice();
    if (!voice) {
      // No natural voice installed on this OS — play clean pit-wall alert tone instead of a robotic synth
      if (options?.urgent) {
        setTimeout(() => this.playTone(1540, 0.06, 'triangle', 0.15), 110);
      }
      setTimeout(() => this.playRadioChirp(false), 320);
      return true;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        if (options?.urgent) {
          synth.cancel();
        } else if (synth.speaking) {
          return true;
        }

        const utter = new SpeechSynthesisUtterance(text);
        utter.voice = voice;
        utter.lang = voice.lang || 'en-GB';
        utter.rate = 1.01;
        utter.pitch = 0.97;
        utter.volume = 0.96;
        utter.onend = () => {
          this.playRadioChirp(false);
        };
        utter.onerror = () => {
          this.setRadioCarrier(false);
        };
        setTimeout(() => {
          if (!this.muted) {
            synth.speak(utter);
          }
        }, 55);
      } catch {
        this.setRadioCarrier(false);
      }
    }
    return true;
  }

  public dispose() {
    this.stopSpeech();
    try {
      this.oscMain?.stop();
      this.oscSub?.stop();
      this.oscHarmonic?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
    this.ctx = null;
  }
}
