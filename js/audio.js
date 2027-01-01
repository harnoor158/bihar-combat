/* ============================================================================
   BIHAR KOMBAT — Audio Engine
   - Exact uploaded MP3 playback for Chotapandit & Ganesh Sir victory sequences
   - STRICT single-audio lock: stops/fades BGM & prevents overlapping/duplicate plays
   - Procedural Web Audio API SFX (punches, kicks, blocks, thunder, tornado, bells)
   - Soft looping desi dholak/arcade rhythm background music
   ============================================================================ */

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.85;
    this.bgmGain = null;
    this.bgmTimer = null;
    this.bgmRunning = false;
    this.bgmFadeFactor = 1;
    this.bgmStep = 0;

    // Preload exact uploaded victory audio elements
    this.victoryTracks = {
      ganeshsir: this._createVictoryAudio(window.BK_CONFIG.CHARACTERS.ganeshsir.victoryAudio),
      chotapandit: this._createVictoryAudio(window.BK_CONFIG.CHARACTERS.chotapandit.victoryAudio),
      laddoo: this._createVictoryAudio(window.BK_CONFIG.CHARACTERS.laddoo.victoryAudio)
    };

    this.activeVictoryChar = null;
    this.activeVictoryToken = null;
    this.onVictoryStateChange = null;
  }

  _createVictoryAudio(src) {
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.loop = false;
    audio.volume = this.muted ? 0 : this.volume;
    audio.addEventListener('ended', () => {
      if (this.activeVictoryChar && this.victoryTracks[this.activeVictoryChar] === audio) {
        if (this.onVictoryStateChange) this.onVictoryStateChange(false, this.activeVictoryChar);
      }
    });
    return audio;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.22;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.8;
        this.sfxGain.connect(this.masterGain);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    Object.values(this.victoryTracks).forEach(a => {
      a.muted = this.muted;
      a.volume = this.muted ? 0 : this.volume;
    });
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    Object.values(this.victoryTracks).forEach(a => {
      a.muted = this.muted;
      a.volume = this.muted ? 0 : this.volume;
    });
  }

  // ---- EXACT VICTORY AUDIO CONTROL ----
  stopVictoryAudio() {
    Object.values(this.victoryTracks).forEach(audio => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (_) {}
    });
    const prev = this.activeVictoryChar;
    this.activeVictoryChar = null;
    if (prev && this.onVictoryStateChange) {
      this.onVictoryStateChange(false, prev);
    }
  }

  resetVictoryLock() {
    this.activeVictoryToken = null;
    this.stopVictoryAudio();
  }

  /**
   * Plays ONLY the winning character's uploaded victory MP3.
   * matchToken guarantees it never triggers twice for the same match ending.
   * Pass forceReplay=true for the "Replay Victory" button.
   */
  playVictoryAudio(charId, matchToken, forceReplay = false) {
    if (!this.victoryTracks[charId]) return false;
    if (!forceReplay && matchToken && this.activeVictoryToken === matchToken) {
      return false; // Already played for this victory!
    }

    // Fade out & stop background music IMMEDIATELY before victory audio
    this.fadeOutBGM(0.18);
    // Stop BOTH victory tracks cleanly so they can NEVER overlap
    this.stopVictoryAudio();

    this.activeVictoryToken = matchToken || `manual_${Date.now()}`;
    this.activeVictoryChar = charId;

    const audio = this.victoryTracks[charId];
    audio.muted = this.muted;
    audio.volume = this.muted ? 0 : this.volume;
    audio.currentTime = 0;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (this.onVictoryStateChange) this.onVictoryStateChange(true, charId);
        })
        .catch(() => {
          // Autoplay safety fallback: mark state so replay button works instantly
          if (this.onVictoryStateChange) this.onVictoryStateChange(false, charId);
        });
    } else if (this.onVictoryStateChange) {
      this.onVictoryStateChange(true, charId);
    }
    return true;
  }

  isVictoryPlaying() {
    if (!this.activeVictoryChar) return false;
    const a = this.victoryTracks[this.activeVictoryChar];
    return a && !a.paused && !a.ended;
  }

  // ---- BACKGROUND DESI ARCADE GROOVE ----
  startBGM() {
    this.unlock();
    if (!this.ctx || !this.bgmGain) return;
    if (this.bgmRunning) {
      this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgmGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.25);
      return;
    }
    this.bgmRunning = true;
    this.bgmStep = 0;
    this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bgmGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.3);

    // 132 BPM desi dholak-inspired arcade groove (8-step bar)
    const stepMs = 114;
    // Scale: Bhairav / folk pentatonic vibe (D, Eb, F#, G, A, Bb)
    const bassSeq = [73.42, 0, 73.42, 82.41, 98.0, 0, 82.41, 73.42, 73.42, 0, 110.0, 0, 98.0, 82.41, 73.42, 0];
    const leadSeq = [293.66, 0, 311.13, 369.99, 392.0, 0, 369.99, 311.13, 293.66, 369.99, 440.0, 0, 392.0, 369.99, 311.13, 0];

    this.bgmTimer = setInterval(() => {
      if (!this.bgmRunning || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const i = this.bgmStep % 16;

      // Dholak bass "Dha/Ge"
      if (i === 0 || i === 3 || i === 6 || i === 8 || i === 11 || i === 14) {
        this._tone(i % 8 === 0 ? 115 : 95, 52, 0.13, 'triangle', 0.36, this.bgmGain, t);
      }
      // Dholak treble "Na/Tin"
      if (i === 2 || i === 4 || i === 7 || i === 10 || i === 12 || i === 15) {
        this._noiseBurst(0.045, 2200, 0.08, this.bgmGain, t);
      }
      // Driving arcade bassline
      if (bassSeq[i] > 0) {
        this._tone(bassSeq[i], bassSeq[i] * 0.98, 0.14, 'sawtooth', 0.10, this.bgmGain, t, 480);
      }
      // Subtle shehnai/synth riff
      if (leadSeq[i] > 0 && (Math.floor(this.bgmStep / 16) % 2 === 1)) {
        this._tone(leadSeq[i], leadSeq[i], 0.11, 'square', 0.032, this.bgmGain, t, 1400);
      }

      this.bgmStep++;
    }, stepMs);
  }

  fadeOutBGM(duration = 0.25) {
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgmGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, duration * 0.35);
    }
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmRunning = false;
  }

  // ---- PROCEDURAL COMBAT SFX ----
  _tone(freqStart, freqEnd, dur, type, vol, dest, startTime, filterFreq) {
    if (!this.ctx || !dest) return;
    const t = startTime !== undefined ? startTime : this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, filterFreq, vol, dest, startTime) {
    if (!this.ctx || !dest) return;
    const t = startTime !== undefined ? startTime : this.ctx.currentTime;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 1200, t);
    filter.Q.setValueAtTime(1.1, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playWhoosh(heavy = false) {
    this.unlock();
    if (!this.ctx) return;
    this._noiseBurst(heavy ? 0.16 : 0.09, heavy ? 520 : 950, heavy ? 0.22 : 0.14, this.sfxGain);
    this._tone(heavy ? 240 : 420, heavy ? 90 : 190, heavy ? 0.14 : 0.08, 'sine', 0.08, this.sfxGain);
  }

  playHit(heavy = false) {
    this.unlock();
    if (!this.ctx) return;
    // Punchy arcade thud + crisp slap crack
    this._tone(heavy ? 185 : 240, 42, heavy ? 0.22 : 0.13, 'triangle', heavy ? 0.6 : 0.42, this.sfxGain);
    this._noiseBurst(heavy ? 0.12 : 0.07, heavy ? 1100 : 1700, heavy ? 0.45 : 0.3, this.sfxGain);
    if (heavy) {
      this._tone(360, 110, 0.11, 'square', 0.18, this.sfxGain, undefined, 900);
    }
  }

  playBlock() {
    this.unlock();
    if (!this.ctx) return;
    this._tone(680, 320, 0.09, 'square', 0.18, this.sfxGain, undefined, 1600);
    this._tone(1050, 740, 0.08, 'triangle', 0.14, this.sfxGain);
    this._noiseBurst(0.05, 2400, 0.15, this.sfxGain);
  }

  playJump() {
    this.unlock();
    if (!this.ctx) return;
    this._tone(180, 440, 0.13, 'sine', 0.16, this.sfxGain);
  }

  playDodge() {
    this.unlock();
    if (!this.ctx) return;
    this._noiseBurst(0.14, 1500, 0.22, this.sfxGain);
    this._tone(520, 160, 0.12, 'triangle', 0.12, this.sfxGain);
  }

  playSpecial(type) {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (type === 'thunder') {
      // Dramatic lightning crack
      this._noiseBurst(0.38, 900, 0.52, this.sfxGain, t);
      this._noiseBurst(0.18, 2800, 0.38, this.sfxGain, t);
      this._tone(140, 34, 0.45, 'sawtooth', 0.38, this.sfxGain, t, 420);
    } else if (type === 'tornado') {
      // Swirling wind gust
      this._noiseBurst(0.55, 620, 0.36, this.sfxGain, t);
      this._tone(210, 560, 0.26, 'sine', 0.18, this.sfxGain, t);
      this._tone(560, 180, 0.28, 'sine', 0.16, this.sfxGain, t + 0.24);
    } else if (type === 'ultimate') {
      // Huge cinema boom + rising power charge
      this._tone(120, 32, 0.65, 'sawtooth', 0.48, this.sfxGain, t, 500);
      this._tone(220, 880, 0.35, 'triangle', 0.26, this.sfxGain, t);
      this._noiseBurst(0.32, 1200, 0.42, this.sfxGain, t + 0.08);
      this._tone(523.25, 1046.5, 0.25, 'square', 0.14, this.sfxGain, t + 0.18, 1800);
    } else {
      // Signature punch / rapid flurry activation
      this._tone(340, 90, 0.22, 'sawtooth', 0.28, this.sfxGain, t, 1000);
      this._noiseBurst(0.16, 1400, 0.28, this.sfxGain, t);
    }
  }

  playRoundGong() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(196, 192, 0.9, 'triangle', 0.42, this.sfxGain, t);
    this._tone(392, 384, 0.65, 'sine', 0.24, this.sfxGain, t);
    this._tone(587, 570, 0.45, 'sine', 0.12, this.sfxGain, t);
  }

  playKO() {
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(150, 35, 0.72, 'sawtooth', 0.5, this.sfxGain, t, 460);
    this._noiseBurst(0.35, 780, 0.45, this.sfxGain, t);
    this._tone(440, 220, 0.45, 'square', 0.14, this.sfxGain, t + 0.1, 1000);
  }

  playUI() {
    this.unlock();
    if (!this.ctx) return;
    this._tone(620, 880, 0.06, 'triangle', 0.14, this.sfxGain);
  }
}

window.BK_AUDIO = new AudioEngine();
