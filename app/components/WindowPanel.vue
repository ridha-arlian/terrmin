<script setup lang="ts">
import { CalendarPlus, Check, Copy } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cityAbbr, type RoomCity } from '@/utils/room'
import {
  dateFromISODate,
  formatClock,
  formatDateInZone,
  formatRange,
  getOffsetMinutes,
  MINUTES_PER_DAY,
  mod,
  type CityWindowMetrics,
  type TimeFormat,
} from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  date: string
  start: number
  end: number
  total: number
  confirmed: boolean
  hasWindow: boolean
  margins?: CityWindowMetrics[]
  busy?: boolean
  format?: TimeFormat
  viewerOffset: number
  viewerTimezone: string
  viewerLabel: string
  name?: string
}>()

defineEmits<{
  confirm: []
  clear: []
  copy: []
  calendar: []
}>()

const duration = computed(() => props.end - props.start)
const viewerStart = computed(() => mod(props.start + props.viewerOffset, MINUTES_PER_DAY))
const viewerEnd = computed(() => viewerStart.value + duration.value)
const viewerRange = computed(() => formatRange(viewerStart.value, viewerEnd.value, props.format))
const utcRange = computed(() => `${formatRange(props.start, props.end, props.format)} UTC`)
const dateLabel = computed(() => formatDateInZone(props.date, props.start, props.viewerTimezone))
const dateShort = computed(() => dateLabel.value.replace(/\s+\d{4}$/, ''))

const localRows = computed(() => props.cities.map((city, index) => {
  const offset = getOffsetMinutes(city.timezone, dateFromISODate(props.date))
  return {
    id: city.id,
    label: city.label,
    person: city.person,
    time: formatClock(mod(props.start + offset, MINUTES_PER_DAY), props.format),
    abbr: cityAbbr(city.label),
    isViewer: city.timezone === props.viewerTimezone,
    status: props.margins?.[index]?.status ?? 'full',
  }
}))

const messageLines = computed(() => [
  `${props.name || 'Room'} · ${dateShort.value} · ${duration.value / 60}h`,
  `${viewerRange.value} ${props.viewerLabel}`,
  utcRange.value,
  localRows.value.map(row => `${row.abbr} ${row.time}`).join(' · '),
])
</script>

