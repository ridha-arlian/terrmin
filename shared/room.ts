export interface CityInput {
  label: string
  timezone: string
  person?: string
  workStart: number
  workEnd: number
}

export type RoomCityKind = 'city' | 'viewer'

export interface RoomCity {
  id: string
  label: string
  timezone: string
  person: string
  workStart: number
  workEnd: number
  sessionId: string | null
  createdAt: number
  kind?: RoomCityKind
}

export interface StoredRoomCity extends RoomCity {
  kind: RoomCityKind
  hidden: boolean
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

export interface RoomState {
  room: RoomMeta
  cities: StoredRoomCity[]
}

export interface CreateRoomInput {
  name: string
  date: string
  duration: number
  cities: CityInput[]
}

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000
export const MAX_CITIES = 24
export const MIN_DURATION = 15
export const MAX_DURATION = 480
export const DEFAULT_ROOM_NAME = 'untitled-room'
export const SAMPLE_SLUG = 'sample'
export const MIN_ROOM_NAME_LENGTH = 2
export const MAX_ROOM_NAME_LENGTH = 80
export const MAX_CITY_LABEL_LENGTH = 80
export const MAX_PERSON_LENGTH = 48

export const MAX_CREATE_BODY_BYTES = 16 * 1024
export const MAX_MUTATE_BODY_BYTES = 16 * 1024
export const MAX_WS_MESSAGE_BYTES = 4096
export const MAX_WS_CONNECTIONS = 32
export const MAX_WS_CONNECTIONS_PER_SESSION = 4

export const RATE_LIMITS = {
  create: { scope: 'create', limit: 5, windowMs: 10 * 60_000 },
  get: { scope: 'get', limit: 120, windowMs: 60_000 },
  wsUpgrade: { scope: 'ws_upgrade', limit: 30, windowMs: 60_000 },
  mutate: { scope: 'mutate', limit: 60, windowMs: 10_000 },
  wsMessage: { scope: 'ws_message', limit: 30, windowMs: 10_000 },
} as const

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfter: number
}

export interface RateLimitConfig {
  limit: number
  windowMs: number
}

export type RoomAction =
  | { type: 'city.add', input: CityInput }
  | { type: 'city.addMany', inputs: CityInput[] }
  | { type: 'city.remove', cityId: string }
  | { type: 'city.person', cityId: string, person: string }
  | { type: 'city.hours', cityId: string, workStart: number, workEnd: number }
  | { type: 'room.rename', name: string }
  | { type: 'room.duration', duration: number }
  | { type: 'room.confirm', start: number, end: number, date: string }
  | { type: 'room.clearConfirm' }
  | {
    type: 'viewer.upsert'
    label: string
    timezone: string
    person: string
    workStart: number
    workEnd: number
    visible: boolean
  }
  | { type: 'viewer.remove' }

export interface RoomActionError {
  ok: false
  status: number
  code: string
  message: string
  retryAfter?: number
}

export type RoomActionResult = { ok: true, state: RoomState } | RoomActionError

export type RoomServerMessage =
  | { type: 'snapshot', snapshot: RoomSnapshot }
  | { type: 'ack', id: string | number }
  | { type: 'pong' }
  | {
    type: 'error'
    id?: string | number | null
    code: string
    message: string
    retryAfter?: number
  }

export interface RoomClientActionMessage {
  type: 'action'
  id?: string | number
  action: unknown
}

export interface RoomClientPingMessage {
  type: 'ping'
}

export type RoomClientMessage = RoomClientActionMessage | RoomClientPingMessage

const SLUG_RE = /^[a-z0-9]{6,32}$/
const SESSION_RE = /^[A-Za-z0-9_-]{8,64}$/
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function isValidRoomSlug(value: unknown): value is string {
  return typeof value === 'string'
    && value !== SAMPLE_SLUG
    && SLUG_RE.test(value)
}

export function isValidSessionId(value: unknown): value is string {
  return typeof value === 'string' && SESSION_RE.test(value)
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(0)
    return true
  }
  catch {
    return false
  }
}

export function isHour(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23
}

export function isDuration(value: unknown): value is number {
  return typeof value === 'number'
    && Number.isInteger(value)
    && value >= MIN_DURATION
    && value <= MAX_DURATION
}

export function zoneLabelFromTimezone(timezone: string): string {
  const parts = timezone.split('/')
  return (parts[parts.length - 1] ?? timezone).replace(/_/g, ' ')
}

export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length > maxLength) return null
  return trimmed
}

function normalizeCityInput(raw: unknown): CityInput | null {
  if (!raw || typeof raw !== 'object') return null
  const input = raw as Record<string, unknown>
  const label = cleanText(input.label, MAX_CITY_LABEL_LENGTH)
  const person = input.person === undefined ? '' : cleanText(input.person, MAX_PERSON_LENGTH)
  if (!label || person === null || !isValidTimeZone(input.timezone)) return null
  if (!isHour(input.workStart) || !isHour(input.workEnd)) return null
  return {
    label,
    timezone: input.timezone,
    person,
    workStart: input.workStart,
    workEnd: input.workEnd,
  }
}

