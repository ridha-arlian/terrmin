interface CityClock {
  timezone: string
  workStart: number
  workEnd: number
}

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

export function formatClock(minutes: number): string {
  const value = mod(Math.round(minutes), MINUTES_PER_DAY)
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

export function formatRange(start: number, end: number): string {
  return `${formatClock(start)} – ${formatClock(end)}`
}

export function formatRoomDate(date: string): string {
  const parsed = dateFromISODate(date)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

export function formatRoomDateShort(date: string): string {
  const parsed = dateFromISODate(date)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  })
    .format(parsed)
    .toUpperCase()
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

function workingRangesForOffset(offsetMinutes: number, workStart: number, workEnd: number): MinuteRange[] {
  if (workStart === workEnd) return []

  const start = mod(workStart * 60 - offsetMinutes, MINUTES_PER_DAY)
  const length = mod((workEnd - workStart) * 60, MINUTES_PER_DAY)

  if (start + length <= MINUTES_PER_DAY) return [[start, start + length]]
  return [[start, MINUTES_PER_DAY], [0, start + length - MINUTES_PER_DAY]]
}

function intersectRanges(a: MinuteRange[], b: MinuteRange[]): MinuteRange[] {
  const result: MinuteRange[] = []
  for (const [aStart, aEnd] of a) {
    for (const [bStart, bEnd] of b) {
      const start = Math.max(aStart, bStart)
      const end = Math.min(aEnd, bEnd)
      if (end > start) result.push([start, end])
    }
  }
  return result.sort((x, y) => x[0] - y[0])
}

export function cityWorkingRanges(city: CityClock, date: string): MinuteRange[] {
  return workingRangesForOffset(getOffsetMinutes(city.timezone, dateFromISODate(date)), city.workStart, city.workEnd)
}

export function sharedWorkingRanges(
  cities: Array<CityClock>,
  date: string,
): MinuteRange[] {
  if (cities.length === 0) return []

  let ranges: MinuteRange[] = [[0, MINUTES_PER_DAY]]
  for (const city of cities) {
    ranges = intersectRanges(ranges, cityWorkingRanges(city, date))
    if (ranges.length === 0) return []
  }
  return ranges
}

export interface WindowOption {
  start: number
  end: number
  available: number
  total: number
  full: boolean
}

/** Scores every 15-minute-aligned meeting slot by how many cities are inside working hours. */
export function computeWindows(
  cities: Array<CityClock>,
  date: string,
  duration: number,
  step = 15,
): WindowOption[] {
  if (cities.length === 0 || duration <= 0 || duration > MINUTES_PER_DAY) return []

  const coverage = new Int16Array(MINUTES_PER_DAY)
  for (const city of cities) {
    for (const [start, end] of cityWorkingRanges(city, date)) {
      for (let minute = Math.floor(start); minute < Math.ceil(end); minute++) {
        coverage[mod(minute, MINUTES_PER_DAY)] = (coverage[mod(minute, MINUTES_PER_DAY)] ?? 0) + 1
      }
    }
  }

  const prefix = new Int32Array(MINUTES_PER_DAY + 1)
  for (let minute = 0; minute < MINUTES_PER_DAY; minute++) {
    prefix[minute + 1] = (prefix[minute] ?? 0) + (coverage[minute] ?? 0)
  }

  const windows: WindowOption[] = []
  for (let start = 0; start + duration <= MINUTES_PER_DAY; start += step) {
    const covered = (prefix[start + duration] ?? 0) - (prefix[start] ?? 0)
    const available = Math.round(covered / duration)
    windows.push({
      start,
      end: start + duration,
      available,
      total: cities.length,
      full: available >= cities.length,
    })
  }

  return windows.sort(
    (a, b) => Number(b.full) - Number(a.full) || b.available - a.available || a.start - b.start,
  )
}

/** How many of the given cities are fully inside working hours for this UTC window. */
export function availableInWindow(
  cities: Array<CityClock>,
  date: string,
  start: number,
  end: number,
): number {
  const length = end - start
  if (length <= 0) return 0

  let available = 0
  for (const city of cities) {
    let covered = 0
    for (const [rangeStart, rangeEnd] of cityWorkingRanges(city, date)) {
      covered += Math.max(0, Math.min(end, rangeEnd) - Math.max(start, rangeStart))
    }
    if (covered >= length) available++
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
