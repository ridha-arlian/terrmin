import type { Ref } from 'vue'
import { computed, onMounted, ref } from 'vue'
import { dateFromISODate, formatOffset, getOffsetMinutes, todayISODate, zoneLabel } from '@/utils/time'
import { notifyViewerChanged } from '@/utils/viewerSync'

const STORAGE_KEY = 'terrmin:viewer-zone'

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  }
  catch {
    return 'UTC'
  }
}

function readStoredZone(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  }
  catch {
    return null
  }
}

/**
 * The viewer's own timezone. Starts as UTC so server and first client render
 * match, then resolves from localStorage (manual pick) or the browser on mount.
 */
export function useViewerTimeZone(date: Ref<string>) {
  const zone = ref<string | null>(null)

  onMounted(() => {
    zone.value = readStoredZone() || detectTimezone()
  })

  const timezone = computed(() => zone.value || 'UTC')
  const offset = computed(() =>
    getOffsetMinutes(timezone.value, dateFromISODate(date.value || todayISODate())),
  )
  const label = computed(() => `${zoneLabel(timezone.value)}, ${formatOffset(offset.value)}`)

  function setTimezone(value: string) {
    zone.value = value || 'UTC'
    try {
      localStorage.setItem(STORAGE_KEY, zone.value)
    }
    catch {
      // Storage can be unavailable in private mode; keep the in-memory choice.
    }
    notifyViewerChanged()
  }

  return { timezone, offset, label, setTimezone }
}