export function parseCreateRoomInput(raw: unknown, now: number = Date.now()): CreateRoomInput | null {
  const input = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}

  const name = input.name === undefined
    ? DEFAULT_ROOM_NAME
    : cleanText(input.name, MAX_ROOM_NAME_LENGTH)
  if (name === null) return null
  const roomName = name || DEFAULT_ROOM_NAME

  const date = input.date === undefined
    ? new Date(now).toISOString().slice(0, 10)
    : input.date
  if (!isValidISODate(date)) return null

  const duration = input.duration === undefined ? 60 : input.duration
  if (!isDuration(duration)) return null

  const rawCities = input.cities === undefined ? [] : input.cities
  if (!Array.isArray(rawCities) || rawCities.length > MAX_CITIES) return null
  const cities: CityInput[] = []
  for (const rawCity of rawCities) {
    const city = normalizeCityInput(rawCity)
    if (!city) return null
    cities.push(city)
  }

  return { name: roomName, date, duration, cities }
}

export function normalizeRoomAction(raw: unknown): RoomAction | null {
  if (!raw || typeof raw !== 'object') return null
  const action = raw as Record<string, unknown>

  switch (action.type) {
    case 'city.add': {
      const input = normalizeCityInput(action.input)
      return input ? { type: 'city.add', input } : null
    }
    case 'city.addMany': {
      if (!Array.isArray(action.inputs) || action.inputs.length < 1 || action.inputs.length > MAX_CITIES) {
        return null
      }
      const inputs: CityInput[] = []
      for (const rawInput of action.inputs) {
        const input = normalizeCityInput(rawInput)
        if (!input) return null
        inputs.push(input)
      }
      return { type: 'city.addMany', inputs }
    }
    case 'city.remove': {
      const cityId = cleanText(action.cityId, 64)
      return cityId ? { type: 'city.remove', cityId } : null
    }
    case 'city.person': {
      const cityId = cleanText(action.cityId, 64)
      const person = cleanText(action.person, MAX_PERSON_LENGTH)
      return cityId && person !== null ? { type: 'city.person', cityId, person } : null
    }
    case 'city.hours': {
      const cityId = cleanText(action.cityId, 64)
      if (!cityId || !isHour(action.workStart) || !isHour(action.workEnd)) return null
      return { type: 'city.hours', cityId, workStart: action.workStart, workEnd: action.workEnd }
    }
    case 'room.rename': {
      const name = cleanText(action.name, MAX_ROOM_NAME_LENGTH)
      if (!name || name.length < MIN_ROOM_NAME_LENGTH) return null
      return { type: 'room.rename', name }
    }
    case 'room.duration': {
      return isDuration(action.duration) ? { type: 'room.duration', duration: action.duration } : null
    }
    case 'room.confirm': {
      if (!isValidISODate(action.date)) return null
      if (typeof action.start !== 'number' || !Number.isInteger(action.start)) return null
      if (typeof action.end !== 'number' || !Number.isInteger(action.end)) return null
      if (action.start < 0 || action.end > 24 * 60 || action.end <= action.start) return null
      return {
        type: 'room.confirm',
        start: action.start,
        end: action.end,
        date: action.date,
      }
    }
    case 'room.clearConfirm':
      return { type: 'room.clearConfirm' }
    case 'viewer.upsert': {
      if (!isValidTimeZone(action.timezone)) return null
      const person = cleanText(action.person, MAX_PERSON_LENGTH)
      const label = action.label === undefined ? null : cleanText(action.label, MAX_CITY_LABEL_LENGTH)
      if (person === null || label === null || !label) return null
      if (!isHour(action.workStart) || !isHour(action.workEnd)) return null
      if (typeof action.visible !== 'boolean') return null
      return {
        type: 'viewer.upsert',
        label,
        timezone: action.timezone,
        person,
        workStart: action.workStart,
        workEnd: action.workEnd,
        visible: action.visible,
      }
    }
    case 'viewer.remove':
      return { type: 'viewer.remove' }
    default:
      return null
  }
}

export function createRoomState(slug: string, input: CreateRoomInput, now: number): RoomState {
  const cities: StoredRoomCity[] = input.cities.slice(0, MAX_CITIES).map((city, index) => ({
    id: createId('c'),
    label: city.label,
    timezone: city.timezone,
    person: city.person || '',
    workStart: city.workStart,
    workEnd: city.workEnd,
    sessionId: null,
    createdAt: now + index,
    kind: 'city',
    hidden: false,
  }))

  return {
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
  }
}

function cloneState(state: RoomState): RoomState {
  return {
    room: {
      ...state.room,
      confirmed: state.room.confirmed ? { ...state.room.confirmed } : null,
    },
    cities: state.cities.map(city => ({ ...city })),
  }
}

function actionError(status: number, code: string, message: string): RoomActionError {
  return { ok: false, status, code, message }
}

