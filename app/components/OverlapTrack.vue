<script setup lang="ts">
import type { RoomCity } from '@/utils/room'
import { computeWindows, formatRange, MINUTES_PER_DAY } from '@/utils/time'

const props = defineProps<{
  cities: Array<Pick<RoomCity, 'timezone' | 'workStart' | 'workEnd'>>
  date: string
  duration: number
}>()

const windows = computed(() => computeWindows(props.cities, props.date, props.duration))
const best = computed(() => windows.value.find(window => window.available > 0) ?? null)

const gridMinutes = [0, 6, 12, 18].map(hour => hour * 60)
const tickMinutes = [0, 3, 6, 9, 12, 15, 18, 21].map(hour => hour * 60)
const workingStart = 9 * 60
const workingEnd = 18 * 60

function leftFor(minute: number): string {
  return `${(minute / MINUTES_PER_DAY) * 100}%`
}

function widthFor(start: number, end: number): string {
  return `${((end - start) / MINUTES_PER_DAY) * 100}%`
}

const resultLabel = computed(() => {
  if (!best.value) return 'NO SHARED HOUR YET'
  const prefix = `${formatRange(best.value.start, best.value.end)} UTC`
  return best.value.available >= best.value.total
    ? `${prefix} · all ${best.value.total} free`
    : `${prefix} · ${best.value.available} of ${best.value.total} free`
})
</script>

<template>
  <div class="flex w-full flex-col gap-[10px] pt-[6px]">
    <div class="flex w-full items-center justify-between gap-3">
      <span class="font-mono text-[10px] tracking-[1px] text-faint">EARLY OVERLAP</span>
      <span class="truncate font-mono text-[10px] text-primary">{{ resultLabel }}</span>
    </div>

    <div class="relative h-11 w-full">
      <div
        v-for="minute in gridMinutes"
        :key="`grid-${minute}`"
        class="absolute inset-y-0 w-px bg-border"
        :style="{ left: leftFor(minute) }"
        aria-hidden="true"
      />

      <div
        class="absolute top-[6px] h-8 rounded-[3px] bg-[#E4E8E6]"
        :style="{ left: leftFor(workingStart), width: widthFor(workingStart, workingEnd) }"
        aria-hidden="true"
      />

      <div
        v-if="best"
        class="absolute top-[6px] h-8 rounded-[3px] bg-primary"
        :style="{ left: leftFor(best.start), width: widthFor(best.start, best.end) }"
        aria-hidden="true"
      />
    </div>

    <div class="relative h-3 w-full">
      <span
        v-for="minute in tickMinutes"
        :key="`tick-${minute}`"
        class="absolute top-0 font-mono text-[9px] text-faint"
        :style="{ left: leftFor(minute) }"
      >
        {{ String(minute / 60).padStart(2, '0') }}
      </span>
    </div>
  </div>
</template>
