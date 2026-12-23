<script setup lang="ts">
import { Globe } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { dateFromISODate, formatOffset, getOffsetMinutes, zoneLabel } from '@/utils/time'

const props = defineProps<{
  modelValue: string
  date: string
  compact?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const FALLBACK_ZONES = [
  'UTC',
  'Asia/Jakarta',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Lisbon',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Australia/Sydney',
]

const open = ref(false)
const query = ref('')
const offsetCache = new Map<string, number>()

const zones = computed(() => {
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
      .supportedValuesOf?.('timeZone')
    if (supported?.length) {
      return supported.includes('UTC') ? supported : ['UTC', ...supported]
    }
  }
  catch {
    // Fall through to the small list below.
  }
  return FALLBACK_ZONES
})

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return zones.value
  return zones.value.filter(zone => zone.replace(/_/g, ' ').toLowerCase().includes(needle))
})

const currentLabel = computed(() => `${zoneLabel(props.modelValue)} · ${zoneOffset(props.modelValue)}`)

function zoneOffset(zone: string): string {
  let offset = offsetCache.get(zone)
  if (offset === undefined) {
    offset = getOffsetMinutes(zone, dateFromISODate(props.date))
    offsetCache.set(zone, offset)
  }
  return formatOffset(offset)
}

function friendly(zone: string): string {
  return zone.replace(/_/g, ' ').replace(/\//g, ' / ')
}

function pick(zone: string) {
  emit('update:modelValue', zone)
  open.value = false
  query.value = ''
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        :class="compact
          ? 'size-8 justify-center p-0'
          : 'h-8 max-w-[180px] gap-1.5 px-2.5 font-mono text-[11px] font-normal'"
        :aria-label="`Change time zone, currently ${currentLabel}`"
      >
        <Globe class="size-3.5 shrink-0" />
        <span v-if="!compact" class="truncate">{{ currentLabel }}</span>
      </Button>
    </PopoverTrigger>

    <PopoverContent align="end" class="w-64 p-0">
      <div class="border-b border-hair p-2">
        <Input
          v-model="query"
          type="text"
          placeholder="Search time zone"
          aria-label="Search time zone"
          class="h-8 rounded-[3px] px-2 text-[12px]"
        />
      </div>

      <ScrollArea class="h-64">
        <div class="flex flex-col p-1">
          <button
            v-for="zone in filtered"
            :key="zone"
            type="button"
            class="flex items-baseline justify-between gap-2 rounded-[3px] px-2 py-[7px] text-left transition-colors hover:bg-paper"
            :class="zone === modelValue ? 'text-foreground' : 'text-muted-foreground'"
            @click="pick(zone)"
          >
            <span class="truncate text-[12px] font-medium">{{ friendly(zone) }}</span>
            <span class="shrink-0 font-mono text-[9px] text-faint">{{ zoneOffset(zone) }}</span>
          </button>

          <p v-if="filtered.length === 0" class="px-2 py-1 text-[12px] text-faint">
            No zone matches.
          </p>
        </div>
      </ScrollArea>
    </PopoverContent>
  </Popover>
</template>
