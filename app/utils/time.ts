import { fromZonedTime } from 'date-fns-tz'

export interface CityClock {
  timezone: string
  workStart: number
  workEnd: number
}

/** Extra weight applied to local night minutes (23:00–06:00) when a window misses work hours. */
export const NIGHT_WEIGHT = 3
/** A full window closer than this to a work-hour edge is flagged as `edge`, not comfortable. */
export const EDGE_MINUTES = 30
/** Safe integer sentinel for a city with no working range. Never `Infinity`/`MIN_SAFE_INTEGER`. */
const EMPTY_RANGE_MARGIN = -1_000_000
const INSTANCE_DAYS = [-2, -1, 0, 1, 2] as const

export const MINUTES_PER_DAY = 24 * 60

export function mod(value: number, by: number): number {
  return ((value % by) + by) % by
}

export function getOffsetMinutes(timeZone: string, date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(date)

    const raw = parts.find(part => part.type === 'timeZoneName')?.value ?? 'GMT+00:00'
    const match = raw.match(/GMT([+-])(\d{2}):(\d{2})/)
    if (!match) return 0

    const sign = match[1] === '-' ? -1 : 1
    const hours = Number.parseInt(match[2] ?? '0', 10)
    const minutes = Number.parseInt(match[3] ?? '0', 10)

    return sign * (hours * 60 + minutes)
  } catch {
    return 0
  }
}

export function dateFromISODate(date: string): Date {
  return new Date(`${date}T12:00:00Z`)
}

export function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '−' : '+'
  const total = Math.abs(offsetMinutes)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return minutes === 0 ? `UTC${sign}${hours}` : `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`
}

export type TimeFormat = '12h' | '24h'

export function formatClock(minutes: number, format: TimeFormat = '24h'): string {
  const value = mod(Math.round(minutes), MINUTES_PER_DAY)
  const hours = Math.floor(value / 60)
  const rest = value % 60

  if (format === '24h') {
    return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
  }

  const suffix = hours < 12 ? 'AM' : 'PM'
  const hour12 = hours % 12 || 12
  return `${hour12}:${String(rest).padStart(2, '0')} ${suffix}`
}

export function formatRange(start: number, end: number, format: TimeFormat = '24h'): string {
  return `${formatClock(start, format)} – ${formatClock(end, format)}`
}

/** Human label for an IANA zone: `Asia/Jakarta` → `Jakarta`. */
export function zoneLabel(timeZone: string): string {
  const parts = timeZone.split('/')
  return (parts[parts.length - 1] ?? timeZone).replace(/_/g, ' ')
}

/** UTC instant for a room date plus a UTC minute-of-day. */
export function instantAtMinutes(date: string, utcMinutes: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) + utcMinutes * 60_000)
}

/** Short date (`Wed 09 Dec`) of a room instant, rendered in the given zone. */
export function formatDateInZone(date: string, utcMinutes: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone,
  })
    .format(instantAtMinutes(date, utcMinutes))
    .replace(',', '')
}

/** Today's ISO date in the given zone. */
export function todayInZone(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(new Date())
}

/** Compact axis label: `14` on a 24h axis, `2p` on a 12h axis. */
export function formatHourTick(minutes: number, format: TimeFormat = '24h'): string {
  const value = mod(Math.round(minutes), MINUTES_PER_DAY)
  const hours = Math.floor(value / 60)

  if (format === '24h') return String(hours).padStart(2, '0')
  return `${hours % 12 || 12}${hours < 12 ? 'a' : 'p'}`
}

export function todayISODate(offsetDays = 0): string {
  const now = new Date()
  now.setUTCDate(now.getUTCDate() + offsetDays)
  return now.toISOString().slice(0, 10)
}

export function nowUtcMinutes(): number {
  const now = new Date()
  return now.getUTCHours() * 60 + now.getUTCMinutes()
}

export type MinuteRange = [start: number, end: number]

interface Interval {
  start: number
  end: number
}

interface CityTimeline {
  work: Interval[]
  nights: Interval[]
}

export type WindowStatus = 'full' | 'edge' | 'partial' | 'outside'

