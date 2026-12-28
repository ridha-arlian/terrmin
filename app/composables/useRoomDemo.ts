import { toast } from 'vue-sonner'
import type { CityInput, RoomAction, RoomSnapshot } from '@/utils/room'
import { createDemoRoom, SAMPLE_SLUG } from '@/utils/room'
import { RoomApiError, roomApiRequest, roomErrorMessage } from '@/utils/roomApi'
import { todayISODate, zoneLabel } from '@/utils/time'
import {
  readStoredViewerProfile,
  readStoredViewerZone,
  VIEWER_SYNC_EVENT,
} from '@/utils/viewerSync'

const SESSION_KEY = 'terrmin:session'
const POLL_INTERVAL_MS = 4000
const PING_INTERVAL_MS = 25_000
const MAX_RECONNECT_DELAY_MS = 15_000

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
  }
  catch {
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
  let disposed = false
  let generation = 0
  let socket: WebSocket | null = null
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  let reconnectAttempts = 0
  let viewerSyncInFlight = false
  let viewerSyncQueued = false
  let lastViewerSignature = ''

  function clearPing() {
    if (pingTimer) {
      clearInterval(pingTimer)
      pingTimer = null
    }
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  function stopRealtime() {
    stopPolling()
    clearPing()
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      const current = socket
      socket = null
      current.onopen = null
      current.onmessage = null
      current.onerror = null
      current.onclose = null
      try {
        current.close()
      }
      catch {
        // Socket already closed.
      }
    }
  }

  function applySnapshot(next: RoomSnapshot) {
    const own = sessionId.value
    snapshot.value = {
      ...next,
      cities: next.cities.filter(
        city => !(city.kind === 'viewer' && own && city.sessionId === own),
      ),
    }
  }

  function markExpired(gen: number) {
    if (gen !== generation) return
    stopRealtime()
    snapshot.value = null
    expired.value = true
    gone.value = false
    pending.value = false
  }

  function markGone(gen: number) {
    if (gen !== generation) return
    stopRealtime()
    snapshot.value = null
    gone.value = true
    expired.value = false
    pending.value = false
  }

  function isExpiredError(error: unknown): boolean {
    return error instanceof RoomApiError && (error.status === 410 || error.code === 'room_expired')
  }

  function isGoneError(error: unknown): boolean {
    return error instanceof RoomApiError && (error.status === 404 || error.code === 'room_not_found')
  }

  function handleRoomFailure(error: unknown, gen: number): boolean {
    if (gen !== generation) return true
    if (isExpiredError(error)) {
      markExpired(gen)
      return true
    }
    if (isGoneError(error)) {
      markGone(gen)
      return true
    }
    return false
  }

  function startPing(ws: WebSocket, gen: number) {
    clearPing()
    pingTimer = setInterval(() => {
      if (gen !== generation || socket !== ws || ws.readyState !== WebSocket.OPEN) return
      try {
        ws.send(JSON.stringify({ type: 'ping' }))
      }
      catch {
        // Close event handles reconnect.
      }
    }, PING_INTERVAL_MS)
  }

  function startPolling(slug: string, gen: number) {
    if (pollTimer) return

    const poll = async () => {
      if (gen !== generation || disposed) return
      try {
        const next = await roomApiRequest<RoomSnapshot>(
          `/api/rooms/${encodeURIComponent(slug)}?session=${encodeURIComponent(sessionId.value)}`,
          { cache: 'no-store' },
        )
        if (gen !== generation || disposed) return
        if (next.room.expiresAt <= Date.now()) {
          markExpired(gen)
          return
        }
        applySnapshot(next)
        pending.value = false
      }
      catch (error) {
        if (gen !== generation || disposed) return
        handleRoomFailure(error, gen)
      }
    }

    void poll()
    pollTimer = setInterval(poll, POLL_INTERVAL_MS)
  }

  function connectSocket(slug: string, gen: number) {
    if (gen !== generation || disposed) return
    if (typeof WebSocket === 'undefined') {
      startPolling(slug, gen)
      return
    }

    stopRealtime()
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${window.location.host}/api/rooms/${encodeURIComponent(slug)}/ws?session=${encodeURIComponent(sessionId.value)}`

    let ws: WebSocket
    try {
      ws = new WebSocket(url)
    }
    catch {
      startPolling(slug, gen)
      return
    }
    socket = ws

    ws.onopen = () => {
      if (gen !== generation || disposed) {
        ws.close()
        return
      }
      reconnectAttempts = 0
      stopPolling()
      startPing(ws, gen)
    }

    ws.onmessage = (event) => {
      if (gen !== generation || disposed) return
      let message: any
      try {
        message = JSON.parse(String(event.data))
      }
      catch {
        return
      }

      if (message?.type === 'snapshot' && message.snapshot?.room) {
        if (message.snapshot.room.expiresAt <= Date.now()) {
          markExpired(gen)
          return
        }
        applySnapshot(message.snapshot as RoomSnapshot)
        pending.value = false
      }
      else if (message?.type === 'error' && message.code === 'room_expired') {
        markExpired(gen)
      }
    }

    ws.onerror = () => {
      // onclose schedules reconnection and polling.
    }

    ws.onclose = (event) => {
      if (gen !== generation || disposed) return
      clearPing()
      if (socket === ws) socket = null

      if (event.code === 4001 || event.reason === 'room_expired') {
        markExpired(gen)
        return
      }

      startPolling(slug, gen)
      reconnectAttempts += 1
      const delay = Math.min(
        MAX_RECONNECT_DELAY_MS,
        1000 * 2 ** Math.min(reconnectAttempts - 1, 4),
      )
      reconnectTimer = setTimeout(() => {
        if (gen === generation && !disposed) connectSocket(slug, gen)
      }, delay)
    }
  }

  function startRealtime(slug: string, gen: number) {
    connectSocket(slug, gen)
  }

  async function fetchInitial(slug: string, gen: number) {
    try {
      const next = await roomApiRequest<RoomSnapshot>(
        `/api/rooms/${encodeURIComponent(slug)}?session=${encodeURIComponent(sessionId.value)}`,
        { cache: 'no-store' },
      )
      if (gen !== generation || disposed) return
      if (next.room.expiresAt <= Date.now()) {
        markExpired(gen)
        return
      }
      applySnapshot(next)
      pending.value = false
      startRealtime(slug, gen)
      queueViewerSync()
    }
    catch (error) {
      if (gen !== generation || disposed) return
      if (handleRoomFailure(error, gen)) return
      reconnectTimer = setTimeout(() => {
        if (gen === generation && !disposed) void fetchInitial(slug, gen)
      }, 2000)
    }
  }

  function load() {
    const slug = getSlug()
    generation += 1
    const gen = generation

    stopRealtime()
    snapshot.value = null
    expired.value = false
    gone.value = false
    ephemeral = false
    pending.value = true
    reconnectAttempts = 0
    lastViewerSignature = ''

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

    void fetchInitial(slug, gen)
  }

  async function pushViewerProfile() {
    const slug = getSlug()
    if (!slug || slug === SAMPLE_SLUG || ephemeral || !sessionId.value) return
    if (!snapshot.value || pending.value) return

    const profile = readStoredViewerProfile()
    let action: RoomAction
    let signature: string

    if (!profile) {
      action = { type: 'viewer.remove' }
      signature = 'viewer.remove'
    }
    else {
      const timezone = readStoredViewerZone()
      const visible = profile.hidden !== true
      action = {
        type: 'viewer.upsert',
        label: zoneLabel(timezone).slice(0, 80) || 'Local',
        timezone,
        person: profile.person.slice(0, 48),
        workStart: profile.workStart,
        workEnd: profile.workEnd,
        visible,
      }
      signature = JSON.stringify(action)
    }
    if (signature === lastViewerSignature) return
    lastViewerSignature = signature

    const gen = generation
    try {
      const next = await roomApiRequest<RoomSnapshot>(
        `/api/rooms/${encodeURIComponent(slug)}/mutate`,
        {
          method: 'POST',
          body: JSON.stringify({ sessionId: sessionId.value, action }),
        },
      )
      if (gen !== generation || disposed || getSlug() !== slug) return
      applySnapshot(next)
    }
    catch (error) {
      if (gen !== generation || disposed) return
      lastViewerSignature = ''
      if (handleRoomFailure(error, gen)) return
      if (error instanceof RoomApiError && error.status === 429) {
        toast.error(roomErrorMessage(error, 'Too many requests.'))
      }
    }
  }

  function queueViewerSync() {
    if (viewerSyncInFlight) {
      viewerSyncQueued = true
      return
    }

    viewerSyncInFlight = true
    void (async () => {
      try {
        do {
          viewerSyncQueued = false
          await pushViewerProfile()
        } while (viewerSyncQueued && !disposed)
      }
      finally {
        viewerSyncInFlight = false
      }
    })()
  }

  function onViewerChanged() {
    if (!ephemeral) queueViewerSync()
  }

  async function sendAction(action: RoomAction) {
    const slug = getSlug()
    if (!slug || slug === SAMPLE_SLUG || ephemeral) return

    const gen = generation
    try {
      const next = await roomApiRequest<RoomSnapshot>(
        `/api/rooms/${encodeURIComponent(slug)}/mutate`,
        {
          method: 'POST',
          body: JSON.stringify({ sessionId: sessionId.value, action }),
        },
      )
      if (gen !== generation || disposed || getSlug() !== slug) return
      applySnapshot(next)
    }
    catch (error) {
      if (gen === generation && !disposed) {
        handleRoomFailure(error, gen)
      }
      throw error
    }
  }

  async function addCities(inputs: CityInput[]) {
    const current = snapshot.value
    if (!current || current.room.confirmed || inputs.length === 0) return

    if (ephemeral) {
      const now = Date.now()
      inputs.forEach((input, index) => {
        current.cities.push({
          id: createId(),
          label: input.label,
          timezone: input.timezone,
          person: input.person || '',
          workStart: input.workStart,
          workEnd: input.workEnd,
          sessionId: sessionId.value || null,
          createdAt: now + index,
          kind: 'city',
        })
      })

      if (sessionId.value && !current.presence.sessions.includes(sessionId.value)) {
        current.presence.sessions.push(sessionId.value)
        current.presence.online = current.presence.sessions.length
      }
      return
    }

    const now = Date.now()
    const tempIds = new Set<string>()
    inputs.forEach((input, index) => {
      const id = `temp-${createId()}`
      tempIds.add(id)
      current.cities.push({
        id,
        label: input.label,
        timezone: input.timezone,
        person: input.person || '',
        workStart: input.workStart,
        workEnd: input.workEnd,
        sessionId: sessionId.value || null,
        createdAt: now + index,
        kind: 'city',
      })
    })

    try {
      await sendAction({ type: 'city.addMany', inputs })
    }
    catch (error) {
      if (snapshot.value) {
        snapshot.value = {
          ...snapshot.value,
          cities: snapshot.value.cities.filter(city => !tempIds.has(city.id)),
        }
      }
      throw error
    }
  }

  async function removeCity(cityId: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    if (ephemeral) {
      current.cities = current.cities.filter(city => city.id !== cityId)
      return
    }

    await sendAction({ type: 'city.remove', cityId })
  }

  async function setCityPerson(cityId: string, person: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    const trimmed = person.trim().slice(0, 48)
    if (ephemeral) {
      const city = current.cities.find(item => item.id === cityId)
      if (!city) return
      city.person = trimmed
      return
    }

    await sendAction({ type: 'city.person', cityId, person: trimmed })
  }

  async function setCityHours(cityId: string, workStart: number, workEnd: number) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    const clamp = (value: number) => Math.min(23, Math.max(0, Math.trunc(Number(value))))
    const start = clamp(workStart)
    const end = clamp(workEnd)

    if (ephemeral) {
      const city = current.cities.find(item => item.id === cityId)
      if (!city) return
      city.workStart = start
      city.workEnd = end
      return
    }

    await sendAction({ type: 'city.hours', cityId, workStart: start, workEnd: end })
  }

  function renameRoom(name: string) {
    const current = snapshot.value
    if (!current) return

    if (ephemeral) {
      current.room.name = name
      return
    }

    const slug = getSlug()
    const gen = generation
    const previous = current.room.name
    current.room.name = name

    void roomApiRequest<RoomSnapshot>(
      `/api/rooms/${encodeURIComponent(slug)}/mutate`,
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId: sessionId.value,
          action: { type: 'room.rename', name } satisfies RoomAction,
        }),
      },
    ).then((next) => {
      if (gen !== generation || disposed || getSlug() !== slug) return
      applySnapshot(next)
    }).catch((error) => {
      if (gen !== generation || disposed || getSlug() !== slug) return
      if (!handleRoomFailure(error, gen) && snapshot.value) {
        snapshot.value.room.name = previous
      }
      toast.error(roomErrorMessage(error, 'Could not rename the room.'))
    })
  }

  async function setDuration(duration: number) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    if (ephemeral) {
      current.room.duration = duration
      return
    }

    await sendAction({ type: 'room.duration', duration })
  }

  async function confirmWindow(start: number, end: number, date: string) {
    const current = snapshot.value
    if (!current || current.room.confirmed) return

    if (ephemeral) {
      current.room.confirmed = { start, end, date }
      current.room.confirmedAt = Date.now()
      return
    }

    await sendAction({ type: 'room.confirm', start, end, date })
  }

  async function clearConfirm() {
    const current = snapshot.value
    if (!current) return

    if (ephemeral) {
      current.room.confirmed = null
      current.room.confirmedAt = null
      return
    }

    await sendAction({ type: 'room.clearConfirm' })
  }

  onMounted(() => {
    sessionId.value = readSessionId()
    now.value = Date.now()
    window.addEventListener(VIEWER_SYNC_EVENT, onViewerChanged)
    load()

    clock = setInterval(() => {
      now.value = Date.now()
    }, 1000)
  })

  onUnmounted(() => {
    disposed = true
    generation += 1
    stopRealtime()
    window.removeEventListener(VIEWER_SYNC_EVENT, onViewerChanged)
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
    addCities,
    removeCity,
    setCityPerson,
    setCityHours,
    renameRoom,
    setDuration,
    confirmWindow,
    clearConfirm,
  }
}
