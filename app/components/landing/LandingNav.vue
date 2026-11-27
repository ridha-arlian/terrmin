<script setup lang="ts">
import { useWindowScroll } from '@vueuse/core'
import { Button } from '@/components/ui/button'

const { y } = useWindowScroll()
const scrolled = computed(() => y.value > 24)
</script>

<template>
  <header
    class="fixed inset-x-0 top-0 z-50 border-b px-6 py-[26px] transition-[padding,background-color,border-color] duration-300 ease-out motion-reduce:transition-none"
    :class="scrolled ? 'border-white/10 bg-foreground/95 backdrop-blur lg:px-16' : 'border-transparent bg-transparent lg:px-12'"
  >
    <div
      class="mx-auto flex w-full items-center justify-between gap-6 transition-[max-width] duration-300 ease-out motion-reduce:transition-none"
      :class="scrolled ? 'max-w-[1312px]' : 'max-w-[1600px]'"
    >
      <NuxtLink to="/" class="inline-flex items-center gap-2" aria-label="Terrmin home">
        <span class="font-display text-[21px] font-bold leading-none tracking-[-0.6px] text-white">
          terrmin
        </span>
        <img src="/favicon-kotak-biru-petak.svg" alt="" class="size-5 shrink-0" aria-hidden="true">
      </NuxtLink>

      <nav class="hidden items-center gap-[34px] lg:flex" aria-label="Main navigation">
        <a href="#the-room" class="text-[14px] text-white/75 transition-colors hover:text-white">
          The room
        </a>
        <a href="#how-it-works" class="text-[14px] text-white/75 transition-colors hover:text-white">
          How it works
        </a>
        <a href="#principles" class="text-[14px] text-white/75 transition-colors hover:text-white">
          Principles
        </a>
        <a href="#the-message" class="text-[14px] text-white/75 transition-colors hover:text-white">
          The message
        </a>
        <span class="text-[14px] text-white/75">Pricing</span>
      </nav>

      <Button
        as-child
        class="h-auto rounded-[4px] bg-white px-[18px] py-[11px] text-[14px] font-semibold text-foreground hover:bg-white/90"
      >
        <NuxtLink to="/new">Open a room</NuxtLink>
      </Button>
    </div>
  </header>
</template>
