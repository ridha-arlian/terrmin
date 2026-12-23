import { toast } from 'vue-sonner'
import type { RoomSnapshot } from '@/utils/room'
import { DEFAULT_ROOM_NAME } from '@/utils/room'
import { roomApiRequest, roomErrorMessage } from '@/utils/roomApi'
import { todayISODate } from '@/utils/time'

export function useNewRoom() {
  const busy = ref(false)

  async function openNewRoom() {
    if (busy.value) return
    busy.value = true

    try {
      const snapshot = await roomApiRequest<RoomSnapshot>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: DEFAULT_ROOM_NAME,
          date: todayISODate(),
          duration: 60,
          cities: [],
        }),
      })
      await navigateTo(`/r/${snapshot.room.slug}`)
    }
    catch (error) {
      toast.error(roomErrorMessage(error, 'Could not create a room.'))
    }
    finally {
      busy.value = false
    }
  }

  return { busy, openNewRoom }
}
