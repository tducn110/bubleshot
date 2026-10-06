import {
  DEFAULT_SEEDED_LEADERBOARD,
  insertScoreAndRank,
} from "../src/integrations/wink/leaderboardStorage"

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`FAIL: ${msg}`)
    process.exit(1)
  }
}

console.log("=== WINK CONTRACT LEADERBOARD SEED RUNNER (08_shoot) ===\n")

// 1. Verify contract adherence
console.log("1. Verifying Seeded Entries according to Wink SDK v1 Contract...")
assert(DEFAULT_SEEDED_LEADERBOARD.length === 10, "Leaderboard has 10 seeded entries")

for (let i = 0; i < DEFAULT_SEEDED_LEADERBOARD.length; i++) {
  const entry = DEFAULT_SEEDED_LEADERBOARD[i]
  assert(entry.rank === i + 1, `Rank must match index + 1 (expected ${i + 1}, got ${entry.rank})`)
  assert(typeof entry.score === "number" && entry.score > 0, `Score must be positive integer (${entry.score})`)
  assert(typeof entry.displayName === "string" && entry.displayName.length > 0, "Display name must exist")
  assert(typeof entry.id === "string", "ID must exist")
  assert(typeof entry.isAnonymous === "boolean", "isAnonymous must be boolean")
  assert(entry.userId === null || typeof entry.userId === "string", "userId valid")
  if (i > 0) {
    assert(
      entry.score <= DEFAULT_SEEDED_LEADERBOARD[i - 1].score,
      `Entries must be sorted descending by score (${entry.score} <= ${DEFAULT_SEEDED_LEADERBOARD[i - 1].score})`,
    )
  }
}
console.log("PASS: All 10 seeded entries adhere strictly to WinkLeaderboardEntry schema and are sorted descending.\n")

// 2. Test user score insertion and push-down:
console.log("2. Testing User Score Push-down Scenarios:")

// Scenario A: User scores 15000 (between Tia Chớp Vàng: 16200 and Phá Đảo Bong Bóng: 14500)
console.log("Scenario A: User scores 15000 (beats ranks 9..10)")
const resA = insertScoreAndRank(DEFAULT_SEEDED_LEADERBOARD, null, 15000, 75, "Xạ Thủ Tập Sự")
assert(resA.me.rank === 9, `User should take rank 9 (got ${resA.me.rank})`)
assert(resA.me.score === 15000, "User score is 15000")
assert(resA.isNewBest === true, "isNewBest is true")

// Check push down: Phá Đảo Bong Bóng (14500) was rank 9, must now be rank 10!
const phaDao = resA.entries.find((e) => e.displayName === "Phá Đảo Bong Bóng")
assert(phaDao?.rank === 10, `Phá Đảo Bong Bóng pushed from rank 9 down to 10 (got ${phaDao?.rank})`)
const tanThu = resA.entries.find((e) => e.displayName === "Tân Thủ Đáng Gờm")
assert(tanThu?.rank === 11, `Tân Thủ Đáng Gờm pushed from rank 10 down to 11 (got ${tanThu?.rank})`)
console.log("PASS: Rank 9 taken by user. Ranks 9, 10 pushed down to 10, 11.\n")

// Scenario B: User improves score to 24000 (between Cầu Vồng Bi: 25600 and Cao Thủ Nổ Bong: 22900)
console.log("Scenario B: User improves score to 24000 (beats ranks 5..10)")
const resB = insertScoreAndRank(resA.entries, resA.me, 24000, 130, "Xạ Thủ Tập Sự")
assert(resB.me.rank === 5, `User should climb to rank 5 (got ${resB.me.rank})`)
const caoThu = resB.entries.find((e) => e.displayName === "Cao Thủ Nổ Bong")
assert(caoThu?.rank === 6, `Cao Thủ Nổ Bong pushed from rank 5 down to 6 (got ${caoThu?.rank})`)
const bachPhat = resB.entries.find((e) => e.displayName === "Bách Phát Bách Trúng")
assert(bachPhat?.rank === 7, `Bách Phát Bách Trúng pushed from rank 6 down to 7 (got ${bachPhat?.rank})`)
console.log("PASS: Rank 5 taken by user. Cao Thủ Nổ Bong (22900) pushed from rank 5 to 6.\n")

// Scenario C: User beats the #1 champion with score 40000 (> 35200)
console.log("Scenario C: User achieves high score 40000 (Top 1 Champion)")
const resC = insertScoreAndRank(resB.entries, resB.me, 40000, 200, "Xạ Thủ Tập Sự")
assert(resC.me.rank === 1, `User should be rank 1 (got ${resC.me.rank})`)
const xaThuPro = resC.entries.find((e) => e.displayName === "Xạ Thủ Pro")
assert(xaThuPro?.rank === 2, `Xạ Thủ Pro pushed from rank 1 down to 2 (got ${xaThuPro?.rank})`)
console.log("PASS: User takes Rank 1. Former champion Xạ Thủ Pro pushed down to Rank 2.\n")

// 3. Print the final leaderboard
console.log("=== FINAL SEEDED LEADERBOARD DISPLAY ===")
console.log("Rank | Name                 | Score | Play Time")
console.log("-----+----------------------+-------+----------")
resC.entries.slice(0, 10).forEach((e) => {
  const isMe = e.id === "player-me" ? " (YOU)" : ""
  const name = (e.displayName + isMe).padEnd(20, " ")
  const score = e.score.toString().padStart(5, " ")
  const time = `${e.playTime ?? 0}s`.padStart(8, " ")
  console.log(` #${e.rank.toString().padStart(2, " ")} | ${name} | ${score} | ${time}`)
})
console.log("----------------------------------------")
console.log(`Your personal best: Rank #${resC.me.rank} with ${resC.me.score} pts`)
console.log("\nALL LEADERBOARD SEEDING & RANKING PUSH-DOWN TESTS PASSED!")
