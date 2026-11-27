<script setup lang="ts">
import { CalendarPlus, Check, Copy } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { cityAbbr, type RoomCity } from '@/utils/room'
import {
  dateFromISODate,
  formatClock,
  formatRange,
  formatRoomDate,
  getOffsetMinutes,
  MINUTES_PER_DAY,
  mod,
} from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  date: string
  start: number
  end: number
  available: number
  total: number
  confirmed: boolean
  busy?: boolean
  name?: string
  expiresLabel?: string
}>()

defineEmits<{
  confirm: []
  clear: []
  copy: []
  calendar: []
}>()

const duration = computed(() => props.end - props.start)
const dateLabel = computed(() => formatRoomDate(props.date).replace(',', ''))
const dateShort = computed(() => dateLabel.value.replace(/\s+\d{4}$/, ''))

const localRows = computed(() => props.cities.map((city) => {
  const offset = getOffsetMinutes(city.timezone, dateFromISODate(props.date))
  return {
    id: city.id,
    label: city.label,
    person: city.person,
    time: formatClock(mod(props.start + offset, MINUTES_PER_DAY)),
    abbr: cityAbbr(city.label),
  }
}))

const messageLines = computed(() => [
  `${props.name || 'Room'} · ${dateShort.value} · ${duration.value / 60}h`,
  `${formatRange(props.start, props.end)} UTC`,
  localRows.value.map(row => `${row.abbr} ${row.time}`).join(' · '),
])

const fullCoverage = computed(() => props.total > 0 && props.available >= props.total)
</script>

<template>
  <aside class="flex w-full flex-col bg-card p-5 lg:w-[344px]">
    <div class="flex w-full items-center justify-between pb-3.5">
      <span class="font-mono text-[10px] tracking-[1px] text-faint">
        {{ confirmed ? 'CONFIRMED WINDOW' : 'SELECTED WINDOW' }}
      </span>
      <span class="font-mono text-[10px] text-faint">{{ duration / 60 }}H</span>
    </div>

    <div class="flex w-full items-end gap-2 pb-1.5">
      <span class="font-display text-[27px] font-black leading-none tracking-[-1px] text-foreground">
        {{ formatRange(start, end) }}
      </span>
      <span class="font-mono text-[11px] text-faint">UTC</span>
    </div>

    <p class="text-[12px] text-muted-foreground">
      {{ dateLabel }} ·
      <template v-if="confirmed">locked for {{ total }} people</template>
      <template v-else-if="fullCoverage">all {{ total }} available</template>
      <template v-else>{{ available }} of {{ total }} available</template>
    </p>

    <div class="h-[18px] w-full shrink-0" />
    <Separator />
    <div class="h-[18px] w-full shrink-0" />

    <div v-if="confirmed" class="flex w-full flex-col gap-[5px] rounded-[4px] bg-paper p-3">
      <span class="font-mono text-[9px] tracking-[1px] text-faint">PASTE-READY</span>
      <span class="font-mono text-[10px] text-foreground">{{ messageLines[0] }}</span>
      <span class="font-mono text-[10px] text-foreground">{{ messageLines[1] }}</span>
      <span class="font-mono text-[9px] leading-[14px] text-primary">{{ messageLines[2] }}</span>
    </div>

    <div class="h-[18px] w-full shrink-0" />

    <span class="font-mono text-[10px] tracking-[1px] text-faint">IN LOCAL TIME</span>
    <div class="h-[10px] w-full shrink-0" />

    <ScrollArea class="min-h-0 flex-1">
      <div
        v-for="row in localRows"
        :key="row.id"
        class="flex h-[47.5px] items-center justify-between gap-3 border-b border-hair"
      >
        <div class="flex min-w-0 flex-col gap-[3px] py-[9px]">
          <span class="truncate text-[13px] font-medium leading-none text-foreground">{{ row.label }}</span>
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

    <div class="w-full flex-1" />

    <template v-if="!confirmed">
      <Button
        type="button"
        class="h-auto w-full rounded-none py-[13px] text-[14px] font-semibold"
        :disabled="busy || localRows.length === 0"
        @click="$emit('confirm')"
      >
        {{ busy ? 'Confirming…' : 'Confirm window' }}
        <Check data-icon="inline-end" />
      </Button>
      <Button
        type="button"
        variant="outline"
        class="h-auto w-full rounded-none border-border py-3 text-[14px] font-medium"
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
        class="h-auto w-full rounded-none border-border py-3 text-[14px] font-medium"
        @click="$emit('calendar')"
      >
        <CalendarPlus data-icon="inline-start" />
        Add to calendar
      </Button>
    </template>

    <div class="h-2 w-full shrink-0" />
    <p class="w-full text-center font-mono text-[9px] text-faint">
      plain text · slack, whatsapp, email
    </p>
    <div class="flex w-full justify-between pt-3.5 font-mono text-[9px] tracking-[0.8px] text-faint">
      <span>NO ACCOUNT</span>
      <span>ROOM CLOSES IN {{ expiresLabel || '23h 58m' }}</span>
    </div>
  </aside>
</template>
