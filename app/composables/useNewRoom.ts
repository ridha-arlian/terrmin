import { createEmptyRoom } from '@/utils/room'

export function useNewRoom() {
  const busy = ref(false)

  async function openNewRoom() {
    if (busy.value) return
    busy.value = true

    try {
      const room = createEmptyRoom()
      await navigateTo(`/r/${room.room.slug}`)
    }
    finally {
      busy.value = false
    }
  }

  return { busy, openNewRoom }
}
