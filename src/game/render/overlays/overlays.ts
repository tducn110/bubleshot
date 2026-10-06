import {
  Container,
  Graphics,
  NineSliceSprite,
  Rectangle,
  Sprite,
  Text,
  type Texture,
  type TextStyleFontWeight,
} from "pixi.js"
import type { GameView } from "../../types"
import type { BubbleShooterEngine } from "../../engine"
import type { GameTextures } from "../core/textures"
import { GameSettingsStore } from "../../settings"
import { LeaderboardOverlay } from "./leaderboardOverlay"
import { PauseOverlay } from "./pauseOverlay"
import { GAME_FONT_STACK } from "../core/typography"
import i18n from "../../../i18n"
import { LEADERBOARD_PALETTE } from "../core/colors"

function card(
  _t: GameTextures,
  w: number,
  h: number,
  _red?: boolean,
): Container {
  const root = new Container({ label: "DialogCard" })
  const fill = new Graphics({ label: "DialogCardFill" })
  fill
    .roundRect(-w / 2, -h / 2, w, h, 20)
    .fill({ color: LEADERBOARD_PALETTE.frame, alpha: 0.98 })
  const border = new Graphics({ label: "DialogCardBorder" })
  border
    .roundRect(-w / 2, -h / 2, w, h, 20)
    .stroke({ color: LEADERBOARD_PALETTE.border, alpha: 0.9, width: 1.5 })
  root.addChild(fill, border)
  return root
}

function title(text: string, size: number, color: string, y: number): Text {
  const t = new Text({
    text,
    style: {
      fontFamily: GAME_FONT_STACK,
      fontWeight: "800",
      fontSize: size,
      fill: color,
    },
    anchor: 0.5,
  })
  t.position.set(0, y)
  return t
}

function line(
  text: string,
  size: number,
  weight: number,
  fill: string,
  y: number,
): Text {
  const t = new Text({
    text,
    style: {
      fontFamily: GAME_FONT_STACK,
      fontWeight: weight as unknown as TextStyleFontWeight,
      fontSize: size,
      fill,
    },
    anchor: 0.5,
  })
  t.position.set(0, y)
  return t
}

function button(
  t: GameTextures,
  x: number,
  y: number,
  w: number,
  h: number,
  labelText: string,
  color: string,
  onTap: () => void,
  iconTexture?: Texture,
): Container {
  const c = new Container()
  const base = new NineSliceSprite({
    texture: t.pill,
    leftWidth: 18,
    rightWidth: 18,
    topHeight: 18,
    bottomHeight: 18,
    width: w,
    height: h,
    anchor: 0.5,
  })
  base.tint = color
  const top = new NineSliceSprite({
    texture: t.pillTop,
    leftWidth: 18,
    rightWidth: 18,
    topHeight: 18,
    bottomHeight: 18,
    width: Math.max(1, w - 4),
    height: Math.max(1, h / 2 - 2),
    anchor: 0.5,
    alpha: 0.18,
  })
  top.position.set(0, -h / 4)
  const isX2 = labelText.startsWith("2X")
  const txt = new Text({
    text: labelText,
    label: "ButtonText",
    style: {
      fontFamily: GAME_FONT_STACK,
      fontWeight: "800",
      fontSize: isX2 ? 15 : 12.5,
      fill: "#FFFFFF",
    },
    anchor: 0.5,
  })
  const icon = iconTexture
    ? new Sprite({ texture: iconTexture, anchor: 0.5, label: "ButtonIcon" })
    : null
  if (icon) {
    icon.width = 17
    icon.height = 17
    const gap = 6
    const totalW = icon.width + gap + txt.width
    icon.position.set(-totalW / 2 + icon.width / 2, 0)
    txt.position.set(-totalW / 2 + icon.width + gap + txt.width / 2, 0)
    c.addChild(base, top, icon, txt)
  } else {
    txt.position.set(0, 0)
    c.addChild(base, top, txt)
  }
  c.position.set(x, y)
  c.eventMode = "static"
  c.hitArea = new Rectangle(-w / 2, -h / 2, w, h)
  c.cursor = "pointer"
  c.on("pointertap", onTap)
  c.on("pointerover", () => {
    base.alpha = 0.88
  })
  c.on("pointerout", () => {
    base.alpha = 1
  })
  return c
}

