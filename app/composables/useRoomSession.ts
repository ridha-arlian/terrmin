import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { CityInput, RoomSnapshot } from '@/utils/room'
import { useRoomDemo } from '@/composables/useRoomDemo'

export interface RoomSession {
  snapshot: Ref<RoomSnapshot | null>
  sessionId: Ref<string>
  pending: Ref<boolean>
  expired: Ref<boolean>
  gone: Ref<boolean>
  now: Ref<number>
  locked: ComputedRef<boolean>
  addOpen: Ref<boolean>
  viewDate: Ref<string>
  refresh: () => void
  addCities: (inputs: CityInput[]) => Promise<void>
  removeCity: (cityId: string) => Promise<void>
  setCityPerson: (cityId: string, person: string) => Promise<void>
  setCityHours: (cityId: string, workStart: number, workEnd: number) => Promise<void>
  renameRoom: (name: string) => void
  setDuration: (duration: number) => Promise<void>
  confirmWindow: (start: number, end: number, date: string) => Promise<void>
  clearConfirm: () => Promise<void>
}

export const ROOM_SESSION_KEY: InjectionKey<RoomSession> = Symbol('room-session')

export function provideRoomSession(): RoomSession {
  const route = useRoute()
  const demo = useRoomDemo(() => String(route.params.slug ?? ''))
  const addOpen = ref(false)
  const viewDate = ref('')
  let initialized = false

  watch(demo.snapshot, (value) => {
    if (!value || initialized) return
    initialized = true
    viewDate.value = value.room.confirmed?.date ?? value.room.date
  }, { immediate: true })

  watch(() => route.params.slug, () => {
    initialized = false
    viewDate.value = ''
    demo.pending.value = true
    demo.refresh()
  })

  const session: RoomSession = {
    ...demo,
    addOpen,
    viewDate,
  }

  provide(ROOM_SESSION_KEY, session)
  return session
}

export function useRoomSession(): RoomSession {
  const session = inject(ROOM_SESSION_KEY)
  if (!session) {
    throw new Error('useRoomSession() must be used inside layouts/room.vue')
  }
  return session
}
