<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { Button } from '@/components/ui/button'

definePageMeta({ layout: 'marketing' })

useHead({
  title: 'Terrmin — find the hour that works',
  meta: [
    {
      name: 'description',
      content: 'Terrmin puts every city clock on one 24-hour rail, so the hour you share is visible before anyone starts a thread. No account, no calendar, nothing stored.',
    },
  ],
})
</script>

<template>
  <main class="w-full bg-background">
    <section class="w-full bg-foreground pt-[84px]">
      <div class="px-6 pb-[60px] pt-[44px] lg:px-16">
        <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[60px] lg:flex-row lg:justify-between">
          <div class="flex w-full max-w-[640px] flex-col gap-[24px]">
            <span class="font-mono text-[12px] tracking-[1.4px] text-white/65">
              FOR REMOTE TEAMS ACROSS TIME ZONES
            </span>
            <h1 class="font-display text-[44px] font-black leading-[0.95] tracking-[-2px] text-white sm:text-[60px] lg:text-[82px] lg:leading-[77px] lg:tracking-[-2.6px]">
              One hour that works in every city.
            </h1>
            <p class="max-w-[568px] text-[18px] leading-[28px] text-white/85">
              Terrmin puts every city's clock on one 24-hour rail, so the hour you share is visible
              before anyone starts a thread. No back and forth, no account needed, nothing to
              install.
            </p>
            <div class="flex flex-wrap items-center gap-[12px] pt-[6px]">
              <Button
                as-child
                class="h-auto gap-[10px] rounded-[4px] px-[22px] py-[14px] text-[15px] font-semibold"
              >
                <NuxtLink to="/new">
                  Open a room
                  <ArrowRight data-icon="inline-end" />
                </NuxtLink>
              </Button>
              <Button
                as-child
                variant="outline"
                class="h-auto rounded-[4px] border-white/35 bg-transparent px-[22px] py-[14px] text-[15px] font-medium text-white hover:border-white/70 hover:bg-transparent hover:text-white"
              >
                <NuxtLink to="/r/sample">See a live room</NuxtLink>
              </Button>
            </div>
          </div>

          <LandingHeroRail />
        </div>
      </div>
    </section>

    <LandingRoomShowcase />
    <LandingHowItWorks />
    <LandingPrinciplesSection />
    <LandingMessageSection />
    <LandingCtaSection />
  </main>
</template>
