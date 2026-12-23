import { todayISODate } from '@/utils/time'

export interface CityInput {
  label: string
  timezone: string
  person?: string
  workStart: number
  workEnd: number
}

export interface RoomCity {
  id: string
  label: string
  timezone: string
  person: string
  workStart: number
  workEnd: number
  sessionId: string | null
  createdAt: number
}

export interface ConfirmedWindow {
  start: number
  end: number
  date?: string
}

export interface RoomMeta {
  slug: string
  name: string
  date: string
  duration: number
  createdAt: number
  expiresAt: number
  confirmed: ConfirmedWindow | null
  confirmedAt: number | null
}

export interface RoomSnapshot {
  room: RoomMeta
  cities: RoomCity[]
  presence: { online: number, sessions: string[] }
  now: number
}

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000
export const MAX_CITIES = 24
export const MIN_DURATION = 15
export const MAX_DURATION = 480
export const DEFAULT_ROOM_NAME = 'untitled-room'
export const SAMPLE_SLUG = 'sample'

const ABBREVIATIONS: Record<string, string> = {
  'san francisco': 'SF',
  'new york': 'NY',
  lisbon: 'LIS',
  berlin: 'BER',
  cairo: 'CAI',
  bengaluru: 'BLR',
  london: 'LON',
  singapore: 'SIN',
  tokyo: 'TYO',
  amsterdam: 'AMS',
  paris: 'PAR',
  dubai: 'DXB',
}

export function cityAbbr(label: string): string {
  return ABBREVIATIONS[label.toLowerCase().trim()] ?? label.slice(0, 3).toUpperCase()
}

const STORAGE_PREFIX = 'terrmin:room:'

const DEMO_CITIES: CityInput[] = [
  { label: 'San Francisco', timezone: 'America/Los_Angeles', person: 'Maya Okonkwo', workStart: 9, workEnd: 17 },
  { label: 'London', timezone: 'Europe/London', person: 'Lena Fischer', workStart: 9, workEnd: 17 },
  { label: 'New York', timezone: 'America/New_York', person: 'Aisha Bello', workStart: 9, workEnd: 17 },
  { label: 'Berlin', timezone: 'Europe/Berlin', person: 'Jonas Weber', workStart: 9, workEnd: 18 },
  { label: 'Dubai', timezone: 'Asia/Dubai', person: 'Omar Haddad', workStart: 10, workEnd: 18 },
  { label: 'Singapore', timezone: 'Asia/Singapore', person: 'Ravi Menon', workStart: 9, workEnd: 18 },
]

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function createRoomSlug(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 8)
  }
  return Math.random().toString(36).slice(2, 10).padEnd(8, '0')
}

export function readRoom(slug: string): RoomSnapshot | null {
  if (!import.meta.client || !slug) return null

  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + slug)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RoomSnapshot
    if (!parsed?.room || !Array.isArray(parsed.cities)) return null
    return parsed
  } catch {
    return null
  }
}

export function writeRoom(snapshot: RoomSnapshot): void {
  if (!import.meta.client) return

  try {
    window.localStorage.setItem(STORAGE_PREFIX + snapshot.room.slug, JSON.stringify(snapshot))
  } catch {
    // Storage can be full or blocked; the in-memory snapshot still works.
  }
}

export function createRoom(input: {
  name: string
  date: string
  duration: number
  cities: CityInput[]
  slug?: string
  persist?: boolean
}): { slug: string, snapshot: RoomSnapshot } {
  const slug = input.slug || createRoomSlug()
  const now = Date.now()
  const cities = input.cities.slice(0, MAX_CITIES).map((city, index) => ({
    id: createId(),
    label: city.label,
    timezone: city.timezone,
    person: city.person || '',
    workStart: city.workStart,
    workEnd: city.workEnd,
    sessionId: index < 3 ? `demo-session-${index + 1}` : null,
    createdAt: now + index,
  }))

  const snapshot: RoomSnapshot = {
    room: {
      slug,
      name: input.name,
      date: input.date,
      duration: input.duration,
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS,
      confirmed: null,
      confirmedAt: null,
    },
    cities,
    presence: {
      online: Math.min(3, cities.length),
      sessions: cities.filter(city => city.sessionId).map(city => city.sessionId!),
    },
    now,
  }

  if (input.persist !== false) writeRoom(snapshot)
  return { slug, snapshot }
}

export function createEmptyRoom(date: string = todayISODate()): RoomSnapshot {
  return createRoom({
    name: DEFAULT_ROOM_NAME,
    date,
    duration: 60,
    cities: [],
  }).snapshot
}

export function createDemoRoom(slug: string, date: string, duration = 60): RoomSnapshot {
  return createRoom({
    name: 'Weekly design critique',
    date,
    duration,
    cities: DEMO_CITIES,
    slug,
    persist: false,
  }).snapshot
}
