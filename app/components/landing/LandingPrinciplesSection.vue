<script setup lang="ts">
const principles = [
  {
    title: 'No account needed',
    note: 'Start from a link. Identity, history and setup stay optional.',
  },
  {
    title: 'No calendar access',
    note: 'You type the hours that work. Terrmin never reads your events.',
  },
  {
    title: 'Names are optional',
    note: 'Cities count, people are a label. An unnamed clock still finds the hour.',
  },
  {
    title: 'Rooms expire in 24h',
    note: 'Nothing lingers after the meeting. Share the link again next week.',
  },
]
</script>

<template>
  <section id="principles" class="w-full bg-foreground px-6 py-16 lg:px-16 lg:py-[100px]">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[40px] lg:gap-[56px]">
      <h2 class="font-display text-[44px] font-black leading-[46px] tracking-[-2px] text-white sm:text-[64px] sm:leading-[61px] sm:tracking-[-2.4px]">
        <span class="block">Stateless</span>
        <span class="block">by design.</span>
      </h2>

      <div class="flex flex-col gap-[48px] lg:flex-row lg:justify-between lg:gap-[80px]">
        <p class="max-w-[500px] text-[16px] leading-[26px] text-white/70 lg:w-[600px]">
          A room lives in its link, not in a user profile. Close the tab and it is over: no history
          to tidy, no settings to maintain. An account stays optional, and only ever for the things
          you want to keep.
        </p>
        <div class="w-full lg:w-[600px]">
          <div
            v-for="principle in principles"
            :key="principle.title"
            class="flex flex-col gap-2 border-t border-white/10 py-5 sm:flex-row sm:gap-[20px]"
          >
            <h3 class="w-[190px] shrink-0 font-display text-[18px] font-extrabold leading-[23px] tracking-[-0.3px] text-white">
              {{ principle.title }}
            </h3>
            <p class="text-[14px] leading-[22px] text-white/60">
              {{ principle.note }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