export class OverlaysLayer {
  private root = new Container({
    label: "OverlaysLayer",
    sortableChildren: true,
  })
  private win: Container = new Container()
  private lose: Container = new Container()
  private readonly pauseOverlay: PauseOverlay
  private readonly leaderboard: LeaderboardOverlay
  private winScore: Text = new Text()
  private winRank: Text = new Text()
  private winTitle: Text = new Text()
  private winScoreLabel: Text = new Text()
  private winRetryBtn: Container | null = null
  private winNextBtn: Container | null = null
  private loseTitle: Text = new Text()
  private loseScoreLabel: Text = new Text()
  private loseScore: Text = new Text()
  private loseRetryBtn: Container | null = null
  private loseReviveBtn: Container | null = null
  private loseX2Btn: Container | null = null
  private winX2Btn: Container | null = null
  private winDim: Graphics | null = null
  private loseDim: Graphics | null = null
  private winCard: Container | null = null
  private loseCard: Container | null = null
  private winBox: Container | null = null
  private loseBox: Container | null = null
  private endOverlaysBuilt = false
  private lastWinScore = ""
  private lastRank = ""
  private lastLoseScore = ""
  private transitionPending = false
  private leaderboardPausedGame = false
  private leaderboardWasPaused = false

  constructor(
    parent: Container,
    textures: GameTextures,
    private engine: BubbleShooterEngine,
    settings: GameSettingsStore,
    consumePointerDown: () => void,
  ) {
    this.root.zIndex = 20
    parent.addChild(this.root)
    this.pauseOverlay = new PauseOverlay(
      this.root,
      textures,
      engine,
      settings,
      consumePointerDown,
    )
    this.leaderboard = new LeaderboardOverlay(
      this.root,
      textures,
      consumePointerDown,
      () => this.closeLeaderboard(),
    )
  }

  openLeaderboard() {
    if (this.leaderboard.isOpen) return
    this.leaderboardWasPaused = this.engine.phase === "PAUSED"
    this.leaderboardPausedGame = false
    if (!this.leaderboardWasPaused) {
      this.engine.togglePause()
      this.leaderboardPausedGame = this.engine.phase === "PAUSED"
    }
    this.pauseOverlay.setSuppressed(true)
    this.leaderboard.open()
  }

  closeLeaderboard() {
    if (!this.leaderboard.isOpen) return
    this.leaderboard.close()
    this.pauseOverlay.setSuppressed(false)
    if (this.leaderboardPausedGame && this.engine.phase === "PAUSED") {
      this.engine.resume()
    }
    this.leaderboardPausedGame = false
    this.leaderboardWasPaused = false
  }

  get leaderboardOpen() {
    return this.leaderboard.isOpen
  }

  dispose() {
    this.leaderboard.dispose()
  }

  private runTransition(_name: string, action: () => void): void {
    if (this.transitionPending) return
    this.transitionPending = true
    try {
      action()
    } finally {
      this.transitionPending = false
    }
  }

  relayout(v: GameView, t: GameTextures) {
    if (!this.endOverlaysBuilt) this.buildEndOverlays(t)
    const l = v.layout
    const cx = l.LW / 2
    const cy = l.LH / 2
    this.pauseOverlay.relayout(v)
    this.leaderboard.relayout(v)
    this.drawScrim(this.winDim, l.LW, l.LH)
    this.drawScrim(this.loseDim, l.LW, l.LH)
    this.winCard!.position.set(cx, cy)
    this.loseCard!.position.set(cx, cy)
    this.winBox!.position.set(cx, cy)
    this.loseBox!.position.set(cx, cy)
    this.win.hitArea = new Rectangle(0, 0, l.LW, l.LH)
    this.lose.hitArea = new Rectangle(0, 0, l.LW, l.LH)
  }

  private drawScrim(scrim: Graphics | null, width: number, height: number) {
    scrim
      ?.clear()
      .rect(0, 0, width, height)
      .fill({ color: LEADERBOARD_PALETTE.dark, alpha: 0.52 })
  }