<template>
  <aside class="flex w-full flex-col bg-card p-5 lg:w-[344px]">
    <template v-if="total === 0">
      <div class="flex w-full items-center justify-between pb-3.5">
        <span class="font-mono text-[10px] tracking-[1px] text-faint">SELECTED HOUR</span>
      </div>

      <div class="h-3 w-full shrink-0" />
      <h2 class="w-full font-display text-[20px] font-extrabold leading-[25px] tracking-[-0.5px] text-foreground">
        Nothing to select yet.
      </h2>
      <div class="h-2.5 w-full shrink-0" />
      <p class="w-full text-[13px] leading-[21px] text-muted-foreground">
        Once two city clocks exist, the shared hour shows up here in every local time, ready to
        confirm or copy.
      </p>

    </template>

    <template v-else-if="!hasWindow">
      <div class="flex w-full items-center justify-between pb-3.5">
        <span class="font-mono text-[10px] tracking-[1px] text-faint">NO WINDOW</span>
        <span class="font-mono text-[10px] text-faint">{{ duration / 60 }}H</span>
      </div>

      <div class="h-3 w-full shrink-0" />
      <h2 class="w-full font-display text-[20px] font-extrabold leading-[25px] tracking-[-0.5px] text-foreground">
        No slots left.
      </h2>
      <div class="h-2.5 w-full shrink-0" />
      <p class="w-full text-[13px] leading-[21px] text-muted-foreground">
        Every window for this day is already in the past in your time zone. Pick another day.
      </p>

      <div class="w-full flex-1" />
    </template>

    <template v-else>
    <div class="flex w-full items-center justify-between pb-3.5">
      <span class="font-mono text-[10px] tracking-[1px] text-faint">EACH CITY'S TIME</span>
      <span class="font-mono text-[10px] text-faint">{{ duration / 60 }}H</span>
    </div>

    <div v-if="confirmed" class="mb-[18px] flex w-full flex-col gap-[5px] rounded-[4px] bg-paper p-3">
      <span class="font-mono text-[9px] tracking-[1px] text-faint">PASTE-READY</span>
      <span class="font-mono text-[10px] text-foreground">{{ messageLines[0] }}</span>
      <span class="font-mono text-[10px] text-foreground">{{ messageLines[1] }}</span>
      <span class="font-mono text-[9px] text-faint">{{ messageLines[2] }}</span>
      <span class="font-mono text-[9px] leading-[14px] text-primary">{{ messageLines[3] }}</span>
    </div>

    <ScrollArea class="min-h-0 flex-1">
      <div
        v-for="row in localRows"
        :key="row.id"
        class="flex h-[47.5px] items-center justify-between gap-3 border-b border-hair"
      >
        <div class="flex min-w-0 flex-col gap-[3px] py-[9px]">
          <span class="flex min-w-0 items-center gap-1.5">
            <span class="truncate text-[13px] font-medium leading-none text-foreground">{{ row.label }}</span>
            <span
              v-if="row.isViewer"
              class="shrink-0 rounded-[2px] bg-paper px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.5px] text-primary"
            >
              you
            </span>
            <span
              v-if="row.status === 'edge'"
              class="shrink-0 rounded-[2px] bg-paper px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.5px] text-muted-foreground"
            >
              edge
            </span>
            <span
              v-else-if="row.status === 'partial'"
              class="shrink-0 rounded-[2px] bg-paper px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.5px] text-amber-600"
            >
              partly out
            </span>
            <span
              v-else-if="row.status === 'outside'"
              class="shrink-0 rounded-[2px] bg-paper px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.5px] text-amber-600"
            >
              outside
            </span>
          </span>
          <span class="truncate font-mono text-[9px] text-faint">{{ row.person || 'no name yet' }}</span>
        </div>
        <span class="shrink-0 font-mono text-[13px] text-foreground">{{ row.time }}</span>
      </div>

      <Empty v-if="localRows.length === 0" class="items-start border-0 p-0 py-3 text-left">
        <EmptyHeader class="items-start text-left">
          <EmptyTitle class="text-[12px] font-medium">Nothing to show yet.</EmptyTitle>
          <EmptyDescription class="text-[12px]">
            Add a city clock to see this window in local time.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </ScrollArea>

    <div class="flex flex-col overflow-hidden rounded-[4px]">
      <template v-if="!confirmed">
        <Button
          type="button"
          class="h-auto w-full rounded-none py-[13px] text-[14px] font-semibold"
          :disabled="busy || localRows.length === 0"
          @click="$emit('confirm')"
        >
          {{ busy ? 'Locking…' : 'Lock window' }}
          <Check data-icon="inline-end" />
        </Button>
        <Button
          type="button"
          variant="outline"
          class="h-auto w-full rounded-none border-border py-[13px] text-[14px] font-semibold"
          @click="$emit('copy')"
        >
          <Copy data-icon="inline-start" />
          Copy message
        </Button>
      </template>

      <template v-else>
        <Button
          type="button"
          class="h-auto w-full rounded-none py-[13px] text-[14px] font-semibold"
          @click="$emit('copy')"
        >
          <Copy data-icon="inline-start" />
          Copy message
        </Button>
        <Button
          type="button"
          variant="outline"
          class="h-auto w-full rounded-none border-border py-[13px] text-[14px] font-semibold"
          @click="$emit('calendar')"
        >
          <CalendarPlus data-icon="inline-start" />
          Add to calendar
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="h-auto w-full rounded-none py-2.5 text-[13px] font-medium text-muted-foreground"
          @click="$emit('clear')"
        >
          Unlock window
        </Button>
      </template>
    </div>

    </template>
  </aside>
</template>
