/**
 * The single Wink adapter for this game.
 */

export interface WinkRound {
  readonly roundId: string
  readonly startedAtMs: number
}

export interface WinkLifecycleHandlers {
  onPause?: () => void
  onResume?: () => void
  onMute?: () => void
  onUnmute?: () => void
  onLocale?: (locale: string) => void
}

export interface LeaderboardEntry {
  id: string
  userId: string | null
  isAnonymous: boolean
  displayName: string | null
  score: number
  playTime: number | null
  rank: number
  createdAt: string | null
}

export interface SubmitScoreInput {
  score: number
  playTime?: number
  gameMode?: string
  counter?: number
  metadata?: Record<string, unknown>
}

export interface SubmitScoreResponse {
  entry: LeaderboardEntry | null
  isNewBest: boolean
  previousBest: number | null
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[]
  total?: number
  me?: LeaderboardEntry | null
}

import {
  DEFAULT_SEEDED_LEADERBOARD,
  getStoredLeaderboard,
  saveStoredLeaderboard,
  insertScoreAndRank,
} from "./leaderboardStorage"

export const SEED_WINK_LEADERBOARD_ENTRIES = DEFAULT_SEEDED_LEADERBOARD

export interface CompletionInput {
  roundId: string
  playDurationMs: number
  [key: string]: unknown
}

export interface WinkCapabilities {
  getLeaderboard: boolean
  submitScore: boolean
  complete: boolean
}

export type WinkBridgeCapabilities = WinkCapabilities

export interface WinkState {
  phase: string
  gameId: string | null
  environment: "dev" | "prod" | null
  sessionId: string | null
  identityType: "anonymous" | "user" | null
  displayName: string | null
  capabilities: WinkCapabilities
  expiresAt: string | null
  lifecycle: {
    paused: boolean
    muted: boolean
  }
  error: any | null
}

export type WinkBridgeState = WinkState

declare global {
  interface Window {
    Wink?: any
  }
}

const DENIED: WinkCapabilities = Object.freeze({
  getLeaderboard: false,
  submitScore: false,
  complete: false,
})

function newRoundId(): string {
  const cryptoRef = globalThis.crypto
  if (cryptoRef && typeof cryptoRef.randomUUID === "function") {
    return cryptoRef.randomUUID()
  }
  const random = Math.random().toString(16).slice(2, 10)
  return `round-${Date.now().toString(16)}-${random}`
}

let globalInitPromise: Promise<any> | null = null
let globalReadyPromise: Promise<void> | null = null

function getWinkInitPromise(): Promise<any> {
  if (!globalInitPromise) {
    globalInitPromise = new Promise<any>((resolve) => {
      if (typeof window === "undefined") return resolve(null)

      let attempts = 0
      const check = () => {
        const w = window as any
        if (w.Wink) {
          if (typeof w.Wink.init === "function") {
            w.Wink.init().then(() => resolve(w.Wink)).catch(() => resolve(w.Wink))
          } else {
            resolve(w.Wink)
          }
        } else if (attempts > 20) {
          resolve(null)
        } else {
          attempts++
          setTimeout(check, 100)
        }
      }
      check()
    })
    globalReadyPromise = globalInitPromise
      .then(() => undefined)
      .catch(() => undefined)
  }
  return globalInitPromise
}

export class WinkGameIntegration {
  #completedRounds = new Set<string>()
  #disposers: Array<() => void> = []

  readonly readyPromise: Promise<void>

  constructor() {
    this.readyPromise = getWinkInitPromise()
      .then(() => undefined)
      .catch(() => undefined)
  }

  startRound(): WinkRound {
    if (
      typeof window !== "undefined" &&
      (window as any).Wink &&
      typeof (window as any).Wink.gameplayStart === "function"
    ) {
      try {
        ;(window as any).Wink.gameplayStart()
      } catch {}
    }
    return Object.freeze({
      roundId: newRoundId(),
      startedAtMs: Date.now(),
    })
  }


  completeRound(
    round: WinkRound,
    extra: Omit<CompletionInput, "roundId" | "playDurationMs"> & {
      playDurationMs?: number
    } = {},
  ): boolean {
    if (this.#completedRounds.has(round.roundId)) {
      return false
    }
    this.#completedRounds.add(round.roundId)

    const { playDurationMs, ...rest } = extra
    const duration = Math.max(
      0,
      Math.round(playDurationMs ?? Date.now() - round.startedAtMs),
    )

    if (typeof window !== "undefined" && (window as any).Wink) {
      if (typeof (window as any).Wink.gameplayStop === "function") {
        ;(window as any).Wink.gameplayStop()
      } else if (typeof (window as any).Wink.complete === "function") {
        ;(window as any).Wink.complete({
          roundId: round.roundId,
          playDurationMs: duration,
          ...rest,
        })
      }
    }
    return true
  }

