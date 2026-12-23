import type { CityInput, RoomSnapshot } from '@/utils/room'
import { createDemoRoom, readRoom, SAMPLE_SLUG, writeRoom } from '@/utils/room'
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
  const gone = ref(false)
  const now = ref(0)
  const locked = computed(() => Boolean(snapshot.value?.room.confirmed))

  let clock: ReturnType<typeof setInterval> | null = null
  let ephemeral = false

  function persist() {
    const current = snapshot.value
    if (!current || ephemeral) return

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

    snapshot.value = null
    expired.value = false
    gone.value = false
    ephemeral = false
    pending.value = true

    if (!slug) {
      pending.value = false
      gone.value = true
      return
    }

    if (slug === SAMPLE_SLUG) {
      snapshot.value = createDemoRoom(slug, todayISODate())
      ephemeral = true
      pending.value = false
      return
    }

    const stored = readRoom(slug)

    if (!stored) {
      pending.value = false
      gone.value = true
      return
    }

    if (stored.room.expiresAt <= Date.now()) {
      pending.value = false
      expired.value = true
      return
    }

    snapshot.value = stored
    pending.value = false
  }

  async function addCity(input: CityInput) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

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

    persist()
  }

  async function removeCity(cityId: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    current.cities = current.cities.filter(city => city.id !== cityId)
    persist()
  }

  async function setCityPerson(cityId: string, person: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    const city = current.cities.find(item => item.id === cityId)
    if (!city) return

    city.person = person.trim().slice(0, 48)
    persist()
  }

  async function setCityHours(cityId: string, workStart: number, workEnd: number) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    const city = current.cities.find(item => item.id === cityId)
    if (!city) return

    const clamp = (value: number) => Math.min(23, Math.max(0, Math.trunc(Number(value))))
    city.workStart = clamp(workStart)
    city.workEnd = clamp(workEnd)
    persist()
  }

  function renameRoom(name: string) {
    const current = snapshot.value
    if (!current) return

    current.room.name = name
    persist()
  }

  async function setDuration(duration: number) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    current.room.duration = duration
    persist()
  }

  async function confirmWindow(start: number, end: number, date: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    current.room.confirmed = { start, end, date }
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
    gone,
    now,
    locked,
    refresh: load,
    addCity,
    removeCity,
    setCityPerson,
    setCityHours,
    renameRoom,
    setDuration,
    confirmWindow,
    clearConfirm,
  }
}
