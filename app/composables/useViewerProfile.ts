import { onMounted, ref } from 'vue'
import { notifyViewerChanged } from '@/utils/viewerSync'

const STORAGE_KEY = 'terrmin:viewer-profile'

interface ViewerProfile {
  person: string
  workStart: number
  workEnd: number
  hidden?: boolean
}

function clampHour(value: unknown): number {
  const hour = Number(value)
  if (!Number.isFinite(hour)) return 0
  return Math.min(23, Math.max(0, Math.trunc(hour)))
}

function readStoredProfile(): Partial<ViewerProfile> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) as Partial<ViewerProfile> : null
  }
  catch {
    return null
  }
}

/**
 * The viewer's own display name and working hours. Stored locally so the
 * viewer row in the rail is editable without touching shared room data.
 */
export function useViewerProfile() {
  const person = ref('')
  const workStart = ref(9)
  const workEnd = ref(17)
  const visible = ref(false)

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        person: person.value,
        workStart: workStart.value,
        workEnd: workEnd.value,
        hidden: !visible.value,
      }))
    }
    catch {
      // Storage can be unavailable in private mode; keep the in-memory values.
    }
    notifyViewerChanged()
  }

  onMounted(() => {
    const stored = readStoredProfile()
    if (!stored) {
      visible.value = true
      return
    }
    if (typeof stored.person === 'string') person.value = stored.person
    if (typeof stored.workStart === 'number') workStart.value = clampHour(stored.workStart)
    if (typeof stored.workEnd === 'number') workEnd.value = clampHour(stored.workEnd)
    visible.value = typeof stored.hidden === 'boolean' ? !stored.hidden : true
  })

  function setVisible(value: boolean) {
    visible.value = value
    persist()
  }

  function setPerson(value: string) {
    person.value = value.trim().slice(0, 48)
    persist()
  }

  function setHours(start: number, end: number) {
    workStart.value = clampHour(start)
    workEnd.value = clampHour(end)
    persist()
  }

  return { person, workStart, workEnd, visible, setPerson, setHours, setVisible }
}
