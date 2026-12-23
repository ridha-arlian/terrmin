<script setup lang="ts">
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import type { RoomCity } from '@/utils/room'
import {
  clipToAxis,
  dateFromISODate,
  formatClock,
  formatHourTick,
  formatOffset,
  getOffsetMinutes,
  MINUTES_PER_DAY,
  mod,
  shiftBand,
  type TimeFormat,
} from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  date: string
  duration: number
  windowStart: number
  viewerOffset: number
  format: TimeFormat
  now: number
  hasWindow?: boolean
}>()

function offsetFor(city: RoomCity): number {
  return getOffsetMinutes(city.timezone, dateFromISODate(props.date))
}

/**
 * A city's working range expressed on the shared axis (viewer local time).
 * Shifting each city by its offset makes bands visibly differ across rows.
 */
function workRange(city: RoomCity): { start: number, end: number } {
  const length = mod(city.workEnd * 60 - city.workStart * 60, MINUTES_PER_DAY) || MINUTES_PER_DAY
  const [start, end] = shiftBand(city.workStart * 60, length, offsetFor(city), props.viewerOffset)
  return { start, end }
}

const windowRange = computed(() => {
  if (props.hasWindow === false) return { start: 0, end: 0 }
  const [start, end] = shiftBand(props.windowStart, props.duration, 0, props.viewerOffset)
  return { start, end }
})

const axis = computed(() => {
  if (!props.cities.length) return { start: 0, span: MINUTES_PER_DAY }

  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let wraps = false

  for (const city of props.cities) {
    const range = workRange(city)
    if (range.end > MINUTES_PER_DAY) wraps = true
    min = Math.min(min, range.start)
    max = Math.max(max, range.end)
  }

  const window = windowRange.value
  if (props.hasWindow !== false) {
    if (window.end > MINUTES_PER_DAY) wraps = true
    min = Math.min(min, window.start)
    max = Math.max(max, window.end)
  }

  if (wraps) return { start: 0, span: MINUTES_PER_DAY }

  let start = Math.max(0, Math.floor((min - 60) / 60) * 60)
  let end = Math.min(MINUTES_PER_DAY, Math.ceil((max + 60) / 60) * 60)

  const minSpan = 8 * 60
  if (end - start < minSpan) {
    const center = (start + end) / 2
    start = Math.max(0, Math.floor((center - minSpan / 2) / 60) * 60)
    end = Math.min(MINUTES_PER_DAY, start + minSpan)
    start = Math.max(0, end - minSpan)
  }

  return { start, span: Math.max(60, end - start) }
})

const axisStart = computed(() => axis.value.start)
const axisSpan = computed(() => axis.value.span)
const axisEnd = computed(() => axisStart.value + axisSpan.value)

const tickStep = computed(() => (axisSpan.value <= 8 * 60 ? 60 : 120))
const ticks = computed(() => {
  const items: Array<{ minute: number, label: string }> = []
  for (let minute = axisStart.value; minute < axisEnd.value; minute += tickStep.value) {
    items.push({ minute, label: formatHourTick(minute, props.format) })
  }
  return items
})

const gridlineStep = computed(() => (axisSpan.value <= 12 * 60 ? 60 : 180))
const gridlines = computed(() => {
  const items: number[] = []
  const step = gridlineStep.value
  for (let minute = Math.ceil(axisStart.value / step) * step; minute < axisEnd.value; minute += step) {
    items.push(minute)
  }
  return items
})

function percent(minute: number): string {
  return `${((minute - axisStart.value) / axisSpan.value) * 100}%`
}

function percentWidth(start: number, end: number): string {
  return `${((end - start) / axisSpan.value) * 100}%`
}

function workSegments(city: RoomCity) {
  const range = workRange(city)
  return clipToAxis(range.start, range.end, axisStart.value, axisSpan.value)
}

