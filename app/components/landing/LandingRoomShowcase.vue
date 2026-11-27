<script setup lang="ts">
import { Link2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'

const rows = [
  { city: 'San Francisco', person: 'Maya', time: '03:00', overlap: 108 },
  { city: 'New York', person: 'Lena', time: '06:00', overlap: 216 },
  { city: 'Lisbon', person: 'Aisha', time: '10:00', overlap: 360 },
  { city: 'Berlin', person: 'Jonas', time: '11:00', overlap: 396 },
  { city: 'Cairo', person: 'add name', time: '12:00', overlap: 432, placeholder: true },
  { city: 'Bengaluru', person: 'Ravi', time: '15:30', overlap: 558 },
]

const ruler = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']

function leftFor(minute: number): string {
  return `${(minute / 864) * 100}%`
}
</script>

<template>
  <section id="the-room" class="w-full bg-background px-6 py-16 lg:px-16 lg:py-[104px]">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[40px]">
      <div class="flex flex-col gap-[16px] lg:flex-row lg:justify-between lg:gap-[48px]">
        <h2 class="font-display text-[36px] font-black leading-[1] tracking-[-1.6px] text-foreground sm:text-[48px] sm:leading-[48px]">
          Cities first. People later.
        </h2>
        <p class="max-w-[380px] text-[16px] leading-[26px] text-muted-foreground">
          A room is a list of city clocks, not a guest list. Add the cities whose hours matter and
          the shared hour appears immediately. Names are optional, and nobody has to sign up for
          one.
        </p>
      </div>

      <div class="overflow-x-auto">
        <div class="min-w-[1000px] border-y border-border bg-card">
          <div class="flex items-center justify-between border-b border-hair px-6 py-[18px]">
            <div class="flex items-center gap-[10px]">
              <span class="size-[7px] shrink-0 rounded-[3.5px] bg-primary" aria-hidden="true" />
              <span class="font-mono text-[13px] text-foreground">friday-sync</span>
              <span class="font-mono text-[12px] text-faint">6 city clocks · Sat 14 Mar</span>
            </div>
            <Button
              type="button"
              size="sm"
              class="h-auto gap-2 rounded-[4px] px-[14px] py-2 text-[13px] font-semibold"
            >
              <Link2 data-icon="inline-start" />
              Copy invite
            </Button>
          </div>

          <div class="flex h-[44px] items-center border-b border-hair px-6">
            <span class="w-[200px] shrink-0" aria-hidden="true" />
            <div class="relative h-[44px] flex-1">
              <span
                v-for="(label, index) in ruler"
                :key="label"
                class="absolute top-[18px] font-mono text-[11px] text-faint"
                :style="{ left: `${index * 12.5}%` }"
              >
                {{ label }}
              </span>
            </div>
            <span class="w-[200px] shrink-0" aria-hidden="true" />
          </div>

          <div
            v-for="row in rows"
            :key="row.city"
            class="flex h-[58px] items-center border-b border-hair px-6 last:border-b-0"
          >
            <div class="flex w-[200px] shrink-0 flex-col gap-[3px]">
              <span class="text-[15px] font-semibold leading-none text-foreground">
                {{ row.city }}
              </span>
              <span
                class="font-mono text-[11px] leading-none"
                :class="row.placeholder ? 'text-primary' : 'text-faint'"
              >
                {{ row.person }}
              </span>
            </div>

            <div class="relative h-[58px] flex-1 overflow-hidden">
              <span
                class="absolute inset-y-0 left-[37.5%] w-[37.5%] bg-working"
                aria-hidden="true"
              />
              <span
                v-for="grid in [0, 25, 50, 75]"
                :key="`grid-${grid}`"
                class="absolute inset-y-0 w-px bg-hair"
                :style="{ left: `${grid}%` }"
                aria-hidden="true"
              />
              <span
                class="absolute inset-y-0 w-[8.333%] bg-primary/10"
                :style="{ left: leftFor(row.overlap) }"
                aria-hidden="true"
              />
              <span
                class="absolute inset-y-0 w-[2px] bg-primary"
                :style="{ left: leftFor(row.overlap) }"
                aria-hidden="true"
              />
            </div>

            <div class="flex w-[200px] shrink-0 justify-end pl-6">
              <span class="font-mono text-[13px] text-foreground">{{ row.time }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <span class="font-mono text-[11px] text-faint">room expires in 23h 58m</span>
            <p class="text-[13px] text-muted-foreground">
              Each row is that city's own clock. The band is the hour everyone shares.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
