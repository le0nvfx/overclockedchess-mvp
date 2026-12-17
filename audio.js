// Retro 16-bit Pixel Audio Engine (Web Audio API, zero external files)
class PixelAudio {
  constructor() {
    this.ctx = null;
    this.musicEnabled = localStorage.getItem("occ_music") !== "off";
    this.sfxEnabled = localStorage.getItem("occ_sfx") !== "off";
    this.christmasMode = localStorage.getItem("occ_christmas") === "on";
    this.musicTimer = null;
    this.stepIndex = 0;
    this.unlocked = false;
    this.musicMaster = null;
    this.sfxMaster = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicMaster = this.ctx.createGain();
      this.musicMaster.gain.value = this.musicEnabled ? 0.14 : 0;
      this.musicMaster.connect(this.ctx.destination);

      this.sfxMaster = this.ctx.createGain();
      this.sfxMaster.gain.value = this.sfxEnabled ? 0.24 : 0;
      this.sfxMaster.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.unlocked = true;
    if (this.musicEnabled && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    localStorage.setItem("occ_music", enabled ? "on" : "off");
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(enabled ? 0.14 : 0, this.ctx.currentTime, 0.05);
    }
    if (enabled && this.unlocked && !this.musicTimer) {
      this.startMusicLoop();
    } else if (!enabled && this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    localStorage.setItem("occ_sfx", enabled ? "on" : "off");
    if (this.sfxMaster && this.ctx) {
      this.sfxMaster.gain.setTargetAtTime(enabled ? 0.24 : 0, this.ctx.currentTime, 0.03);
    }
  }

  setChristmasMode(enabled) {
    this.christmasMode = enabled;
    this.stepIndex = 0;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
      if (this.musicEnabled && this.unlocked) {
        this.startMusicLoop();
      }
    }
  }