  lastSubmittedEntryId: string | null = null
  #submitInFlight = false
  #pendingScore: { score: number; playTimeSec?: number; input?: SubmitScoreInput } | null = null

  #personalBestInFlight: Promise<LeaderboardEntry | null> | null = null
  #lastPersonalBestFetchAtMs = 0

  #leaderboardInFlight: Promise<LeaderboardResponse> | null = null
  #lastLeaderboardFetchAtMs = 0

  async submitFinalScore(
    input: SubmitScoreInput,
  ): Promise<SubmitScoreResponse> {
    const score = Math.trunc(input.score)
    if (!Number.isFinite(score) || score < 0) {
      console.warn("[WinkIntegration] INVALID_SCORE rejected before SDK", input.score)
      return { entry: null, isNewBest: false, previousBest: null }
    }

    const playTimeSec = Math.max(0, Math.trunc(input.playTime ?? 0))
    const playerName = this.displayName || "Bạn"

    // Always update local seeded/merged leaderboard and compute rank push-down
    const localState = getStoredLeaderboard()
    const localResult = insertScoreAndRank(
      localState.entries,
      localState.me,
      score,
      playTimeSec,
      playerName,
    )
    saveStoredLeaderboard({ entries: localResult.entries, me: localResult.me })
    this.#lastLeaderboardResponse = {
      entries: localResult.entries,
      total: localResult.entries.length,
      me: localResult.me,
    }

    const win = typeof window !== "undefined" ? (window as any) : null
    const sdk = win?.Wink
    if (
      !sdk ||
      typeof sdk.submitScore !== "function" ||
      (typeof sdk.can === "function" && !sdk.can("submitScore"))
    ) {
      return {
        entry: localResult.me,
        isNewBest: localResult.isNewBest,
        previousBest: localResult.previousBest,
      }
    }

    // If already in-flight, record pending score to prevent concurrent submission spam (e.g. End game followed by X2 button)
    if (this.#submitInFlight) {
      this.#pendingScore = { score, playTimeSec, input }
      return {
        entry: localResult.me,
        isNewBest: localResult.isNewBest,
        previousBest: localResult.previousBest,
      }
    }

