<script setup lang="ts">
const ticks = Array.from({ length: 24 }, (_, index) => index)
const hours = [0, 6, 12, 18]
const clocks = [
  { left: 50, top: 0 },
  { left: 125, top: 62 },
  { left: 225, top: 124 },
  { left: 250, top: 186 },
  { left: 275, top: 248 },
  { left: 362.5, top: 310 },
]

function pct(px: number): string {
  return `${(px / 600) * 100}%`
}
</script>

<template>
  <div class="w-full max-w-[600px]">
    <div class="relative h-[28px] w-full">
      <span
        v-for="tick in ticks"
        :key="`tick-${tick}`"
        class="absolute top-0 w-px"
        :class="tick % 6 === 0 ? 'h-[10px] bg-white/25' : 'h-[5px] bg-white/[0.12]'"
        :style="{ left: pct(tick * 25) }"
        aria-hidden="true"
      />
      <span
        v-for="hour in hours"
        :key="`hour-${hour}`"
        class="absolute top-[14px] font-mono text-[11px] text-white/30"
        :style="{ left: `calc(${pct(hour * 25)} + 4px)` }"
        aria-hidden="true"
      >
        {{ String(hour).padStart(2, '0') }}
      </span>
    </div>

    <div class="relative mt-[26px] h-[380px] w-full">
      <span
        v-for="(clock, index) in clocks"
        :key="`track-${index}`"
        class="absolute left-0 h-px w-full bg-white/[0.09]"
        :style="{ top: `${12 + index * 62}px` }"
        aria-hidden="true"
      />
      <span
        v-for="(clock, index) in clocks"
        :key="`clock-${index}`"
        class="absolute h-[25px] w-[37.5%] rounded-[3px] bg-white/[0.13]"
        :style="{ left: pct(clock.left), top: `${clock.top}px` }"
        aria-hidden="true"
      />
      <span
        v-for="guide in [150, 300, 450]"
        :key="`guide-${guide}`"
        class="absolute top-0 h-[380px] w-px bg-white/[0.07]"
        :style="{ left: pct(guide) }"
        aria-hidden="true"
      />
      <span
        class="absolute top-0 h-[380px] w-[8.333%] bg-[#1F3DFF33]"
        :style="{ left: pct(250) }"
        aria-hidden="true"
      />
      <span
        class="absolute top-0 h-[380px] w-[2px] bg-[#5B74FF]"
        :style="{ left: pct(250) }"
        aria-hidden="true"
      />
    </div>
  </div>
</template>