  private setButtonText(btn: Container | null, text: string) {
    if (!btn) return
    const txt = btn.getChildByLabel("ButtonText") as Text | null
    if (!txt) return
    txt.text = text
    const isX2 = text.startsWith("2X")
    if (isX2) {
      txt.style.fontSize = 15
    }
    const icon = btn.getChildByLabel("ButtonIcon") as Sprite | null
    if (icon) {
      const gap = 6
      const totalW = icon.width + gap + txt.width
      icon.position.set(-totalW / 2 + icon.width / 2, 0)
      txt.position.set(-totalW / 2 + icon.width + gap + txt.width / 2, 0)
    } else {
      txt.position.set(0, 0)
    }
  }

  private buildEndOverlays(t: GameTextures) {
    this.win = new Container({ label: "WinOverlay" })
    this.winDim = new Graphics({ label: "WinScrim", eventMode: "none" })
    this.winCard = card(t, 296, 260, false)
    this.winBox = new Container({ label: "WinDialog" })

    const winScoreBg = new Graphics({ label: "WinScoreBg" })
    winScoreBg
      .roundRect(-124, -58, 248, 70, 12)
      .fill({ color: 0xf5edfd, alpha: 0.9 })
      .stroke({ color: LEADERBOARD_PALETTE.border, alpha: 0.45, width: 1 })

    this.winTitle = title(
      i18n.t("game.level_clear", "LEVEL CLEAR!"),
      24,
      LEADERBOARD_PALETTE.dark,
      -92,
    )
    this.winRank = line("RANK 0 / 3", 11, 800, LEADERBOARD_PALETTE.text, -42)
    this.winScoreLabel = line(
      i18n.t("game.score", "SCORE").toUpperCase(),
      11,
      700,
      LEADERBOARD_PALETTE.muted,
      -24,
    )
    this.winScore = line("0", 26, 800, LEADERBOARD_PALETTE.text, 2)

    this.winRetryBtn = button(
      t,
      -86,
      64,
      82,
      40,
      i18n.t("game.retry", "RETRY").toUpperCase(),
      "#5524bd",
      () => this.runTransition("retry_stage", () => this.engine.retry()),
    )
    this.winX2Btn = button(
      t,
      0,
      64,
      80,
      40,
      "2X",
      "#F59E0B",
      () => this.runTransition("double_score", () => this.engine.doubleScore()),
    )
    this.winNextBtn = button(
      t,
      86,
      64,
      82,
      40,
      i18n.t("game.next", "NEXT").toUpperCase(),
      "#2DC653",
      () => this.runTransition("next_stage", () => this.engine.nextStage()),
    )

    this.winBox.addChild(
      winScoreBg,
      this.winTitle,
      this.winRank,
      this.winScoreLabel,
      this.winScore,
      this.winRetryBtn,
      this.winX2Btn,
      this.winNextBtn,
    )
    this.win.addChild(this.winDim, this.winCard, this.winBox)

    this.lose = new Container({ label: "LoseOverlay" })
    this.loseDim = new Graphics({ label: "LoseScrim", eventMode: "none" })
    this.loseCard = card(t, 296, 260, true)
    this.loseBox = new Container({ label: "LoseDialog" })

    const loseScoreBg = new Graphics({ label: "LoseScoreBg" })
    loseScoreBg
      .roundRect(-124, -54, 248, 66, 12)
      .fill({ color: 0xf5edfd, alpha: 0.9 })
      .stroke({ color: LEADERBOARD_PALETTE.border, alpha: 0.45, width: 1 })

    this.loseTitle = title(
      i18n.t("game.you_lose", "YOU LOST!").toUpperCase(),
      22,
      LEADERBOARD_PALETTE.dark,
      -92,
    )
    this.loseScoreLabel = line(
      i18n.t("game.score", "SCORE").toUpperCase(),
      11,
      700,
      LEADERBOARD_PALETTE.muted,
      -36,
    )
    this.loseScore = line("0", 28, 800, LEADERBOARD_PALETTE.text, -10)

    this.loseRetryBtn = button(
      t,
      -66,
      64,
      124,
      42,
      i18n.t("game.play_again", "PLAY AGAIN").toUpperCase(),
      "#5524bd",
      () => this.runTransition("retry_after_loss", () => this.engine.retry()),
      t.icons.rotateCcw,
    )
    this.loseReviveBtn = button(
      t,
      66,
      64,
      124,
      42,
      i18n.t("game.revive", "REVIVE").toUpperCase(),
      "#10b981",
      () => this.runTransition("revive", () => this.engine.revive()),
      t.icons.heart,
    )
    this.loseX2Btn = button(
      t,
      66,
      64,
      124,
      42,
      "2X",
      "#F59E0B",
      () => this.runTransition("double_score", () => this.engine.doubleScore()),
    )

    this.loseBox.addChild(
      loseScoreBg,
      this.loseTitle,
      this.loseScoreLabel,
      this.loseScore,
      this.loseRetryBtn,
      this.loseReviveBtn,
      this.loseX2Btn,
    )
    this.lose.addChild(this.loseDim, this.loseCard, this.loseBox)
    this.win.visible = false
    this.lose.visible = false
    this.root.addChild(this.win, this.lose, this.pauseOverlay.root)
    this.endOverlaysBuilt = true
  }

