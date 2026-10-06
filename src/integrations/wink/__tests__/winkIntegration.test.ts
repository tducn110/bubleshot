import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { winkGame } from "../client"

describe("Wink SDK v1 Adapter (08_shoot)", () => {
  let originalWink: unknown

  beforeEach(() => {
    originalWink = (globalThis as any).Wink
  })

  afterEach(() => {
    ;(globalThis as any).Wink = originalWink
  })

  it("runs safely in standalone mode when window.Wink is absent", () => {
    delete (globalThis as any).Wink
    delete (globalThis as any).WinkBridge
    const round = winkGame.startRound()
    expect(round.roundId).toBeDefined()
    expect(winkGame.completeRound(round)).toBe(true)
  })

  it("connects to window.Wink SDK v1 and binds lifecycle", () => {
    const listeners: Record<string, Function> = {}
    const mockSdk = {
      init: vi.fn(async () => mockSdk),
      gameplayStart: vi.fn(),
      gameplayStop: vi.fn(),
      can: vi.fn((cap: string) => cap === "submitScore"),
      on: vi.fn((event: string, cb: Function) => {
        listeners[event] = cb
        return () => delete listeners[event]
      }),
      player: { isGuest: false, displayName: "Bubble Shooter Player" },
    }
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).Wink = mockSdk

    const round = winkGame.startRound()
    expect(mockSdk.gameplayStart).toHaveBeenCalled()

    winkGame.completeRound(round)
    expect(mockSdk.gameplayStop).toHaveBeenCalled()
  })

  it("supports locale contract (onLocale and setLocale)", async () => {
    let localeListener: ((loc: string) => void) | null = null
    const mockSdk = {
      init: vi.fn(async () => mockSdk),
      locale: "vi",
      setLocale: vi.fn(),
      on: vi.fn((event: string, cb: Function) => {
        if (event === "locale") localeListener = cb as any
        return () => {}
      }),
    }
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).Wink = mockSdk

    let receivedLocale = ""
    winkGame.bindLifecycle({
      onLocale: (loc) => {
        receivedLocale = loc
      },
    })

    expect(receivedLocale).toBe("vi")

    if (localeListener) {
      ;(localeListener as Function)("en")
      expect(receivedLocale).toBe("en")
    }

    winkGame.setLocale("vi")
    expect(mockSdk.setLocale).toHaveBeenCalledWith("vi")
  })

  it("seeds leaderboard data conforming strictly to Wink SDK LeaderboardEntry contract", async () => {
    delete (globalThis as any).Wink
    delete (globalThis as any).WinkBridge

    const res = await winkGame.refreshLeaderboard({ force: true })
    expect(res).toBeDefined()
    expect(res.entries.length).toBeGreaterThanOrEqual(10)
    expect(res.total).toBe(res.entries.length)

    for (const entry of res.entries) {
      expect(entry.id).toBeDefined()
      expect(typeof entry.id).toBe("string")
      expect(typeof entry.score).toBe("number")
      expect(entry.score).toBeGreaterThanOrEqual(0)
      expect(typeof entry.rank).toBe("number")
      expect(entry.rank).toBeGreaterThanOrEqual(1)
      expect(typeof entry.displayName).toBe("string")
      expect(typeof entry.isAnonymous).toBe("boolean")
      expect(typeof entry.playTime).toBe("number")
      expect(entry.createdAt).toBeDefined()
    }

    // Verify descending order by score
    for (let i = 0; i < res.entries.length - 1; i++) {
      expect(res.entries[i].score).toBeGreaterThanOrEqual(res.entries[i + 1].score)
      expect(res.entries[i].rank).toBeLessThan(res.entries[i + 1].rank)
    }
  })

  it("rejects invalid scores (negative, NaN, Infinity) without calling SDK", async () => {
    const mockSdk = {
      submitScore: vi.fn(),
      can: vi.fn(() => true),
    }
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).Wink = mockSdk

    const resNeg = await winkGame.submitFinalScore({ score: -100 })
    expect(resNeg.entry).toBeNull()
    expect(mockSdk.submitScore).not.toHaveBeenCalled()

    const resNan = await winkGame.submitFinalScore({ score: NaN })
    expect(resNan.entry).toBeNull()
    expect(mockSdk.submitScore).not.toHaveBeenCalled()

    const resInf = await winkGame.submitFinalScore({ score: Infinity })
    expect(resInf.entry).toBeNull()
    expect(mockSdk.submitScore).not.toHaveBeenCalled()
  })

  it("deduplicates concurrent refreshLeaderboard calls into a single in-flight Promise", async () => {
    let callCount = 0
    const mockSdk = {
      getLeaderboard: vi.fn(async () => {
        callCount++
        await new Promise((r) => setTimeout(r, 20))
        return { entries: [], total: 0 }
      }),
      can: vi.fn(() => true),
    }
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).Wink = mockSdk

    const [p1, p2, p3] = await Promise.all([
      winkGame.refreshLeaderboard({ force: true }),
      winkGame.refreshLeaderboard({ force: true }),
      winkGame.refreshLeaderboard({ force: true }),
    ])

    expect(callCount).toBe(1)
    expect(p1).toBe(p2)
    expect(p2).toBe(p3)
  })

  it("queues rapid score submissions to prevent concurrent SDK calls (End game + X2 flow)", async () => {
    let activeCalls = 0
    let maxConcurrent = 0
    const submittedScores: number[] = []

    const mockSdk = {
      submitScore: vi.fn(async (input: { score: number }) => {
        activeCalls++
        maxConcurrent = Math.max(maxConcurrent, activeCalls)
        submittedScores.push(input.score)
        await new Promise((r) => setTimeout(r, 30))
        activeCalls--
        return {
          entry: { id: "res-1", score: input.score, rank: 1, displayName: "Bạn" },
          isNewBest: true,
          previousBest: null,
        }
      }),
      can: vi.fn(() => true),
      getLeaderboard: vi.fn(async () => ({ entries: [], total: 0 })),
      getPersonalBest: vi.fn(async () => ({ me: null })),
    }
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).Wink = mockSdk

    // Fire round end score then immediate X2 score
    const p1 = winkGame.submitFinalScore({ score: 1000 })
    const p2 = winkGame.submitFinalScore({ score: 2000 })

    await Promise.all([p1, p2])
    // Wait for the queued pending submit to settle
    await new Promise((r) => setTimeout(r, 60))

    expect(maxConcurrent).toBe(1)
    expect(submittedScores).toContain(1000)
    expect(submittedScores).toContain(2000)
  })
})
