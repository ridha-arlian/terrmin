<script setup lang="ts">
const columns = [
  {
    title: 'Product',
    links: [
      { label: 'The room', href: '#the-room' },
      { label: 'Overlap rail', href: '#the-room' },
      { label: 'The message', href: '#the-message' },
      { label: 'Browser support', href: '' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '' },
      { label: 'Principles', href: '#principles' },
      { label: 'Status', href: '' },
      { label: 'Contact', href: '' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Docs', href: '' },
      { label: 'Privacy', href: '' },
      { label: 'Terms', href: '' },
      { label: 'Self-host', href: '' },
    ],
  },
]
</script>

<template>
  <footer class="w-full bg-card px-6 pb-[36px] pt-[52px] lg:px-16">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[44px]">
      <div class="flex flex-col gap-[40px] lg:flex-row lg:justify-between">
        <div class="flex max-w-[360px] flex-col gap-3">
          <NuxtLink to="/" class="inline-flex items-center gap-2" aria-label="Terrmin home">
            <span class="font-display text-[20px] font-bold leading-none tracking-[-0.6px] text-foreground">
              terrmin
            </span>
            <img src="/favicon-kotak-biru-petak.svg" alt="" class="size-[18px] shrink-0" aria-hidden="true">
          </NuxtLink>
          <p class="max-w-[320px] text-[14px] leading-[22px] text-muted-foreground">
            A zero-friction, stateless way to find the hour that works for cities in different time
            zones.
          </p>
        </div>

        <div class="grid flex-1 grid-cols-2 gap-8 sm:grid-cols-3 lg:max-w-[640px]">
          <div v-for="column in columns" :key="column.title" class="flex flex-col gap-[11px]">
            <span class="font-mono text-[11px] tracking-[1px] text-faint">
              {{ column.title }}
            </span>
            <template v-for="link in column.links" :key="link.label">
              <a
                v-if="link.href"
                :href="link.href"
                class="text-[14px] text-foreground transition-colors hover:text-primary"
              >
                {{ link.label }}
              </a>
              <span v-else class="text-[14px] text-foreground">{{ link.label }}</span>
            </template>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-2 border-t border-hair pt-[18px] sm:flex-row sm:items-center sm:justify-between">
        <span class="font-mono text-[11px] tracking-[0.8px] text-faint">
          © 2026 TERMMIN LABS
        </span>
        <span class="font-mono text-[11px] tracking-[0.8px] text-faint">
          112 TIME ZONES SUPPORTED · NO ACCOUNT REQUIRED
        </span>
      </div>
    </div>
  </footer>
</template>