    this.#submitInFlight = true
    try {
      const res = await sdk.submitScore({
        score,
        playTime: playTimeSec,
        gameMode: input.gameMode,
        counter: input.counter,
        metadata: input.metadata,
      })
      if (res && res.entry) {
        this.lastSubmittedEntryId = res.entry.id
      }
      void this.refreshLeaderboard({ force: true })
      void this.getPersonalBest({ force: true })
      return {
        entry: res?.entry ?? localResult.me,
        isNewBest: res?.isNewBest ?? localResult.isNewBest,
        previousBest: res?.previousBest ?? localResult.previousBest,
      }
    } catch (err: any) {
      if (err?.code === "INVALID_SCORE") {
        console.warn("[WinkIntegration] INVALID_SCORE rejected by SDK", err)
      } else {
        console.warn("[WinkIntegration] submitScore network/sdk error", err)
      }
      return {
        entry: localResult.me,
        isNewBest: localResult.isNewBest,
        previousBest: localResult.previousBest,
      }
    } finally {
      this.#submitInFlight = false
      const pending = this.#pendingScore
      if (pending && pending.score > score) {
        this.#pendingScore = null
        void this.submitFinalScore(
          pending.input || {
            score: pending.score,
            playTime: pending.playTimeSec,
          },
        )
      } else {
        this.#pendingScore = null
      }
    }
  }

  async getPersonalBest(options?: { force?: boolean }): Promise<LeaderboardEntry | null> {
    const win = typeof window !== "undefined" ? (window as any) : null
    const sdk = win?.Wink
    if (
      !sdk ||
      typeof sdk.getPersonalBest !== "function" ||
      (typeof sdk.can === "function" &&
        !sdk.can("getLeaderboard") &&
        !sdk.can("submitScore"))
    ) {
      return getStoredLeaderboard().me
    }

    if (this.#personalBestInFlight) {
      return this.#personalBestInFlight
    }

    const now = Date.now()
    if (!options?.force && now - this.#lastPersonalBestFetchAtMs < 1500) {
      return getStoredLeaderboard().me
    }

    this.#personalBestInFlight = (async () => {
      try {
        const res = await sdk.getPersonalBest()
        this.#lastPersonalBestFetchAtMs = Date.now()
        if (res?.me) {
          return res.me
        }
        return getStoredLeaderboard().me
      } catch {
        return getStoredLeaderboard().me
      } finally {
        this.#personalBestInFlight = null
      }
    })()

    return this.#personalBestInFlight
  }

  #lastLeaderboardResponse: LeaderboardResponse = {
    entries: [...DEFAULT_SEEDED_LEADERBOARD],
    total: DEFAULT_SEEDED_LEADERBOARD.length,
    me: null,
  }

  async refreshLeaderboard(options?: {
    limit?: number
    offset?: number
    force?: boolean
  }): Promise<LeaderboardResponse> {
    const local = getStoredLeaderboard()
    const fallbackResponse: LeaderboardResponse = {
      entries: local.entries,
      total: local.entries.length,
      me: local.me,
    }

    const win = typeof window !== "undefined" ? (window as any) : null
    const sdk = win?.Wink
    if (
      !sdk ||
      typeof sdk.getLeaderboard !== "function" ||
      (typeof sdk.can === "function" && !sdk.can("getLeaderboard"))
    ) {
      return fallbackResponse
    }

    if (this.#leaderboardInFlight) {
      return this.#leaderboardInFlight
    }

    const now = Date.now()
    if (!options?.force && now - this.#lastLeaderboardFetchAtMs < 1500) {
      return this.#lastLeaderboardResponse?.entries?.length
        ? this.#lastLeaderboardResponse
        : fallbackResponse
    }

    this.#leaderboardInFlight = (async () => {
      try {
        const res = await sdk.getLeaderboard(options)
        this.#lastLeaderboardFetchAtMs = Date.now()
        if (res?.entries && res.entries.length > 0) {
          this.#lastLeaderboardResponse = {
            entries: res.entries,
            total: res.total ?? res.entries.length,
            me: res.me ?? null,
          }
        } else {
          this.#lastLeaderboardResponse = fallbackResponse
        }
        return this.#lastLeaderboardResponse
      } catch (err) {
        console.warn("[WinkIntegration] getLeaderboard error", err)
        return this.#lastLeaderboardResponse?.entries?.length
          ? this.#lastLeaderboardResponse
          : fallbackResponse
      } finally {
        this.#leaderboardInFlight = null
      }
    })()

    return this.#leaderboardInFlight
  }

  get capabilities(): WinkBridgeCapabilities {
    if (
      typeof window !== "undefined" &&
      (window as any).Wink &&
      typeof (window as any).Wink.can === "function"
    ) {
      return {
        getLeaderboard: (window as any).Wink.can("getLeaderboard"),
        submitScore: (window as any).Wink.can("submitScore"),
        complete: true,
      }
    }
    return DENIED
  }

  get state(): WinkBridgeState | null {
    return null
  }

  get displayName(): string | null {
    if (
      typeof window !== "undefined" &&
      (window as any).Wink &&
      (window as any).Wink.player
    ) {
      return (window as any).Wink.player.displayName ?? null
    }
    return null
  }

  get canSubmitScore(): boolean {
    return this.capabilities.submitScore === true
  }

  observe(listener: (state: WinkBridgeState) => void): () => void {
    return () => {}
  }

  setLocale(locale: 'vi' | 'en'): void {
    if (typeof window !== "undefined" && typeof (window as any).Wink?.setLocale === "function") {
      try {
        (window as any).Wink.setLocale(locale)
      } catch {}
    }
  }

  bindLifecycle(handlers: WinkLifecycleHandlers): () => void {
    const stops: Array<() => void> = []

    const attach = (sdk: any) => {
      if (!sdk || typeof sdk.on !== "function") return
      if (handlers.onPause)
        stops.push(sdk.on("pause", handlers.onPause))
      if (handlers.onResume)
        stops.push(sdk.on("resume", handlers.onResume))
      if (handlers.onMute)
        stops.push(sdk.on("mute", handlers.onMute))
      if (handlers.onUnmute)
        stops.push(sdk.on("unmute", handlers.onUnmute))
      if (handlers.onLocale) {
        if (typeof sdk.locale === "string") {
          handlers.onLocale(sdk.locale)
        }
        stops.push(sdk.on("locale", (loc?: any) => {
          if (typeof loc === "string") {
            handlers.onLocale?.(loc)
          }
        }))
      }
    }

    if (typeof window !== "undefined" && (window as any).Wink) {
      attach((window as any).Wink)
    } else {
      getWinkInitPromise().then((sdk) => attach(sdk))
    }

    const stopAll = () => stops.forEach((stop) => stop())
    this.#disposers.push(stopAll)
    return stopAll
  }

  dispose(): void {
    this.#disposers.forEach((stop) => stop())
    this.#disposers = []
    this.#completedRounds.clear()
  }
}

export const winkGame = new WinkGameIntegration()

if (typeof window !== "undefined") {
  ;(window as any).winkGame = winkGame
}
