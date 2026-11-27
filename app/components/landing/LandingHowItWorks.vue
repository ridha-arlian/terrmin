<script setup lang="ts">
import { Link2 } from '@lucide/vue'

const steps = [
  {
    number: '01',
    title: 'Add the cities, not the people',
    copy: 'Type a city or let Terrmin detect yours. A clock is enough to start: no name, no account needed, no invite to accept. Add as many as your team spans.',
    offset: '',
  },
  {
    number: '02',
    title: 'Watch the shared hour appear',
    copy: 'Each row keeps its own local clock, so the same band reads as a different hour in every city. Jump between days until the band lands somewhere civil.',
    offset: 'lg:pl-[150px]',
  },
  {
    number: '03',
    title: 'Hand back one message',
    copy: 'One paste-ready block: the hour in UTC plus every local time. Send it where the meeting is already being argued about, and stop the thread there.',
    offset: 'lg:pl-[300px]',
  },
]
</script>

<template>
  <section id="how-it-works" class="w-full bg-card px-6 py-16 lg:px-16 lg:py-[96px]">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[52px]">
      <h2 class="max-w-[720px] font-display text-[36px] font-black leading-[46px] tracking-[-1.4px] text-foreground sm:text-[44px]">
        Three steps. No account. Nothing to install.
      </h2>

      <div>
        <div
          v-for="step in steps"
          :key="step.number"
          class="flex items-start gap-[44px] border-b border-hair py-[26px] last:border-b-0"
          :class="step.offset"
        >
          <span class="w-[40px] shrink-0 font-mono text-[11px] tracking-[1px] text-primary">
            {{ step.number }}
          </span>
          <div class="flex w-full max-w-[620px] flex-col gap-[10px]">
            <h3 class="font-display text-[22px] font-extrabold leading-[30px] tracking-[-0.7px] text-foreground sm:text-[26px]">
              {{ step.title }}
            </h3>
            <p class="text-[15px] leading-[24px] text-muted-foreground">
              {{ step.copy }}
            </p>
          </div>
          <div class="hidden flex-1 items-end justify-end lg:flex">
            <Link2 class="size-4 text-faint" />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
