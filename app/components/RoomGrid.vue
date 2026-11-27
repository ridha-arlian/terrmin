<script setup lang="ts">
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import type { RoomCity } from '@/utils/room'
import {
  clipToAxis,
  dateFromISODate,
  formatClock,
  getOffsetMinutes,
  MINUTES_PER_DAY,
  mod,
} from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  date: string
  duration: number
  windowStart: number
  spanHours: 12 | 24
  now: number
}>()

const axisStart = computed(() => (props.spanHours === 12 ? 6 * 60 : 0))
const axisSpan = computed(() => props.spanHours * 60)
const axisEnd = computed(() => axisStart.value + axisSpan.value)

const tickStep = computed(() => (props.spanHours === 12 ? 60 : 120))
const ticks = computed(() => {
  const items: Array<{ minute: number, label: string }> = []
  for (let minute = axisStart.value; minute < axisEnd.value; minute += tickStep.value) {
    items.push({ minute, label: String(Math.floor(minute / 60)).padStart(2, '0') })
  }
  return items
})

const gridlines = computed(() => {
  const items: number[] = []
  for (let minute = 3 * 60; minute < MINUTES_PER_DAY; minute += 3 * 60) {
    if (minute >= axisStart.value && minute <= axisEnd.value) items.push(minute)
  }
  return items
})

function percent(minute: number): string {
  return `${((minute - axisStart.value) / axisSpan.value) * 100}%`
}

function percentWidth(start: number, end: number): string {
  return `${((end - start) / axisSpan.value) * 100}%`
}

function offsetFor(city: RoomCity): number {
  return getOffsetMinutes(city.timezone, dateFromISODate(props.date))
}

function workSegments(city: RoomCity) {
  const start = city.workStart * 60
  const length = mod(city.workEnd * 60 - start, MINUTES_PER_DAY) || MINUTES_PER_DAY
  return clipToAxis(start, start + length, axisStart.value, axisSpan.value)
}

function windowSegments(city: RoomCity) {
  const localStart = mod(props.windowStart + offsetFor(city), MINUTES_PER_DAY)
  return clipToAxis(localStart, localStart + props.duration, axisStart.value, axisSpan.value)
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-card">
    <div class="min-h-0 flex-1 overflow-auto">
      <div class="w-[768px]">
        <div class="sticky top-0 z-20 flex h-11 bg-card">
          <div class="w-[128px] shrink-0 border-r border-hair lg:hidden" />
          <div class="relative h-11 w-[768px]">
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
          class="group flex border-b border-hair last:border-b-0"
        >
          <div class="sticky left-0 z-10 flex w-[128px] shrink-0 flex-col justify-center gap-1 border-r border-hair bg-card px-4 lg:hidden">
            <span class="truncate text-[11px] font-semibold text-foreground">{{ city.label }}</span>
            <span class="font-mono text-[9px] text-faint">{{ city.person || 'no name yet' }}</span>
          </div>

          <div class="relative h-[93.5px] w-[768px] overflow-hidden">
            <div
              v-for="line in gridlines"
              :key="`line-${line}`"
              class="absolute inset-y-0 w-px bg-hair"
              :style="{ left: percent(line) }"
              aria-hidden="true"
            />

            <div
              v-for="(segment, index) in workSegments(city)"
              :key="`work-${index}`"
              class="absolute top-[27px] h-10 rounded-[4px] bg-working"
              :style="{ left: percent(segment.start), width: percentWidth(segment.start, segment.end) }"
              aria-hidden="true"
            />

            <template v-for="(segment, index) in windowSegments(city)" :key="`window-${index}`">
              <div
                class="absolute top-[27px] h-10 rounded-[4px] bg-tint"
                :style="{ left: percent(segment.start), width: percentWidth(segment.start, segment.end) }"
                aria-hidden="true"
              />
              <div
                v-if="index === 0"
                class="absolute top-[31px] h-8 w-[2px] bg-primary"
                :style="{ left: percent(segment.start) }"
                aria-hidden="true"
              />
              <span
                v-if="index === 0"
                class="absolute top-[38px] font-mono text-[10px] text-primary"
                :style="{ left: `calc(${percent(segment.start)} + 9px)` }"
                aria-hidden="true"
              >
                {{ formatClock(segment.start) }}
              </span>
            </template>
          </div>
        </div>

        <Empty v-if="cities.length === 0" class="items-start border-0 p-0 px-5 py-8 text-left">
          <EmptyHeader class="items-start text-left">
            <EmptyTitle class="text-[13px] font-medium">Nothing painted yet.</EmptyTitle>
            <EmptyDescription class="text-[13px] leading-[20px]">
              Add a city clock to paint the working day. Each row is drawn in that city's own local time.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    </div>

    <div class="flex h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-hair px-4 font-mono text-[9px] text-faint">
      <span class="flex items-center gap-[18px]">
        <span class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-[2px] border border-black/5 bg-tint" />
          shared window
        </span>
        <span class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-[2px] border border-black/5 bg-working" />
          working hours
        </span>
        <span class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-[2px] border border-black/5 bg-hair" />
          hour grid
        </span>
      </span>
      <span>⌘↵ confirm · esc clear · ⌘c copy</span>
    </div>
  </div>
</template>
