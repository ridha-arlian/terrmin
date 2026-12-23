import assert from 'node:assert/strict'
import {
  cityWindowMetrics,
  computeWindows,
  NIGHT_WEIGHT,
  shiftBand,
  uncoveredNote,
  windowMargins,
} from '../app/utils/time.ts'

type CityClock = { timezone: string, workStart: number, workEnd: number }

const date = '2026-12-09'
const city = (workStart: number, workEnd: number, timezone = 'UTC'): CityClock => ({
  timezone,
  workStart,
  workEnd,
})

// ---------------------------------------------------------------------------
// 1. A single 09-17 city, 60m window. The signed margin is largest in the
//    middle, so the winner is 12:30-13:30 rather than the first possible slot.
// ---------------------------------------------------------------------------
const centered = computeWindows([city(9, 17)], date, 60)
assert.equal(centered[0]?.start, 12 * 60 + 30)
assert.equal(centered[0]?.end, 13 * 60 + 30)
assert.equal(centered[0]?.available, 1)

// ---------------------------------------------------------------------------
// 2. Four cities, Beijing 09-16. No 90m window can cover three cities, so the
//    best possible fullCount is 2. With NIGHT_WEIGHT = 3 the winner is
//    10:45-12:15 WIB (10:45 UTC start = 225 minutes).
// ---------------------------------------------------------------------------
const jakarta = city(9, 16, 'Asia/Jakarta')
const beijing16 = city(9, 16, 'Asia/Shanghai')
const beijing17 = city(9, 17, 'Asia/Shanghai')
const cairo = city(9, 17, 'Africa/Cairo')
const sanFrancisco = city(9, 17, 'America/Los_Angeles')
const saoPaulo = city(9, 17, 'America/Sao_Paulo')

const fourShort = computeWindows([jakarta, beijing16, cairo, sanFrancisco], date, 90)
assert.equal(fourShort[0]?.start, 225)
assert.equal(fourShort[0]?.available, 2)

const fourShortMargins = windowMargins(
  [jakarta, beijing16, cairo, sanFrancisco],
  date,
  fourShort[0]!.start,
  fourShort[0]!.end,
)
assert.equal(fourShortMargins[0]?.status, 'full') // Jakarta
assert.equal(fourShortMargins[1]?.status, 'full') // Beijing
assert.equal(fourShortMargins[2]?.status, 'outside') // Cairo
assert.equal(fourShortMargins[3]?.status, 'outside') // San Francisco

// ---------------------------------------------------------------------------
// 3. Same room but Beijing 09-17: three cities are full at 14:00-15:30 WIB.
//    Cairo sits exactly on its opening edge (m = 0) and is still available.
// ---------------------------------------------------------------------------
const fourLong = computeWindows([jakarta, beijing17, cairo, sanFrancisco], date, 90)
assert.equal(fourLong[0]?.start, 7 * 60)
assert.equal(fourLong[0]?.available, 3)
assert.ok(fourLong[0]?.start !== fourShort[0]?.start)

const fourLongMargins = windowMargins(
  [jakarta, beijing17, cairo, sanFrancisco],
  date,
  fourLong[0]!.start,
  fourLong[0]!.end,
)
assert.equal(fourLongMargins[0]?.status, 'full') // Jakarta
assert.equal(fourLongMargins[1]?.status, 'full') // Beijing
assert.equal(fourLongMargins[2]?.status, 'edge') // Cairo, m = 0
assert.equal(fourLongMargins[2]?.margin, 0)
assert.equal(fourLongMargins[3]?.status, 'outside') // San Francisco

// ---------------------------------------------------------------------------
// 4. Jakarta + Sao Paulo have no shared working hours at all. The night
//    penalty keeps the evening window (19:00-20:30 WIB / 09:00-10:30 BRT)
//    instead of the pre-dawn slot, and the panel can name the loser.
// ---------------------------------------------------------------------------
const pair = computeWindows([jakarta, saoPaulo], date, 90)
assert.equal(pair[0]?.start, 12 * 60)
assert.equal(pair[0]?.available, 1)

const pairMargins = windowMargins([jakarta, saoPaulo], date, pair[0]!.start, pair[0]!.end)
assert.equal(pairMargins[0]?.status, 'outside') // Jakarta, m = -270
assert.equal(pairMargins[0]?.margin, -270)
assert.equal(pairMargins[1]?.status, 'edge') // Sao Paulo, m = 0
assert.equal(uncoveredNote(['Jakarta', 'São Paulo'], pairMargins), 'Jakarta outside working hours')

// ---------------------------------------------------------------------------
// 5. 22:15 beats 03:00 for Jakarta: both are outside work hours, but the
//    night minutes are weighted NIGHT_WEIGHT times. 22:15 WIB = 15:15 UTC,
//    03:00 WIB = 20:00 UTC (the previous UTC day).
// ---------------------------------------------------------------------------
const lateEvening = cityWindowMetrics(jakarta, date, 15 * 60 + 15, 16 * 60 + 45)
const preDawn = cityWindowMetrics(jakarta, date, 20 * 60, 21 * 60 + 30)
assert.equal(lateEvening.margin, -465)
assert.equal(lateEvening.night, 45)
assert.equal(lateEvening.score, -465 - NIGHT_WEIGHT * 45)
assert.equal(preDawn.margin, -360)
assert.equal(preDawn.night, 90)
assert.equal(preDawn.score, -360 - NIGHT_WEIGHT * 90)
assert.ok(lateEvening.score > preDawn.score)

