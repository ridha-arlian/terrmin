<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { Link2, Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { provideRoomSession } from '@/composables/useRoomSession'
import { copyText } from '@/utils/clipboard'
import { DEFAULT_ROOM_NAME } from '@/utils/room'

useHead({
  htmlAttrs: { class: 'overflow-hidden' },
  bodyAttrs: { class: 'overflow-hidden' },
})

const session = provideRoomSession()
const { snapshot, now, addOpen, locked } = session

const room = computed(() => snapshot.value?.room ?? null)
const presence = computed(() => snapshot.value?.presence.online ?? 0)
const cityCount = computed(() => snapshot.value?.cities.length ?? 0)
const roomName = computed(() => room.value?.name || DEFAULT_ROOM_NAME)

const editing = ref(false)
const draft = ref('')
const titleInput = ref<ComponentPublicInstance | null>(null)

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

async function startRename() {
  if (locked.value || !room.value) return
  draft.value = roomName.value
  editing.value = true
  await nextTick()
  const el = titleInput.value?.$el as HTMLInputElement | undefined
  el?.focus()
  el?.select()
}

function cancelRename() {
  editing.value = false
}

function saveRename() {
  if (!editing.value) return

  const next = draft.value.trim()

  if (!next) {
    session.renameRoom(DEFAULT_ROOM_NAME)
    editing.value = false
    return
  }

  if (next.length < 2) {
    toast.error('Room name needs at least 2 characters.')
    titleInput.value?.focus()
    return
  }

  session.renameRoom(next.slice(0, 80))
  editing.value = false
}
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-card">
    <header class="flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-border px-4 lg:px-5">
      <div class="flex min-w-0 items-center gap-3">
        <BrandMark />
        <Separator orientation="vertical" class="h-3.5" />

        <Input
          v-if="editing"
          ref="titleInput"
          v-model="draft"
          type="text"
          maxlength="80"
          aria-label="Room name"
          class="h-7 w-[220px] rounded-none border-0 border-b border-hair bg-transparent px-0 pb-0.5 pt-0 font-mono text-[13px] shadow-none outline-none focus-visible:border-primary focus-visible:ring-0 md:text-[13px]"
          @keydown.enter.prevent="saveRename"
          @keydown.esc.prevent="cancelRename"
          @blur="saveRename"
        />
        <button
          v-else
          type="button"
          class="truncate font-mono text-[13px] text-foreground transition-colors hover:text-primary"
          title="Rename room"
          @click="startRename"
        >
          {{ roomName }}
        </button>
      </div>

      <div class="flex shrink-0 items-center gap-3.5">
        <template v-if="snapshot">
          <span v-if="cityCount === 0" class="hidden font-mono text-[12px] text-faint sm:inline">
            no city clocks yet
          </span>

          <Badge variant="secondary" class="gap-1.5 font-mono text-[11px] font-normal">
            <span class="size-1.5 rounded-[3px] bg-online" />
            {{ presence }} online
          </Badge>

          <span v-if="room && cityCount > 0" class="hidden font-mono text-[11px] text-faint lg:inline">
            room expires in {{ expiryLabel }}
          </span>
        </template>

        <Button variant="outline" size="sm" class="h-8 gap-1.5 px-3 text-[13px]" @click="copyLink">
          <Link2 data-icon="inline-start" />
          <span class="hidden sm:inline">Copy link</span>
        </Button>

        <Button
          variant="outline"
          size="icon-sm"
          class="lg:hidden"
          aria-label="Add a city clock"
          :disabled="locked"
          :title="locked ? 'Unlock to edit' : undefined"
          @click="addOpen = true"
        >
          <Plus data-icon />
        </Button>
      </div>
    </header>

    <slot />
  </div>
</template>