export function reduceRoomAction(
  state: RoomState,
  sessionId: string,
  rawAction: unknown,
  now: number = Date.now(),
): RoomActionResult {
  const action = normalizeRoomAction(rawAction)
  if (!action) return actionError(400, 'invalid_action', 'That change is not valid.')

  const next = cloneState(state)

  if (action.type === 'room.clearConfirm') {
    next.room.confirmed = null
    next.room.confirmedAt = null
    return { ok: true, state: next }
  }

  if (next.room.confirmed) {
    return actionError(409, 'room_locked', 'This room is locked. Unlock the window to edit.')
  }

  switch (action.type) {
    case 'city.add': {
      if (next.cities.filter(city => !city.hidden).length >= MAX_CITIES) {
        return actionError(409, 'room_full', `Rooms hold at most ${MAX_CITIES} city clocks.`)
      }
      next.cities.push({
        id: createId('c'),
        label: action.input.label,
        timezone: action.input.timezone,
        person: action.input.person || '',
        workStart: action.input.workStart,
        workEnd: action.input.workEnd,
        sessionId,
        createdAt: now,
        kind: 'city',
        hidden: false,
      })
      return { ok: true, state: next }
    }

    case 'city.addMany': {
      const visibleCount = next.cities.filter(city => !city.hidden).length
      if (visibleCount + action.inputs.length > MAX_CITIES) {
        return actionError(409, 'room_full', `Rooms hold at most ${MAX_CITIES} city clocks.`)
      }
      action.inputs.forEach((input, index) => {
        next.cities.push({
          id: createId('c'),
          label: input.label,
          timezone: input.timezone,
          person: input.person || '',
          workStart: input.workStart,
          workEnd: input.workEnd,
          sessionId,
          createdAt: now + index,
          kind: 'city',
          hidden: false,
        })
      })
      return { ok: true, state: next }
    }

    case 'city.remove': {
      const city = next.cities.find(item => item.id === action.cityId)
      if (!city) return { ok: true, state: next }
      if (city.kind === 'viewer' && city.sessionId !== sessionId) {
        return actionError(403, 'forbidden', 'That time zone belongs to another person.')
      }
      next.cities = next.cities.filter(item => item.id !== action.cityId)
      return { ok: true, state: next }
    }

    case 'city.person': {
      const city = next.cities.find(item => item.id === action.cityId)
      if (!city) return { ok: true, state: next }
      if (city.kind === 'viewer' && city.sessionId !== sessionId) {
        return actionError(403, 'forbidden', 'That time zone belongs to another person.')
      }
      city.person = action.person
      return { ok: true, state: next }
    }

    case 'city.hours': {
      const city = next.cities.find(item => item.id === action.cityId)
      if (!city) return { ok: true, state: next }
      if (city.kind === 'viewer' && city.sessionId !== sessionId) {
        return actionError(403, 'forbidden', 'That time zone belongs to another person.')
      }
      city.workStart = action.workStart
      city.workEnd = action.workEnd
      return { ok: true, state: next }
    }

    case 'room.rename': {
      next.room.name = action.name
      return { ok: true, state: next }
    }

    case 'room.duration': {
      next.room.duration = action.duration
      return { ok: true, state: next }
    }

    case 'room.confirm': {
      if (action.end - action.start !== next.room.duration) {
        return actionError(400, 'invalid_action', 'The window length does not match the room.')
      }
      next.room.confirmed = {
        start: action.start,
        end: action.end,
        date: action.date,
      }
      next.room.confirmedAt = now
      return { ok: true, state: next }
    }

    case 'viewer.upsert': {
      const existing = next.cities.find(
        city => city.kind === 'viewer' && city.sessionId === sessionId,
      )

      if (!action.visible) {
        next.cities = next.cities.filter(
          city => !(city.kind === 'viewer' && city.sessionId === sessionId),
        )
        return { ok: true, state: next }
      }

      if (!existing || existing.hidden) {
        if (next.cities.filter(city => !city.hidden).length >= MAX_CITIES) {
          return actionError(409, 'room_full', `Rooms hold at most ${MAX_CITIES} city clocks.`)
        }
      }

      if (existing) {
        existing.label = action.label
        existing.timezone = action.timezone
        existing.person = action.person
        existing.workStart = action.workStart
        existing.workEnd = action.workEnd
        existing.hidden = false
      }
      else {
        next.cities.push({
          id: createId('v'),
          label: action.label,
          timezone: action.timezone,
          person: action.person,
          workStart: action.workStart,
          workEnd: action.workEnd,
          sessionId,
          createdAt: now,
          kind: 'viewer',
          hidden: false,
        })
      }
      return { ok: true, state: next }
    }

    case 'viewer.remove': {
      next.cities = next.cities.filter(
        city => !(city.kind === 'viewer' && city.sessionId === sessionId),
      )
      return { ok: true, state: next }
    }
  }
}

export function toRoomSnapshot(
  state: RoomState,
  presence: { online: number, sessions: string[] },
  now: number = Date.now(),
): RoomSnapshot {
  return {
    room: {
      ...state.room,
      confirmed: state.room.confirmed ? { ...state.room.confirmed } : null,
    },
    cities: state.cities
      .filter(city => !city.hidden)
      .map(({ hidden: _hidden, ...city }) => city),
    presence,
    now,
  }
}

function createId(prefix: string): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