// ---------------------------------------------------------------------------
// 6. A work range that crosses midnight is one continuous instance, not two.
// ---------------------------------------------------------------------------
const overnight = computeWindows([city(22, 6)], date, 60)
assert.equal(overnight[0]?.start, 90)
assert.equal(overnight[0]?.available, 1)
assert.equal(cityWindowMetrics(city(22, 6), date, 90, 150).status, 'full')

// ---------------------------------------------------------------------------
// 7. Empty range and a window longer than the range never count as full.
//    The empty range uses the safe integer sentinel, not Infinity.
// ---------------------------------------------------------------------------
assert.ok(computeWindows([city(9, 9)], date, 60).every(item => item.available === 0))
assert.ok(computeWindows([city(9, 10)], date, 90).every(item => item.available === 0))
assert.equal(windowMargins([city(9, 9)], date, 10 * 60, 11 * 60)[0]?.margin, -1_000_000)

// ---------------------------------------------------------------------------
// 8. DST. Night ranges are built from local-date boundaries, not 23:00 + 7h.
//    New York springs forward on 2026-03-08: 12:30 local is 16:30 UTC, and the
//    real night is 360 minutes long, so 06:30-07:00 UTC is 30 night minutes.
// ---------------------------------------------------------------------------
const newYork = city(9, 17, 'America/New_York')
const springNoon = windowMargins([newYork], '2026-03-08', 16 * 60 + 30, 17 * 60 + 30)[0]
assert.equal(springNoon?.margin, 210) // 12:30-13:30 local, 16:30 UTC
assert.equal(springNoon?.night, 0)

const springNight = windowMargins([newYork], '2026-03-08', 6 * 60 + 30, 7 * 60)[0]
assert.equal(springNight?.night, 30)

// Fall back on 2026-11-01: the 31 Oct night is 480 real minutes long.
const fallNight = windowMargins([newYork], '2026-11-01', 3 * 60, 11 * 60)[0]
assert.equal(fallNight?.night, 480)

// ---------------------------------------------------------------------------
// 9. Half-hour zones: Asia/Kolkata is UTC+05:30, so 12:30 local is 07:00 UTC.
// ---------------------------------------------------------------------------
const kolkata = computeWindows([city(9, 17, 'Asia/Kolkata')], date, 60)
assert.equal(kolkata[0]?.start, 7 * 60)
assert.equal(kolkata[0]?.end, 8 * 60)

// ---------------------------------------------------------------------------
// 10. Past filtering is epoch based and rounds up to the grid. A `now` that is
//     exactly on a grid line keeps that slot; one second later drops it.
//     Yesterday is entirely empty, tomorrow is untouched.
// ---------------------------------------------------------------------------
const onGrid = Date.parse('2026-12-09T10:15:00Z')
const atGrid = computeWindows([city(9, 17)], date, 60, { now: onGrid })
assert.equal(atGrid.find(item => item.start === 10 * 60), undefined)
assert.ok(atGrid.find(item => item.start === 10 * 60 + 15))

const afterGrid = computeWindows([city(9, 17)], date, 60, { now: onGrid + 1_000 })
assert.equal(afterGrid.find(item => item.start === 10 * 60 + 15), undefined)
assert.ok(afterGrid.find(item => item.start === 10 * 60 + 30))

assert.deepEqual(computeWindows([city(9, 17)], '2026-12-08', 60, { now: onGrid }), [])

const tomorrow = computeWindows([city(9, 17)], '2026-12-10', 60, { now: onGrid })
assert.equal(tomorrow.length, 93)
assert.ok(tomorrow.find(item => item.start === 0))

// ---------------------------------------------------------------------------
// 11. Stable across city order: the output carries no city index.
// ---------------------------------------------------------------------------
const forward = [jakarta, beijing16, cairo, sanFrancisco]
const backward = [...forward].reverse()
assert.deepEqual(computeWindows(forward, date, 90), computeWindows(backward, date, 90))

// ---------------------------------------------------------------------------
// 12. Edge: 0 <= m < EDGE_MINUTES is still available/full, but flagged so the
//     panel can show a badge. The amber warning does not fire for edge.
// ---------------------------------------------------------------------------
const edgeWindow = windowMargins([city(9, 17)], date, 9 * 60, 10 * 60)[0]
assert.equal(edgeWindow?.margin, 0)
assert.equal(edgeWindow?.status, 'edge')
assert.equal(uncoveredNote(['Lisbon'], [edgeWindow!]), null)

const edgeSlot = computeWindows([city(9, 17)], date, 60).find(item => item.start === 9 * 60)
assert.equal(edgeSlot?.available, 1)

// Partial overlap is reported, not hidden.
const partialWindow = windowMargins([city(9, 17)], date, 8 * 60, 9 * 60 + 30)[0]
assert.equal(partialWindow?.status, 'partial')
assert.equal(uncoveredNote(['Lisbon'], [partialWindow!]), 'Lisbon partly outside working hours')

// ---------------------------------------------------------------------------
// Shared-axis projection used by the grid.
// ---------------------------------------------------------------------------
assert.deepEqual(shiftBand(9 * 60, 8 * 60, 0, 0), [9 * 60, 17 * 60])
assert.deepEqual(shiftBand(9 * 60, 8 * 60, -180, 420), [19 * 60, 27 * 60])
assert.deepEqual(shiftBand(4 * 60 + 15, 60, 0, 420), [11 * 60 + 15, 12 * 60 + 15])
assert.deepEqual(shiftBand(22 * 60, 8 * 60, 0, 0), [22 * 60, 30 * 60])
assert.deepEqual(shiftBand(9 * 60, 0, 0, 0), [9 * 60, 33 * 60])

console.log('check-windows: ok')
