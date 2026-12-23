const PROFILE_KEY = 'terrmin:viewer-profile'
const ZONE_KEY = 'terrmin:viewer-zone'

export const VIEWER_SYNC_EVENT = 'terrmin:viewer-changed'

export interface StoredViewerProfile {
  person: string
  workStart: number
  workEnd: number
  hidden?: boolean
}

function clampHour(value: unknown, fallback: number): number {
  const hour = Number(value)
  if (!Number.isFinite(hour)) return fallback
  return Math.min(23, Math.max(0, Math.trunc(hour)))
}

export function readStoredViewerProfile(): StoredViewerProfile | null {
  if (!import.meta.client) return null
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredViewerProfile>
    if (!parsed || typeof parsed !== 'object') return null
    return {
      person: typeof parsed.person === 'string' ? parsed.person.slice(0, 48) : '',
      workStart: clampHour(parsed.workStart, 9),
      workEnd: clampHour(parsed.workEnd, 17),
      hidden: typeof parsed.hidden === 'boolean' ? parsed.hidden : undefined,
    }
  }
  catch {
    return null
  }
}

export function readStoredViewerZone(): string {
  if (!import.meta.client) return 'UTC'
  try {
    const stored = window.localStorage.getItem(ZONE_KEY)
    if (stored) return stored
  }
  catch {
    // Storage can be unavailable; resolve from the browser below.
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  }
  catch {
    return 'UTC'
  }
}

export function notifyViewerChanged(): void {
  if (!import.meta.client) return
  window.dispatchEvent(new Event(VIEWER_SYNC_EVENT))
}
