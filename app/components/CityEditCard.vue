<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'

const props = defineProps<{
  label: string
  offset: string
  person: string
  workStart: number
  workEnd: number
  autofocus?: boolean
  removeLabel?: string
}>()

const emit = defineEmits<{
  'update:person': [value: string]
  'update:hours': [range: [number, number]]
  remove: []
  done: []
}>()

const nameInput = ref<ComponentPublicInstance | null>(null)

onMounted(async () => {
  if (!props.autofocus) return
  await nextTick()
  const el = nameInput.value?.$el as HTMLInputElement | undefined
  el?.focus()
  el?.select()
})

function clampHour(value: unknown): number {
  const hour = Number(value)
  if (!Number.isFinite(hour)) return 0
  return Math.min(23, Math.max(0, Math.trunc(hour)))
}

function padHour(hour: number): string {
  return String(hour).padStart(2, '0')
}

function onPersonInput(value: string | number) {
  emit('update:person', String(value))
}

function setHours(value: number | number[]) {
  const values = Array.isArray(value) ? value : [value, props.workEnd]
  emit('update:hours', [
    clampHour(values[0] ?? props.workStart),
    clampHour(values[1] ?? props.workEnd),
  ])
}
</script>

<template>
  <div class="rounded-[4px] border border-hair bg-paper/40 p-2">
    <div class="flex items-center justify-between gap-2">
      <span class="truncate text-[13px] font-semibold text-foreground">
        {{ label }}
      </span>
      <span class="flex shrink-0 items-center gap-1.5">
        <span class="font-mono text-[9px] text-faint">{{ offset }}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          class="text-faint hover:text-foreground"
          :aria-label="removeLabel || `Remove ${label}`"
          @click="emit('remove')"
        >
          <X />
        </Button>
      </span>
    </div>
    <Input
      ref="nameInput"
      :model-value="person"
      type="text"
      maxlength="48"
      placeholder="name or @handle (optional)"
      :aria-label="`Person for ${label} (optional)`"
      class="mt-1.5 h-8 rounded-[3px] px-2 text-[12px]"
      @update:model-value="onPersonInput"
      @keydown.enter.prevent="emit('done')"
      @keydown.esc.prevent="emit('done')"
    />
    <div class="mt-2 flex flex-col gap-1.5">
      <div class="flex items-center justify-between font-mono text-[9px] tracking-[1px] text-faint">
        <span>WORK HOURS</span>
        <span class="text-foreground">{{ padHour(workStart) }}–{{ padHour(workEnd) }}</span>
      </div>
      <Slider
        :model-value="[workStart, workEnd]"
        :min="0"
        :max="23"
        :step="1"
        :min-steps-between-thumbs="1"
        @update:model-value="setHours"
      />
    </div>
  </div>
</template>
