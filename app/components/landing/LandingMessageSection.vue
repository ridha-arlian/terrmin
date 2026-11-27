<script setup lang="ts">
import { Button } from '@/components/ui/button'

const lines = [
  'Design sync · Sat 14 Mar · 2 hours',
  '10:00–12:00 UTC',
  'SF 03:00 · NY 06:00 · LIS 10:00 · BER 11:00 · CAI 12:00 · BLR 15:30',
]
</script>

<template>
  <section id="the-message" class="w-full bg-background px-6 py-16 lg:px-16 lg:py-[96px]">
    <div class="mx-auto flex w-full max-w-[1312px] flex-col gap-[44px]">
      <h2 class="max-w-[720px] font-display text-[36px] font-black leading-[46px] tracking-[-1.4px] text-foreground sm:text-[44px]">
        The output is a sentence, not an invite.
      </h2>

      <div class="flex flex-col gap-[48px] lg:flex-row lg:items-start lg:justify-between">
        <p class="max-w-[500px] text-[16px] leading-[26px] text-muted-foreground lg:w-[600px]">
          There is no event to accept and no calendar permission to grant. Terrmin writes one block
          you can paste into the chat where the meeting is already being argued about — readable in
          every time zone at once.
        </p>

        <div class="w-full max-w-[620px] bg-card p-[22px]">
          <div class="flex flex-col gap-1 rounded-[4px] bg-background px-[18px] py-4">
            <span class="font-mono text-[13px] leading-[22px] text-foreground">{{ lines[0] }}</span>
            <span class="font-mono text-[13px] leading-[22px] text-foreground">{{ lines[1] }}</span>
            <span class="font-mono text-[12px] leading-[20px] text-primary">{{ lines[2] }}</span>
          </div>

          <div class="flex flex-wrap items-center gap-[10px] pt-[18px]">
            <Button
              type="button"
              class="h-auto rounded-[4px] px-[18px] py-3 text-[14px] font-semibold"
            >
              Copy message
            </Button>
            <Button
              type="button"
              variant="outline"
              class="h-auto rounded-[4px] border-border px-[18px] py-3 text-[14px] font-medium"
            >
              Add to calendar
            </Button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
