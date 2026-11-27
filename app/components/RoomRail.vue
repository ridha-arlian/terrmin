<script setup lang="ts">
import { Plus, X } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { RoomCity } from '@/utils/room'
import { dateFromISODate, formatOffset, getOffsetMinutes } from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  sessions: string[]
  sessionId: string
  date: string
  now: number
}>()

const emit = defineEmits<{
  add: []
  remove: [cityId: string]
}>()

function offsetFor(city: RoomCity): string {
  return formatOffset(getOffsetMinutes(city.timezone, dateFromISODate(props.date)))
}

function hours(city: RoomCity): string {
  return `${String(city.workStart).padStart(2, '0')}–${String(city.workEnd).padStart(2, '0')}`
}
</script>

<template>
  <aside class="flex h-full w-[280px] shrink-0 flex-col border-r border-border bg-card">
    <div class="flex h-16 shrink-0 items-center justify-between px-5">
      <div class="flex items-center gap-2">
        <span class="font-mono text-[10px] tracking-[1px] text-faint">CITY CLOCKS</span>
        <Badge variant="secondary" class="rounded-[3px] px-1.5 py-px font-mono text-[10px] font-normal">
          {{ cities.length }}
        </Badge>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        class="text-muted-foreground hover:text-primary"
        aria-label="Add a city clock"
        @click="emit('add')"
      >
        <Plus />
      </Button>
    </div>

    <ScrollArea class="min-h-0 flex-1">
      <div
        v-for="city in cities"
        :key="city.id"
        class="group flex h-[93.5px] items-center justify-between border-b border-hair px-5 transition-colors hover:bg-paper/50"
      >
        <div class="flex min-w-0 flex-col gap-[5px]">
          <span class="truncate text-[14px] font-semibold leading-none text-foreground">
            {{ city.person || 'no name yet' }}
          </span>
          <span class="flex items-baseline gap-1.5 font-mono text-[10px] text-faint">
            <span class="truncate">{{ city.label }}</span>
            <span class="shrink-0">{{ offsetFor(city) }}</span>
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span class="font-mono text-[10px] text-faint">{{ hours(city) }}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            class="text-faint opacity-0 hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
            :aria-label="`Remove ${city.label}`"
            @click="emit('remove', city.id)"
          >
            <X />
          </Button>
        </div>
      </div>

      <Empty v-if="cities.length === 0" class="items-start border-0 p-0 px-5 py-6 text-left">
        <EmptyHeader class="items-start text-left">
          <EmptyTitle class="text-[12px] font-medium">No city clocks yet.</EmptyTitle>
          <EmptyDescription class="text-[12px] leading-[18px]">
            Add the first one to start painting working hours.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </ScrollArea>

    <div class="shrink-0 px-5 pb-3.5 pt-2.5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="h-auto gap-2 rounded-none border-b border-hair px-0 pb-2.5 text-[13px] font-medium text-primary hover:bg-transparent"
        @click="emit('add')"
      >
        <Plus />
        Add city
      </Button>
      <p class="mt-2.5 font-mono text-[9px] leading-[14px] text-faint">
        Anyone with the link can add their hours. Nothing is stored.
      </p>
    </div>
  </aside>
</template>
