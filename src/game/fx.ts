import type {
  AnimationCommand,
  DropAnimationCommand,
  LandingAnimationCommand,
  MatchAnimationCommand,
  Particle,
  Popup,
  Shockwave,
  Trail,
  VisualBubble,
} from "./types"

const PARTICLE_CAPACITY = 320
const TRAIL_CAPACITY = 28
const POPUP_CAPACITY = 12

export interface BoardShift {
  t: number
  duration: number
}

function swapRemove<T>(active: T[], index: number): T {
  const removed = active[index]
  const last = active.pop()!
  if (index < active.length) active[index] = last
  return removed
}

export class Fx {
  readonly commands: AnimationCommand[] = []
  readonly parts: Particle[] = []
  readonly trails: Trail[] = []
  readonly popups: Popup[] = []
  readonly shockwaves: Shockwave[] = []
  private readonly partFree: Particle[] = []
  private readonly trailFree: Trail[] = []
  private readonly popupFree: Popup[] = []
  private readonly shockwaveFree: Shockwave[] = []
  private readonly boardShiftState: BoardShift = { t: 0, duration: 0.22 }
  private nextCommandId = 1
  commandEpoch = 0

  readonly comboA = { v: 0, alpha: 0, scale: 1, x: 0, y: 0 }
  boardShift: BoardShift | null = null
  shakeT = 0
  shakeIntensity = 14
  csx = 0
  csy = 0
  pulse = 0

