<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

const { openNewRoom } = useNewRoom()
</script>

<template>
  <section class="w-full bg-card px-6 py-16 lg:px-16 lg:py-[88px]">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[36px]">
      <div class="flex flex-col gap-[16px]">
        <h2 class="max-w-[660px] font-display text-[36px] font-black leading-[46px] tracking-[-1.4px] text-foreground sm:text-[44px]">
          Open a room. It expires on its own.
        </h2>
        <p class="max-w-[520px] text-[15px] leading-[24px] text-muted-foreground">
          No account, no card, no setup call. Add the cities you care about and share the link with
          whoever is awake.
        </p>
      </div>

      <div class="flex flex-col gap-2 rounded-[4px] bg-background p-[6px] sm:flex-row sm:items-center sm:justify-between sm:pl-4">
        <div class="flex items-center gap-2 py-2">
          <span class="font-mono text-[14px] text-faint">terrmin.app/</span>
          <span class="font-mono text-[14px] text-foreground">friday-sync</span>
          <Separator orientation="vertical" class="ml-2 hidden h-4 bg-foreground sm:block" />
        </div>
        <Button
          class="h-auto rounded-[3px] px-5 py-[13px] text-[14px] font-semibold"
          @click="openNewRoom"
        >
          Open a room
        </Button>
      </div>
    </div>
  </section>
</template>