  sync(v: GameView) {
    const winOn = v.phase === "WIN"
    const loseOn = v.phase === "LOSE"
    this.win.visible = winOn
    this.lose.visible = loseOn
    this.pauseOverlay.sync(v)
    this.leaderboard.sync(v)
    if (winOn) {
      this.winTitle.text = i18n.t("game.level_clear", "LEVEL CLEAR!")
      this.winScoreLabel.text = i18n.t("game.score", "SCORE").toUpperCase()
      this.setButtonText(
        this.winRetryBtn,
        i18n.t("game.retry", "RETRY").toUpperCase(),
      )
      this.setButtonText(
        this.winNextBtn,
        i18n.t("game.next", "NEXT").toUpperCase(),
      )
      if (this.winX2Btn) {
        if (v.scoreDoubled) {
          this.winX2Btn.alpha = 0.45
          this.winX2Btn.eventMode = "none"
          this.setButtonText(this.winX2Btn, "2X ✓")
        } else {
          this.winX2Btn.alpha = 1
          this.winX2Btn.eventMode = "static"
          this.setButtonText(this.winX2Btn, "2X")
        }
      }
      const s = v.score.toLocaleString()
      if (s !== this.lastWinScore) {
        this.winScore.text = s
        this.lastWinScore = s
      }
      const r = `RANK ${v.starsEarned} / 3`
      if (r !== this.lastRank) {
        this.winRank.text = r
        this.lastRank = r
      }
    }
    if (loseOn) {
      this.loseTitle.text = i18n.t("game.you_lose", "YOU LOST!").toUpperCase()
      this.loseScoreLabel.text = i18n.t("game.score", "SCORE").toUpperCase()
      this.setButtonText(
        this.loseRetryBtn,
        i18n.t("game.play_again", "PLAY AGAIN").toUpperCase(),
      )
      this.setButtonText(
        this.loseReviveBtn,
        i18n.t("game.revive", "REVIVE").toUpperCase(),
      )
      const s = v.score.toLocaleString()
      if (s !== this.lastLoseScore) {
        this.loseScore.text = s
        this.lastLoseScore = s
      }

      if (v.reviveUsed) {
        if (this.loseReviveBtn) this.loseReviveBtn.visible = false
        if (this.loseX2Btn) {
          this.loseX2Btn.visible = true
          this.loseX2Btn.position.set(66, 64)
          if (v.scoreDoubled) {
            this.loseX2Btn.alpha = 0.45
            this.loseX2Btn.eventMode = "none"
            this.setButtonText(this.loseX2Btn, "2X ✓")
          } else {
            this.loseX2Btn.alpha = 1
            this.loseX2Btn.eventMode = "static"
            this.setButtonText(this.loseX2Btn, "2X")
          }
        }
        if (this.loseRetryBtn) {
          this.loseRetryBtn.visible = true
          this.loseRetryBtn.position.set(-66, 64)
        }
      } else {
        if (this.loseX2Btn) this.loseX2Btn.visible = false
        if (this.loseRetryBtn) {
          this.loseRetryBtn.visible = true
          this.loseRetryBtn.position.set(-66, 64)
        }
        if (this.loseReviveBtn) {
          this.loseReviveBtn.visible = true
          this.loseReviveBtn.position.set(66, 64)
        }
      }
    }
  }
}
