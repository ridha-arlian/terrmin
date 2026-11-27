import type { CityInput, RoomSnapshot } from '@/utils/room'
import { createDemoRoom, readRoom, writeRoom } from '@/utils/room'
import { todayISODate } from '@/utils/time'

const SESSION_KEY = 'terrmin:session'

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function readSessionId(): string {
  if (!import.meta.client) return ''

  try {
    const existing = window.localStorage.getItem(SESSION_KEY)
    if (existing) return existing

    const created = createId()
    window.localStorage.setItem(SESSION_KEY, created)
    return created
  } catch {
    return createId()
  }
}

export function sessionColor(sessionId: string | null): string {
  if (!sessionId) return 'var(--faint)'
  let hash = 0
  for (let index = 0; index < sessionId.length; index++) {
    hash = sessionId.charCodeAt(index) + ((hash << 5) - hash)
  }
  return `hsl(${Math.abs(hash) % 360}, 62%, 46%)`
}

export function useRoomDemo(getSlug: () => string) {
  const snapshot = ref<RoomSnapshot | null>(null)
  const sessionId = ref('')
  const pending = ref(true)
  const expired = ref(false)
  const now = ref(0)

  let clock: ReturnType<typeof setInterval> | null = null

  function persist() {
    const current = snapshot.value
    if (!current) return

    current.now = Date.now()
    writeRoom(current)
  }

  function clearConfirmation() {
    const current = snapshot.value
    if (!current) return
    current.room.confirmed = null
    current.room.confirmedAt = null
  }

  function load() {
    const slug = getSlug()
    if (!slug) {
      pending.value = false
      expired.value = true
      return
    }

    const stored = readRoom(slug)
    const room = stored ?? createDemoRoom(slug, todayISODate())

    if (room.room.expiresAt <= Date.now()) {
      snapshot.value = null
      expired.value = true
    } else {
      snapshot.value = room
      expired.value = false
      if (!stored) persist()
    }

    pending.value = false
  }

  async function addCity(input: CityInput) {
    const current = snapshot.value
    if (!current) return

    current.cities.push({
      id: createId(),
      label: input.label,
      timezone: input.timezone,
      person: input.person || '',
      workStart: input.workStart,
      workEnd: input.workEnd,
      sessionId: sessionId.value || null,
      createdAt: Date.now(),
    })

    if (sessionId.value && !current.presence.sessions.includes(sessionId.value)) {
      current.presence.sessions.push(sessionId.value)
      current.presence.online = current.presence.sessions.length
    }

    clearConfirmation()
    persist()
  }

  async function removeCity(cityId: string) {
    const current = snapshot.value
    if (!current) return

    current.cities = current.cities.filter(city => city.id !== cityId)
    clearConfirmation()
    persist()
  }

  async function setDuration(duration: number) {
    const current = snapshot.value
    if (!current) return

    current.room.duration = duration
    clearConfirmation()
    persist()
  }

  async function confirmWindow(start: number, end: number) {
    const current = snapshot.value
    if (!current) return

    current.room.confirmed = { start, end }
    current.room.confirmedAt = Date.now()
    persist()
  }

  async function clearConfirm() {
    clearConfirmation()
    persist()
  }

  onMounted(() => {
    sessionId.value = readSessionId()
    now.value = Date.now()
    load()

    clock = setInterval(() => {
      now.value = Date.now()
    }, 1000)
  })

  onUnmounted(() => {
    if (clock) clearInterval(clock)
  })

  return {
    snapshot,
    sessionId,
    pending,
    expired,
    now,
    refresh: load,
    addCity,
    removeCity,
    setDuration,
    confirmWindow,
    clearConfirm,
  }
}
