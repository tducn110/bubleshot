/**
 * Procedural Web Audio synthesizer for Bubble Shooter.
 * Zero asset dependencies, instant load, works offline, supports SFX and ambient BGM.
 */

class SoundSystem {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private bgmGain: GainNode | null = null
  private sfxEnabled = true
  private bgmEnabled = true
  private parentMuted = false
  private bgmAudio: HTMLAudioElement | null = null
  private unlocked = false

  constructor() {
    if (typeof window !== "undefined") {
      const unlockHandler = () => this.unlock()
      window.addEventListener("pointerdown", unlockHandler, {
        once: true,
        passive: true,
      })
      window.addEventListener("touchstart", unlockHandler, {
        once: true,
        passive: true,
      })
      window.addEventListener("keydown", unlockHandler, {
        once: true,
        passive: true,
      })

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          if (this.ctx && this.ctx.state === "running") {
            this.ctx.suspend().catch(() => {})
          }
          this.bgmAudio?.pause()
        } else {
          if (this.unlocked && this.ctx && this.ctx.state === "suspended") {
            this.ctx.resume().catch(() => {})
          }
          if (this.unlocked && this.bgmEnabled && !this.parentMuted) {
            this.startBgm()
          }
        }
      })
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null
    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (AudioContextClass) {
        this.ctx = new AudioContextClass()
        this.masterGain = this.ctx.createGain()
        this.sfxGain = this.ctx.createGain()
        this.bgmGain = this.ctx.createGain()

        this.sfxGain.connect(this.masterGain)
        this.bgmGain.connect(this.masterGain)
        this.masterGain.connect(this.ctx.destination)

        this.updateGainLevels()
      }
    }
    if (
      this.ctx &&
      this.ctx.state === "suspended" &&
      this.unlocked &&
      typeof document !== "undefined" &&
      !document.hidden
    ) {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private updateGainLevels() {
    if (this.bgmAudio) {
      this.bgmAudio.muted = !this.bgmEnabled || this.parentMuted
      this.bgmAudio.volume = 0.2
    }
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.parentMuted ? 0 : 1, now)
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1 : 0, now)
    }
    if (this.bgmGain) {
      this.bgmGain.gain.setValueAtTime(this.bgmEnabled ? 1 : 0, now)
    }
  }

  /** Unlocks AudioContext on user interaction (pointerdown/click/touchstart) */
  unlock() {
    if (this.unlocked) return
    this.unlocked = true
    const ctx = this.ensureContext()
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {})
    }
    if (this.bgmEnabled && !this.parentMuted) {
      this.startBgm()
    }
  }

  setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled
    this.updateGainLevels()
  }

  setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled
    this.updateGainLevels()
    if (enabled && !this.parentMuted && this.unlocked) {
      this.startBgm()
    } else {
      this.stopBgm()
    }
  }

  setParentMuted(muted: boolean) {
    this.parentMuted = muted
    this.updateGainLevels()
    if (muted) {
      this.stopBgm()
    } else if (this.bgmEnabled && this.unlocked) {
      this.startBgm()
    }
  }

  private canPlaySfx(): boolean {
    return this.sfxEnabled && !this.parentMuted
  }

  private getSfxDestination(ctx: AudioContext): AudioNode {
    return this.sfxGain ?? ctx.destination
  }

  private getBgmDestination(ctx: AudioContext): AudioNode {
    return this.bgmGain ?? ctx.destination
  }

  /** Energetic bubble cannon shoot sound */
  playShoot() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "sine"
    osc.frequency.setValueAtTime(420, now)
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.12)

    gain.gain.setValueAtTime(0.18, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.15)
  }

  /** Subtle wooden wall bounce sound */
  playBounce() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "triangle"
    osc.frequency.setValueAtTime(320, now)
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.05)

    gain.gain.setValueAtTime(0.12, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.07)
  }

  /**
   * Musical bubble pop sound with rising pentatonic pitch per combo.
   * Gives the classic arcade gratification!
   */
  playPop(combo = 0) {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // Pentatonic scale starting at C5: C, D, E, G, A, C6, D6, E6...
    const notes = [
      523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51,
    ]
    const baseFreq = notes[Math.min(notes.length - 1, combo)]

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "sine"
    osc.frequency.setValueAtTime(baseFreq * 0.85, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08)

    gain.gain.setValueAtTime(0.24, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.13)
  }

  /** Falling floating bubbles drop sound */
  playDrop() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "sine"
    osc.frequency.setValueAtTime(280, now)
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.22)

    gain.gain.setValueAtTime(0.16, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.25)
  }

  /**
   * Authentic bubble bounce sfx when dropped bubbles bounce on the bounce line (bubbo-bubbo style).
   */
  playBubbleBounce(pitchScale = 1.0) {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    const baseFreq = (200 + Math.random() * 50) * pitchScale
    osc.type = "sine"
    osc.frequency.setValueAtTime(baseFreq * 0.85, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.035)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.95, now + 0.11)

    gain.gain.setValueAtTime(0.2, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.13)
  }

  /** Swap current and next bubbles */
  playSwap() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "triangle"
    osc.frequency.setValueAtTime(350, now)
    osc.frequency.exponentialRampToValueAtTime(550, now + 0.08)

    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)

    osc.connect(gain)
    gain.connect(this.getSfxDestination(ctx))

    osc.start(now)
    osc.stop(now + 0.11)
  }

  /** Power-up activation sparkling chord */
  playPowerUp() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const freqs = [440, 554.37, 659.25, 880]
    const now = ctx.currentTime

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "sine"
      osc.frequency.setValueAtTime(f, now + idx * 0.04)

      gain.gain.setValueAtTime(0.15, now + idx * 0.04)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.2)

      osc.connect(gain)
      gain.connect(this.getSfxDestination(ctx))

      osc.start(now + idx * 0.04)
      osc.stop(now + idx * 0.04 + 0.22)
    })
  }

  /** Victory fanfare on stage clear */
  playWin() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const chords = [
      { f: 523.25, t: 0 },
      { f: 659.25, t: 0.1 },
      { f: 783.99, t: 0.2 },
      { f: 1046.5, t: 0.35 },
    ]

    chords.forEach(({ f, t }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "triangle"
      osc.frequency.setValueAtTime(f, now + t)

      gain.gain.setValueAtTime(0.2, now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.35)

      osc.connect(gain)
      gain.connect(this.getSfxDestination(ctx))

      osc.start(now + t)
      osc.stop(now + t + 0.38)
    })
  }

  /** Game over descending sound */
  playLose() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const notes = [
      { f: 440, t: 0 },
      { f: 392, t: 0.15 },
      { f: 349.23, t: 0.3 },
      { f: 293.66, t: 0.45 },
    ]

    notes.forEach(({ f, t }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "sine"
      osc.frequency.setValueAtTime(f, now + t)

      gain.gain.setValueAtTime(0.18, now + t)
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.28)

      osc.connect(gain)
      gain.connect(this.getSfxDestination(ctx))

      osc.start(now + t)
      osc.stop(now + t + 0.3)
    })
  }

  /** Authentic powerful arcade bomb explosion sound with deep sub-bass thump and crunchy resonant blast wave. */
  playBomb() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const dest = this.getSfxDestination(ctx)

    // 1. Deep Sub-Bass Thump (subwoofer punch 85Hz -> 28Hz)
    const subOsc = ctx.createOscillator()
    const subGain = ctx.createGain()
    subOsc.type = "sine"
    subOsc.frequency.setValueAtTime(85, now)
    subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.4)
    subGain.gain.setValueAtTime(0.55, now)
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45)
    subOsc.connect(subGain)
    subGain.connect(dest)
    subOsc.start(now)
    subOsc.stop(now + 0.46)

    // 2. Mid Impact Body (sharp distorted crack 240Hz -> 45Hz)
    const midOsc = ctx.createOscillator()
    const midGain = ctx.createGain()
    midOsc.type = "sawtooth"
    midOsc.frequency.setValueAtTime(240, now)
    midOsc.frequency.exponentialRampToValueAtTime(45, now + 0.25)
    midGain.gain.setValueAtTime(0.35, now)
    midGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
    midOsc.connect(midGain)
    midGain.connect(dest)
    midOsc.start(now)
    midOsc.stop(now + 0.32)

    // 3. Concussive White Noise Blast (air shockwave & rumble)
    try {
      const bufferSize = Math.floor(ctx.sampleRate * 0.45)
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const output = noiseBuffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1
      }

      const whiteNoise = ctx.createBufferSource()
      whiteNoise.buffer = noiseBuffer

      const filter = ctx.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.setValueAtTime(1800, now)
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.42)
      filter.Q.setValueAtTime(4.0, now)

      const noiseGain = ctx.createGain()
      noiseGain.gain.setValueAtTime(0.48, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45)

      whiteNoise.connect(filter)
      filter.connect(noiseGain)
      noiseGain.connect(dest)

      whiteNoise.start(now)
      whiteNoise.stop(now + 0.46)
    } catch {
      // Audio buffer creation fallback
    }
  }

  playLightning() {
    if (!this.canPlaySfx()) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const dest = this.getSfxDestination(ctx)

    // 1. High-voltage electric arc chirp (1400Hz -> 160Hz)
    const arcOsc = ctx.createOscillator()
    const arcGain = ctx.createGain()
    arcOsc.type = "sawtooth"
    arcOsc.frequency.setValueAtTime(1400, now)
    arcOsc.frequency.exponentialRampToValueAtTime(160, now + 0.22)
    arcGain.gain.setValueAtTime(0.42, now)
    arcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28)
    arcOsc.connect(arcGain)
    arcGain.connect(dest)
    arcOsc.start(now)
    arcOsc.stop(now + 0.3)

    // 2. Sub bass punch (90Hz -> 32Hz)
    const subOsc = ctx.createOscillator()
    const subGain = ctx.createGain()
    subOsc.type = "sine"
    subOsc.frequency.setValueAtTime(90, now)
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.35)
    subGain.gain.setValueAtTime(0.5, now)
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38)
    subOsc.connect(subGain)
    subGain.connect(dest)
    subOsc.start(now)
    subOsc.stop(now + 0.4)

    // 3. Electric sizzle noise burst
    try {
      const bufferSize = Math.floor(ctx.sampleRate * 0.35)
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const output = noiseBuffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1
      }
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuffer

      const filter = ctx.createBiquadFilter()
      filter.type = "bandpass"
      filter.frequency.setValueAtTime(2800, now)
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.32)
      filter.Q.setValueAtTime(3.5, now)

      const noiseGain = ctx.createGain()
      noiseGain.gain.setValueAtTime(0.45, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35)

      noise.connect(filter)
      filter.connect(noiseGain)
      noiseGain.connect(dest)

      noise.start(now)
      noise.stop(now + 0.36)
    } catch {
      // Audio buffer creation fallback
    }
  }

  /** Relaxing PapaStudio lofi background music */
  startBgm() {
    if (!this.bgmEnabled || this.parentMuted) return
    if (typeof Audio === "undefined") return

    if (!this.bgmAudio) {
      this.bgmAudio = new Audio("/audio/BGMM_Lofi2.mp3")
      this.bgmAudio.loop = true
      this.bgmAudio.preload = "auto"
      this.bgmAudio.setAttribute("playsinline", "true")
    }
    this.bgmAudio.volume = 0.2
    this.bgmAudio.muted = false
    const promise = this.bgmAudio.play()
    if (promise !== undefined) {
      promise.catch(() => {
        // Will retry upon next user gesture via unlock()
      })
    }
  }

  stopBgm() {
    if (this.bgmAudio) {
      this.bgmAudio.pause()
    }
  }
}

export const gameAudio = new SoundSystem()