  playTone(freq, duration, type, volume, targetBus, delay = 0, slideTo = null) {
    if (!this.ctx || !targetBus || !freq) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(targetBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, volume, highpassFreq = 800, delay = 0) {
    if (!this.ctx || !this.sfxMaster || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = highpassFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxMaster);
    noise.start(now);
  }

  startMusicLoop() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    // Cozy winter music-box loop (D major / B minor)
    const normalLead = [
      587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 659.25,
      587.33, 0, 493.88, 587.33, 659.25, 0, 0, 0,
      739.99, 0, 880.0, 987.77, 1174.66, 0, 987.77, 880.0,
      739.99, 659.25, 587.33, 0, 659.25, 0, 587.33, 0
    ];
    const normalBass = [
      146.83, 0, 0, 0, 220.0, 0, 0, 0,
      123.47, 0, 0, 0, 164.81, 0, 0, 0,
      196.0, 0, 0, 0, 146.83, 0, 0, 0,
      164.81, 0, 220.0, 0, 146.83, 0, 0, 0
    ];

    // Festive Christmas music-box loop (bright cheerful winter chime melody in G major)
    const xmasLead = [
      659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0,
      659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0,
      698.46, 698.46, 698.46, 698.46, 698.46, 659.25, 659.25, 659.25,
      659.25, 587.33, 587.33, 659.25, 587.33, 0, 783.99, 0
    ];
    const xmasBass = [
      130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
      130.81, 0, 196.0, 0, 130.81, 0, 164.81, 0,
      174.61, 0, 220.0, 0, 130.81, 0, 196.0, 0,
      146.83, 0, 196.0, 0, 196.0, 0, 146.83, 0
    ];

    const stepMs = this.christmasMode ? 245 : 310;
    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const lead = this.christmasMode ? xmasLead : normalLead;
      const bass = this.christmasMode ? xmasBass : normalBass;
      const idx = this.stepIndex % lead.length;
      const leadFreq = lead[idx];
      const bassFreq = bass[idx];

      if (leadFreq > 0) {
        this.playTone(leadFreq, 0.28, "triangle", 0.34, this.musicMaster);
        // Gentle bell harmonic shimmer
        this.playTone(leadFreq * 2, 0.14, "sine", this.christmasMode ? 0.14 : 0.08, this.musicMaster, 0.01);
      }
      if (bassFreq > 0) {
        this.playTone(bassFreq, 0.45, "triangle", 0.32, this.musicMaster);
      }
      if (this.christmasMode && idx % 4 === 2) {
        // Subtle sleigh-bell high sparkle
        this.playTone(2637, 0.05, "sine", 0.05, this.musicMaster);
        this.playTone(3136, 0.05, "sine", 0.04, this.musicMaster, 0.02);
      }
      this.stepIndex++;
    }, stepMs);
  }

  playClick() {
    if (!this.sfxEnabled) return;
    this.playTone(520, 0.05, "square", 0.18, this.sfxMaster, 0, 340);
  }

  playSelect() {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.06, "triangle", 0.25, this.sfxMaster, 0, 620);
  }

  playMove() {
    if (!this.sfxEnabled) return;
    this.playTone(210, 0.07, "triangle", 0.45, this.sfxMaster, 0, 115);
    this.playNoise(0.045, 0.22, 900);
  }

  playBotMove() {
    if (!this.sfxEnabled) return;
    this.playTone(175, 0.08, "triangle", 0.45, this.sfxMaster, 0, 95);
    this.playNoise(0.05, 0.24, 700);
  }

  playCapture() {
    if (!this.sfxEnabled) return;
    this.playTone(190, 0.13, "sawtooth", 0.32, this.sfxMaster, 0, 70);
    this.playTone(320, 0.09, "square", 0.2, this.sfxMaster, 0.02, 130);
    this.playNoise(0.11, 0.45, 1100);
  }

  playCastle() {
    if (!this.sfxEnabled) return;
    this.playMove();
    setTimeout(() => this.playMove(), 110);
  }

  playCheck() {
    if (!this.sfxEnabled) return;
    this.playTone(587.33, 0.11, "square", 0.28, this.sfxMaster, 0);
    this.playTone(880.0, 0.22, "square", 0.3, this.sfxMaster, 0.1);
  }

  playPromotion() {
    if (!this.sfxEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.16, "square", 0.22, this.sfxMaster, i * 0.075);
    });
  }

  playPowerUpSpawn() {
    if (!this.sfxEnabled) return;
    [784, 988, 1175].forEach((f, i) => {
      this.playTone(f, 0.12, "sine", 0.22, this.sfxMaster, i * 0.06);
    });
  }

  playPowerUpCollect() {
    if (!this.sfxEnabled) return;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.playTone(f, 0.11, "triangle", 0.3, this.sfxMaster, i * 0.055);
    });
  }

  playPowerUpActivate() {
    if (!this.sfxEnabled) return;
    this.playTone(330, 0.14, "sawtooth", 0.22, this.sfxMaster, 0, 660);
    this.playTone(660, 0.24, "square", 0.22, this.sfxMaster, 0.1, 990);
  }

  playShieldBlock() {
    if (!this.sfxEnabled) return;
    this.playTone(980, 0.18, "square", 0.26, this.sfxMaster, 0, 620);
    this.playTone(1480, 0.22, "triangle", 0.28, this.sfxMaster, 0.03, 920);
    this.playNoise(0.08, 0.25, 2200);
  }

  playCutsceneIntro() {
    if (!this.sfxEnabled) return;
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this.playTone(f, 0.14, "triangle", 0.25, this.sfxMaster, i * 0.07);
    });
  }

  playToggleChristmas(on) {
    if (!this.sfxEnabled) return;
    const notes = on ? [659.25, 783.99, 1046.5, 1318.5] : [659.25, 523.25, 392];
    notes.forEach((f, i) => {
      this.playTone(f, 0.14, "sine", 0.28, this.sfxMaster, i * 0.06);
    });
  }

  playEndFanfare(result) {
    if (!this.sfxEnabled) return;
    if (result === "win") {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.playTone(f, 0.24, "triangle", 0.34, this.sfxMaster, i * 0.09);
        this.playTone(f * 0.5, 0.24, "square", 0.12, this.sfxMaster, i * 0.09);
      });
    } else if (result === "lose") {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        this.playTone(f, 0.28, "sawtooth", 0.22, this.sfxMaster, i * 0.13);
      });
    } else {
      // Calm balanced twilight draw chord
      [440, 523.25, 659.25, 587.33].forEach((f, i) => {
        this.playTone(f, 0.35, "triangle", 0.26, this.sfxMaster, i * 0.11);
      });
    }
  }
}

window.pixelAudio = new PixelAudio();
