import type { LeaderboardEntry } from "./client"

export const STORAGE_KEY = "bubble_shooter_leaderboard_v1"

export const DEFAULT_SEEDED_LEADERBOARD: readonly LeaderboardEntry[] = Object.freeze([
  {
    id: "seed-usr-001",
    userId: "usr-001",
    isAnonymous: false,
    displayName: "Xạ Thủ Pro",
    score: 35200,
    playTime: 180,
    rank: 1,
    createdAt: "2026-03-01T08:00:00.000Z",
  },
  {
    id: "seed-usr-002",
    userId: "usr-002",
    isAnonymous: false,
    displayName: "Bắn Bóng Thần Sầu",
    score: 31800,
    playTime: 165,
    rank: 2,
    createdAt: "2026-03-01T08:30:00.000Z",
  },
  {
    id: "seed-usr-003",
    userId: "usr-003",
    isAnonymous: false,
    displayName: "Thần Sấm",
    score: 28400,
    playTime: 150,
    rank: 3,
    createdAt: "2026-03-01T09:15:00.000Z",
  },
  {
    id: "seed-usr-004",
    userId: "usr-004",
    isAnonymous: false,
    displayName: "Cầu Vồng Bi",
    score: 25600,
    playTime: 140,
    rank: 4,
    createdAt: "2026-03-01T10:00:00.000Z",
  },
  {
    id: "seed-usr-005",
    userId: "usr-005",
    isAnonymous: false,
    displayName: "Cao Thủ Nổ Bong",
    score: 22900,
    playTime: 125,
    rank: 5,
    createdAt: "2026-03-01T11:20:00.000Z",
  },
  {
    id: "seed-usr-006",
    userId: "usr-006",
    isAnonymous: false,
    displayName: "Bách Phát Bách Trúng",
    score: 20100,
    playTime: 110,
    rank: 6,
    createdAt: "2026-03-01T12:05:00.000Z",
  },
  {
    id: "seed-usr-007",
    userId: "usr-007",
    isAnonymous: false,
    displayName: "Bong Bóng Ngọt Ngào",
    score: 18400,
    playTime: 95,
    rank: 7,
    createdAt: "2026-03-01T13:40:00.000Z",
  },
  {
    id: "seed-usr-008",
    userId: "usr-008",
    isAnonymous: false,
    displayName: "Tia Chớp Vàng",
    score: 16200,
    playTime: 80,
    rank: 8,
    createdAt: "2026-03-01T14:15:00.000Z",
  },
  {
    id: "seed-usr-009",
    userId: "usr-009",
    isAnonymous: false,
    displayName: "Phá Đảo Bong Bóng",
    score: 14500,
    playTime: 70,
    rank: 9,
    createdAt: "2026-03-01T15:00:00.000Z",
  },
  {
    id: "seed-usr-010",
    userId: "usr-010",
    isAnonymous: false,
    displayName: "Tân Thủ Đáng Gờm",
    score: 12000,
    playTime: 60,
    rank: 10,
    createdAt: "2026-03-01T16:20:00.000Z",
  },
])

export interface StoredLeaderboardState {
  entries: LeaderboardEntry[]
  me: LeaderboardEntry | null
}

function safeGetStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage
    }
  } catch {
    // Sandbox or private browsing may restrict storage access
  }
  return null
}

export function getStoredLeaderboard(): StoredLeaderboardState {
  const storage = safeGetStorage()
  if (!storage) {
    return {
      entries: [...DEFAULT_SEEDED_LEADERBOARD],
      me: null,
    }
  }

  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial: StoredLeaderboardState = {
        entries: [...DEFAULT_SEEDED_LEADERBOARD],
        me: null,
      }
      storage.setItem(STORAGE_KEY, JSON.stringify(initial))
      return initial
    }
    const parsed = JSON.parse(raw) as StoredLeaderboardState
    if (Array.isArray(parsed?.entries) && parsed.entries.length > 0) {
      return parsed
    }
  } catch {
    // Fall back to clean seeds on corruption
  }

  return {
    entries: [...DEFAULT_SEEDED_LEADERBOARD],
    me: null,
  }
}

export function saveStoredLeaderboard(state: StoredLeaderboardState): void {
  const storage = safeGetStorage()
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage quota errors or iframe restrictions are non-fatal
  }
}

/**
 * Inserts or updates the player's score into the leaderboard.
 * Sorts in descending order of score, automatically pushing lower entries down,
 * and re-indexes all ranks sequentially (1..N).
 */
export function insertScoreAndRank(
  currentEntries: readonly LeaderboardEntry[],
  currentMe: LeaderboardEntry | null,
  newScore: number,
  playTimeSec = 0,
  playerName = "Bạn",
): {
  entries: LeaderboardEntry[]
  me: LeaderboardEntry
  isNewBest: boolean
  previousBest: number | null
} {
  const previousBest = currentMe?.score ?? null
  const isNewBest = previousBest === null || newScore > previousBest
  const bestScore = Math.max(newScore, previousBest ?? 0)

  // Filter out any previous player-me entry from list
  const otherEntries = currentEntries.filter(
    (e) => e.id !== "player-me" && e.userId !== "player-me",
  )

  const updatedMe: LeaderboardEntry = {
    id: "player-me",
    userId: "player-me",
    isAnonymous: false,
    rank: 1, // Will be computed after sort
    score: bestScore,
    playTime: playTimeSec,
    displayName: playerName,
    createdAt: currentMe?.createdAt ?? new Date().toISOString(),
  }

  // Merge player with seeded and other entries
  const merged = [...otherEntries, updatedMe]

  // Sort descending by score. Tie-break: user wins tie or lower playTime
  merged.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.id === "player-me") return -1
    if (b.id === "player-me") return 1
    return (a.playTime ?? 0) - (b.playTime ?? 0)
  })

  // Re-index ranks 1..N. Lower-scoring players are pushed down!
  merged.forEach((entry, idx) => {
    entry.rank = idx + 1
  })

  // Keep top 30
  const topEntries = merged.slice(0, 30)
  const finalMe = merged.find((e) => e.id === "player-me") || updatedMe

  return {
    entries: topEntries,
    me: finalMe,
    isNewBest,
    previousBest,
  }
}