  constructor() {
    for (let i = 0; i < PARTICLE_CAPACITY; i++)
      this.partFree.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        color: "#ffffff",
        alpha: 0,
        r: 0,
        life: 0,
        max: 0,
      })
    for (let i = 0; i < TRAIL_CAPACITY; i++)
      this.trailFree.push({
        x: 0,
        y: 0,
        color: "#ffffff",
        alpha: 0,
        life: 0,
      })
    for (let i = 0; i < POPUP_CAPACITY; i++)
      this.popupFree.push({
        x: 0,
        y: 0,
        text: "",
        alpha: 0,
        vy: 0,
        big: false,
        color: "#ffffff",
      })
    for (let i = 0; i < 8; i++)
      this.shockwaveFree.push({
        x: 0,
        y: 0,
        radius: 0,
        maxRadius: 100,
        life: 0,
        maxLife: 0.35,
        color: "#FF9418",
        alpha: 0,
      })
  }

  clear() {
    this.commands.length = 0
    this.commandEpoch++
    while (this.parts.length) this.partFree.push(this.parts.pop()!)
    while (this.trails.length) this.trailFree.push(this.trails.pop()!)
    while (this.popups.length) this.popupFree.push(this.popups.pop()!)
    while (this.shockwaves.length)
      this.shockwaveFree.push(this.shockwaves.pop()!)
    this.comboA.v = 0
    this.comboA.alpha = 0
    this.comboA.scale = 1
    this.comboA.x = 0
    this.comboA.y = 0
    this.boardShift = null
    this.shakeT = 0
    this.shakeIntensity = 14
    this.csx = 0
    this.csy = 0
    this.pulse = 0
  }

  private pushCommand<T extends AnimationCommand,>(command: T): T {
    this.commands.push(command)
    return command
  }

  releaseCommand(commandId: number) {
    const index = this.commands.findIndex((command) => command.id === commandId)
    if (index >= 0) swapRemove(this.commands, index)
  }

  queueLanding(
    actionId: number,
    bubble: VisualBubble,
    duration = 0.2,
  ): LandingAnimationCommand {
    return this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "landing",
      bubble,
      delay: 0,
      duration,
    })
  }

  queueMatch(
    actionId: number,
    members: VisualBubble[],
    originX: number,
    originY: number,
    duration = 0.16,
  ): MatchAnimationCommand {
    return this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "match",
      members,
      originX,
      originY,
      delay: 0,
      duration,
    })
  }

  queueDrop(
    actionId: number,
    groupId: number,
    members: VisualBubble[],
    originX: number,
    originY: number,
    targetY: number,
    rotation: number,
    delay: number,
    duration = 0.58,
    pointsPerBubble?: number,
  ): DropAnimationCommand {
    return this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "drop",
      groupId,
      members,
      originX,
      originY,
      targetY,
      rotation,
      delay,
      duration,
      pointsPerBubble,
    })
  }

  private acquireParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    alpha: number,
    r: number,
    max: number,
  ) {
    const p = this.partFree.pop()
    if (!p) return
    p.x = x
    p.y = y
    p.vx = vx
    p.vy = vy
    p.color = color
    p.alpha = alpha
    p.r = r
    p.life = 0
    p.max = max
    this.parts.push(p)
  }

  step(dt: number) {
    if (this.shakeT > 0) {
      this.shakeT -= dt
      const ratio = Math.min(1, this.shakeT / 0.35)
      const currentIntensity = ratio * this.shakeIntensity
      this.csx = (Math.random() - 0.5) * 2 * currentIntensity
      this.csy = (Math.random() - 0.5) * 2 * currentIntensity
    } else {
      this.csx = 0
      this.csy = 0
      this.shakeIntensity = 14
    }
    this.pulse += dt * 2.8
    if (this.comboA.alpha > 0) {
      this.comboA.alpha -= dt * 1.4
      this.comboA.scale = Math.max(1, this.comboA.scale - dt * 4)
      this.comboA.y -= dt * 18
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]
      sw.life += dt
      const progress = sw.life / sw.maxLife
      if (progress >= 1) {
        this.shockwaveFree.push(swapRemove(this.shockwaves, i))
      } else {
        const ease = 1 - Math.pow(1 - progress, 3)
        sw.radius = sw.maxRadius * ease
        sw.alpha = Math.max(0, 1 - progress)
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]
      p.life += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 260 * dt
      p.alpha = Math.max(0, 1 - p.life / p.max)
      if (p.alpha <= 0) this.partFree.push(swapRemove(this.parts, i))
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const trail = this.trails[i]
      trail.life += dt
      trail.alpha = Math.max(0, 1 - trail.life / 0.16)
      if (trail.alpha <= 0) this.trailFree.push(swapRemove(this.trails, i))
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const popup = this.popups[i]
      popup.y += popup.vy * dt
      popup.alpha = Math.max(0, popup.alpha - dt * (popup.big ? 1 : 1.3))
      if (popup.alpha <= 0) this.popupFree.push(swapRemove(this.popups, i))
    }
    if (this.boardShift)
      this.boardShift.t = Math.min(
        1,
        this.boardShift.t + dt / this.boardShift.duration,
      )
  }

  shake(dur: number, intensity = 14) {
    this.shakeT = Math.max(this.shakeT, dur)
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
  }

  spawnShockwave(
    x: number,
    y: number,
    maxRadius = 150,
    duration = 0.4,
    color = "#FF9418",
  ) {
    let sw = this.shockwaveFree.pop()
    if (!sw) sw = swapRemove(this.shockwaves, 0)
    sw.x = x
    sw.y = y
    sw.radius = 8
    sw.maxRadius = maxRadius
    sw.life = 0
    sw.maxLife = duration
    sw.color = color
    sw.alpha = 1
    this.shockwaves.push(sw)
  }

  /** Spawns a massive, high-impact arcade bomb explosion with shockwaves, fiery shrapnel, and heavy shake. */
  spawnBombExplosion(actionId: number, x: number, y: number) {
    this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "impact",
      x,
      y,
      color: "#FF5400",
      delay: 0,
      duration: 0.12,
    })

    // Heavy concussive screen shake
    this.shake(0.6, 26)

    // Expanding shockwave rings (outer blast wave + bright inner wave)
    this.spawnShockwave(x, y, 175, 0.45, "#FF6B00")
    this.spawnShockwave(x, y, 110, 0.3, "#FFE04B")

    // Fiery blast particle burst
    const blastColors = [
      "#FFFFFF", // white-hot center
      "#FFF176", // electric gold spark
      "#FFD54F", // bright yellow
      "#FF9418", // fiery orange
      "#FF3D00", // blast red
      "#D00000", // crimson ember
      "#666666", // smoke puff
    ]

    for (let i = 0; i < 50; i++) {
      const a = (Math.PI * 2 * i) / 50 + (Math.random() - 0.5) * 0.4
      const speed = 90 + Math.random() * 400
      const color = blastColors[Math.floor(Math.random() * blastColors.length)]
      const radius = 3 + Math.random() * 7
      const maxLife = 0.32 + Math.random() * 0.38
      this.acquireParticle(
        x,
        y,
        Math.cos(a) * speed,
        Math.sin(a) * speed - 30,
        color,
        1,
        radius,
        maxLife,
      )
    }

    // Huge concussive "BOOM!" popup
    this.spawnPopup(x, y - 28, "BOOM!", true, "#FF3D00")
  }

  spawnLightningBlast(actionId: number, rowY: number, leftX: number, rightX: number) {
    const centerX = (leftX + rightX) / 2
    this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "impact",
      x: centerX,
      y: rowY,
      color: "#00E5FF",
      delay: 0,
      duration: 0.15,
    })

    // Electric screen shake
    this.shake(0.4, 18)

    // Electric sparks across the entire row
    const electricColors = [
      "#FFFFFF",
      "#00E5FF",
      "#76FF03",
      "#FFFF00",
      "#E040FB",
    ]
    const count = 42
    for (let i = 0; i < count; i++) {
      const px = leftX + ((rightX - leftX) * i) / count + (Math.random() - 0.5) * 16
      const py = rowY + (Math.random() - 0.5) * 16
      const a = (Math.random() - 0.5) * Math.PI * 2
      const speed = 70 + Math.random() * 260
      const color = electricColors[Math.floor(Math.random() * electricColors.length)]
      this.acquireParticle(
        px,
        py,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        color,
        1,
        2.5 + Math.random() * 4,
        0.25 + Math.random() * 0.25,
      )
    }

    // Wide horizontal shockwave and electric popup
    this.spawnShockwave(centerX, rowY, 220, 0.35, "#00E5FF")
    this.spawnShockwave(centerX, rowY, 140, 0.25, "#FFFF00")
    this.spawnPopup(centerX, rowY - 24, "ZAP!", true, "#00E5FF")
  }

  startBoardShift(duration = 0.22) {
    this.boardShiftState.t = 0
    this.boardShiftState.duration = duration
    this.boardShift = this.boardShiftState
  }

  markCombo(v: number, x: number, y: number) {
    this.comboA.v = v
    this.comboA.alpha = 1
    this.comboA.scale = 1.8
    this.comboA.x = x
    this.comboA.y = y
  }

  spawnImpact(actionId: number, x: number, y: number, color: string) {
    const command = this.pushCommand({
      id: this.nextCommandId++,
      actionId,
      kind: "impact",
      x,
      y,
      color,
      delay: 0,
      duration: 0.09,
    })
    this.shake(0.065)
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 + Math.random() * 0.5
      const speed = 55 + Math.random() * 85
      this.acquireParticle(
        x,
        y,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        color,
        0.75,
        2 + Math.random() * 3,
        0.18 + Math.random() * 0.12,
      )
    }
    return command
  }

  addTrail(x: number, y: number, color: string) {
    let trail = this.trailFree.pop()
    if (!trail) trail = swapRemove(this.trails, 0)
    trail.x = x
    trail.y = y
    trail.color = color
    trail.alpha = 0.72
    trail.life = 0
    this.trails.push(trail)
  }

  spawnWallHit(x: number, y: number, color: string) {
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.8
      const speed = 45 + i * 12
      this.acquireParticle(
        x,
        y,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        color,
        0.9,
        2,
        0.12,
      )
    }
  }

  spawnPop(x: number, y: number, color: string) {
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2
      const speed = 70 + Math.random() * 140
      this.acquireParticle(
        x,
        y,
        Math.cos(a) * speed,
        Math.sin(a) * speed - 50,
        color,
        1,
        2 + Math.random() * 4.5,
        0.32 + Math.random() * 0.22,
      )
    }
  }

  spawnPopup(x: number, y: number, text: string, big: boolean, color: string) {
    const popup = this.popupFree.pop()
    if (!popup) return
    popup.x = x
    popup.y = y
    popup.text = text
    popup.alpha = 1
    popup.vy = big ? -38 : -58
    popup.big = big
    popup.color = color
    this.popups.push(popup)
  }
}