const windowSegments = computed(() =>
  props.hasWindow === false
    ? []
    : clipToAxis(windowRange.value.start, windowRange.value.end, axisStart.value, axisSpan.value),
)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-card">
    <div class="flex min-h-0 flex-1 flex-col overflow-auto">
      <div class="relative flex w-full min-w-[680px] flex-1 flex-col lg:min-w-0">
        <div class="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <div
            v-for="line in gridlines"
            :key="`line-${line}`"
            class="absolute inset-y-0 w-px bg-hair"
            :style="{ left: percent(line) }"
          />
        </div>

        <div class="sticky top-0 z-20 flex h-11 shrink-0 bg-card">
          <div class="w-[128px] shrink-0 border-r border-hair lg:hidden" />
          <div class="relative h-11 w-full min-w-0">
            <span
              v-for="tick in ticks"
              :key="tick.minute"
              class="absolute top-[14px] font-mono text-[10px] text-faint"
              :style="{ left: percent(tick.minute) }"
            >
              {{ tick.label }}
            </span>
          </div>
        </div>

        <div
          v-for="city in cities"
          :key="city.id"
          class="group relative z-10 flex min-h-[44px] flex-1 border-b border-hair last:border-b-0"
        >
          <div class="sticky left-0 z-10 flex w-[128px] shrink-0 flex-col justify-center gap-1 border-r border-hair bg-card px-4 lg:hidden">
            <span class="truncate text-[11px] font-semibold text-foreground">{{ city.label }}</span>
            <span class="truncate font-mono text-[9px] text-faint">
              {{ city.person || 'no name yet' }} · {{ formatOffset(offsetFor(city)) }}
            </span>
          </div>

          <div class="relative h-full min-h-[44px] w-full min-w-0 overflow-hidden">
            <div
              v-for="(segment, index) in workSegments(city)"
              :key="`work-${index}`"
              class="absolute top-[29%] h-[42%] max-h-10 rounded-[4px] bg-working"
              :style="{ left: percent(segment.start), width: percentWidth(segment.start, segment.end) }"
              aria-hidden="true"
            />

            <template v-for="(segment, index) in windowSegments" :key="`window-${index}`">
              <div
                class="absolute top-[29%] h-[42%] max-h-10 rounded-[4px] bg-tint"
                :style="{ left: percent(segment.start), width: percentWidth(segment.start, segment.end) }"
                aria-hidden="true"
              />
              <div
                v-if="index === 0"
                class="absolute top-[29%] h-[42%] max-h-10 w-px bg-primary"
                :style="{ left: percent(windowRange.start) }"
                aria-hidden="true"
              />
              <span
                v-if="index === 0"
                class="absolute top-[41%] font-mono text-[10px] text-primary"
                :style="{ left: `calc(${percent(windowRange.start)} + 9px)` }"
                aria-hidden="true"
              >
                {{ formatClock(windowRange.start, props.format) }}
              </span>
            </template>
          </div>
        </div>

        <Empty v-if="cities.length === 0" class="items-start border-0 p-0 px-5 py-8 text-left">
          <EmptyHeader class="items-start text-left">
            <EmptyTitle class="text-[13px] font-medium">Nothing painted yet.</EmptyTitle>
            <EmptyDescription class="text-[13px] leading-[20px]">
              Add a city clock to paint the working day. Every row shares one axis in your time zone, so working hours shift by each city's offset.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    </div>

    <div class="flex h-9 shrink-0 flex-wrap items-center gap-[18px] border-t border-hair px-4 font-mono text-[9px] text-faint">
      <span class="flex items-center gap-1.5">
        <span class="relative h-3 w-5 overflow-hidden rounded-[4px] bg-tint">
          <span class="absolute inset-y-0 left-0 w-px bg-primary" />
        </span>
        shared window
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-3 w-5 rounded-[4px] bg-working" />
        working hours
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-3 w-px bg-hair" />
        hour grid
      </span>
    </div>
  </div>
</template>
