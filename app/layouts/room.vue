<script setup lang="ts">
import { Link2, Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { provideRoomSession } from '@/composables/useRoomSession'
import { copyText } from '@/utils/clipboard'
import { formatRoomDate } from '@/utils/time'

const route = useRoute()
const session = provideRoomSession()
const { snapshot, now, addOpen, viewDate } = session

const slug = computed(() => String(route.params.slug ?? ''))
const room = computed(() => snapshot.value?.room ?? null)
const presence = computed(() => snapshot.value?.presence.online ?? 0)

const remaining = computed(() => {
  if (!room.value) return 0
  return Math.max(0, room.value.expiresAt - now.value)
})

const expiryLabel = computed(() => {
  if (!room.value) return ''
  if (remaining.value <= 0) return 'expired'
  const minutes = Math.ceil(remaining.value / 60_000)
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours > 0 ? `${hours}h ${rest}m` : `${rest}m`
})

const link = computed(() => (import.meta.client ? window.location.href : ''))

async function copyLink() {
  if (await copyText(link.value)) toast.success('Link copied')
  else toast.error('Could not copy the link.')
}
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-card">
    <header class="flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-border px-4 lg:px-5">
      <div class="flex min-w-0 items-center gap-3">
        <BrandMark />
        <Separator orientation="vertical" class="h-3.5" />
        <span class="shrink-0 font-mono text-[13px] text-foreground">{{ slug }}</span>
        <span class="truncate text-[13px] text-faint">
          {{ room?.name || 'Room' }}<template v-if="viewDate"> · {{ formatRoomDate(viewDate).replace(',', '') }}</template>
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-3.5">
        <Badge variant="secondary" class="gap-1.5 font-mono text-[11px] font-normal">
          <span class="size-1.5 rounded-[3px] bg-online" />
          {{ presence }} online
        </Badge>

        <span v-if="room" class="hidden font-mono text-[11px] text-faint lg:inline">
          room expires in {{ expiryLabel }}
        </span>

        <Button variant="outline" size="sm" class="h-8 gap-1.5 px-3 text-[13px]" @click="copyLink">
          <Link2 data-icon="inline-start" />
          <span class="hidden sm:inline">Copy link</span>
        </Button>

        <Button
          variant="outline"
          size="icon-sm"
          class="lg:hidden"
          aria-label="Add a city clock"
          @click="addOpen = true"
        >
          <Plus data-icon />
        </Button>
      </div>
    </header>

    <slot />
  </div>
</template>