export interface CityWindowMetrics {
  margin: number
  night: number
  score: number
  status: WindowStatus
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * UTC instant of a wall-clock time in `timeZone`, expressed as minutes from the
 * room's UTC midnight. `wallMinutes` may exceed one day for overnight ranges.
 * Called only while building a timeline, never inside the candidate loop.
 */
function utcMinutesFor(roomDate: string, localDate: string, wallMinutes: number, timeZone: string): number {
  const dayOffset = Math.floor(wallMinutes / MINUTES_PER_DAY)
  const minute = mod(wallMinutes, MINUTES_PER_DAY)
  const wallDate = addDays(localDate, dayOffset)
  const wallClock = `${wallDate}T${pad(Math.floor(minute / 60))}:${pad(minute % 60)}:00`
  const instant = fromZonedTime(wallClock, timeZone).getTime()
  return Math.round((instant - Date.parse(`${roomDate}T00:00:00Z`)) / 60_000)
}

/** Five work/night instances around the room date; DST is resolved by `fromZonedTime`. */
function buildTimeline(city: CityClock, date: string): CityTimeline {
  const work: Interval[] = []
  const nights: Interval[] = []

  for (const dayOffset of INSTANCE_DAYS) {
    const localDate = addDays(date, dayOffset)

    if (city.workStart !== city.workEnd) {
      const endMinutes = city.workEnd > city.workStart
        ? city.workEnd * 60
        : city.workEnd * 60 + MINUTES_PER_DAY

      work.push({
        start: utcMinutesFor(date, localDate, city.workStart * 60, city.timezone),
        end: utcMinutesFor(date, localDate, endMinutes, city.timezone),
      })
    }

    nights.push({
      start: utcMinutesFor(date, localDate, 23 * 60, city.timezone),
      end: utcMinutesFor(date, localDate, 24 * 60 + 6 * 60, city.timezone),
    })
  }

  work.sort((a, b) => a.start - b.start)
  nights.sort((a, b) => a.start - b.start)

  return { work, nights }
}

function marginFor(timeline: CityTimeline, start: number, end: number): number {
  let margin = EMPTY_RANGE_MARGIN

  for (const interval of timeline.work) {
    margin = Math.max(margin, Math.min(start - interval.start, interval.end - end))
  }

  return margin
}

function nightFor(timeline: CityTimeline, start: number, end: number): number {
  let night = 0

  for (const interval of timeline.nights) {
    night += Math.max(0, Math.min(end, interval.end) - Math.max(start, interval.start))
  }

  return night
}

function statusFor(margin: number, duration: number): WindowStatus {
  if (margin >= EDGE_MINUTES) return 'full'
  if (margin >= 0) return 'edge'
  if (margin > -duration) return 'partial'
  return 'outside'
}

function metricsFrom(timeline: CityTimeline, start: number, end: number): CityWindowMetrics {
  const margin = marginFor(timeline, start, end)
  const night = margin < 0 ? nightFor(timeline, start, end) : 0
  const score = margin >= 0 ? margin : margin - NIGHT_WEIGHT * night

  return { margin, night, score, status: statusFor(margin, end - start) }
}

/** Signed margin, night minutes, score, and status for one city and one window. */
export function cityWindowMetrics(
  city: CityClock,
  date: string,
  start: number,
  end: number,
): CityWindowMetrics {
  return metricsFrom(buildTimeline(city, date), start, end)
}

/** Metrics for every city, aligned with the input order. */
export function windowMargins(
  cities: Array<CityClock>,
  date: string,
  start: number,
  end: number,
): CityWindowMetrics[] {
  if (cities.length === 0 || !date || end <= start) return []
  return cities.map(city => cityWindowMetrics(city, date, start, end))
}

/**
 * Human note for the cities that are not fully inside work hours, e.g.
 * `Jakarta outside working hours · Cairo partly outside working hours`.
 * `edge` counts as full, so it never produces a note.
 */
export function uncoveredNote(labels: string[], margins: CityWindowMetrics[]): string | null {
  if (margins.length === 0) return null

  const outside: string[] = []
  const partial: string[] = []

  margins.forEach((metric, index) => {
    const label = labels[index]?.trim() || 'City'
    if (metric.status === 'outside') outside.push(label)
    else if (metric.status === 'partial') partial.push(label)
  })

  const parts: string[] = []
  if (outside.length > 0) parts.push(`${outside.join(', ')} outside working hours`)
  if (partial.length > 0) parts.push(`${partial.join(', ')} partly outside working hours`)

  return parts.length > 0 ? parts.join(' · ') : null
}

export interface WindowOption {
  start: number
  end: number
  available: number
  total: number
  full: boolean
}

export interface ComputeWindowOptions {
  step?: number
  now?: number
}

interface ScoredWindow {
  start: number
  end: number
  fullCount: number
  minScore: number
  sumScore: number
}

/**
 * Scores every aligned meeting slot with one signed margin per city.
 *
 * `m >= 0` means fully inside working hours; a larger margin is more central.
 * `m < 0` is penalised by local night minutes (23:00–06:00) so a small
 * deviation in the evening can beat a graveyard slot.
 *
 * Order: fullCount ↓ → min(score) ↓ → sum(score) ↓ → start ↑.
 * `start` is unique, so the result is stable regardless of city order.
 */
export function computeWindows(
  cities: Array<CityClock>,
  date: string,
  duration: number,
  options: ComputeWindowOptions = {},
): WindowOption[] {
  if (cities.length === 0 || !date || duration <= 0 || duration > MINUTES_PER_DAY) return []

  const step = options.step ?? 15
  if (!Number.isFinite(step) || step <= 0) return []

  const timelines = cities.map(city => buildTimeline(city, date))
  const stepMs = step * 60_000
  const cutoff = typeof options.now === 'number' && Number.isFinite(options.now)
    ? Math.ceil(options.now / stepMs) * stepMs
    : Number.NEGATIVE_INFINITY
  const roomStart = Date.parse(`${date}T00:00:00Z`)
  const scored: ScoredWindow[] = []

  for (let start = 0; start + duration <= MINUTES_PER_DAY; start += step) {
    if (roomStart + start * 60_000 < cutoff) continue

    const end = start + duration
    let fullCount = 0
    let minScore = Number.POSITIVE_INFINITY
    let sumScore = 0

    for (const timeline of timelines) {
      const margin = marginFor(timeline, start, end)
      const score = margin >= 0
        ? margin
        : margin - NIGHT_WEIGHT * nightFor(timeline, start, end)

      if (margin >= 0) fullCount++
      minScore = Math.min(minScore, score)
      sumScore += score
    }

    scored.push({ start, end, fullCount, minScore, sumScore })
  }

  scored.sort(
    (a, b) =>
      b.fullCount - a.fullCount
      || b.minScore - a.minScore
      || b.sumScore - a.sumScore
      || a.start - b.start,
  )

  return scored.map(item => ({
    start: item.start,
    end: item.end,
    available: item.fullCount,
    total: cities.length,
    full: item.fullCount >= cities.length,
  }))
}

/** How many of the given cities are fully inside working hours for this UTC window. */
export function availableInWindow(
  cities: Array<CityClock>,
  date: string,
  start: number,
  end: number,
): number {
  if (cities.length === 0 || !date || end <= start) return 0

  let available = 0
  for (const city of cities) {
    const timeline = buildTimeline(city, date)
    if (marginFor(timeline, start, end) >= 0) available++
  }
  return available
}

export interface BandSegment {
  start: number
  end: number
}

/** Clips a local-time range into the visible axis window, returning drawable segments. */
export function clipToAxis(start: number, end: number, axisStart: number, axisSpan: number): BandSegment[] {
  const axisEnd = axisStart + axisSpan
  const segments: BandSegment[] = []

  const pieces: MinuteRange[] = end > MINUTES_PER_DAY
    ? [[start, MINUTES_PER_DAY], [0, end - MINUTES_PER_DAY]]
    : [[start, end]]

  for (const [pieceStart, pieceEnd] of pieces) {
    const from = Math.max(pieceStart, axisStart)
    const to = Math.min(pieceEnd, axisEnd)
    if (to > from) segments.push({ start: from, end: to })
  }
  return segments
}

export function shiftToLocal(utcMinutes: number, offsetMinutes: number): number {
  return mod(utcMinutes + offsetMinutes, MINUTES_PER_DAY)
}

/**
 * Projects a city-local band onto the viewer's shared axis.
 * `startMinutes` is wall-clock time in the city, `lengthMinutes` the band length.
 * The end may exceed the day; callers clip with `clipToAxis`.
 */
export function shiftBand(
  startMinutes: number,
  lengthMinutes: number,
  cityOffset: number,
  viewerOffset: number,
): MinuteRange {
  const start = mod(startMinutes - cityOffset + viewerOffset, MINUTES_PER_DAY)
  const length = mod(lengthMinutes, MINUTES_PER_DAY) || MINUTES_PER_DAY
  return [start, start + length]
}
