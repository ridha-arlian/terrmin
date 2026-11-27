<script setup lang="ts">
import { ChevronLeft, ChevronRight, Lock } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRoomSession } from '@/composables/useRoomSession'
import { copyText } from '@/utils/clipboard'
import { cityAbbr, type CityInput } from '@/utils/room'
import {
  availableInWindow,
  computeWindows,
  dateFromISODate,
  formatClock,
  formatRange,
  formatRoomDate,
  formatRoomDateShort,
  getOffsetMinutes,
  mod,
  todayISODate,
} from '@/utils/time'

definePageMeta({ layout: 'room' })

const session = useRoomSession()
const { snapshot, sessionId, pending, expired, now, addOpen, viewDate } = session

const spanHours = ref<12 | 24>(24)
const busy = ref(false)

const room = computed(() => snapshot.value?.room ?? null)
const cities = computed(() => snapshot.value?.cities ?? [])
const duration = computed(() => room.value?.duration ?? 60)
const confirmed = computed(() => room.value?.confirmed ?? null)

const windows = computed(() => computeWindows(cities.value, viewDate.value, duration.value))
const start = computed(() => confirmed.value?.start ?? windows.value[0]?.start ?? 0)
const end = computed(() => start.value + duration.value)
const available = computed(() =>
  viewDate.value ? availableInWindow(cities.value, viewDate.value, start.value, end.value) : 0,
)

const link = computed(() => (import.meta.client ? window.location.href : ''))

const expiryLabel = computed(() => {
  if (!room.value) return ''
  const remaining = Math.max(0, room.value.expiresAt - now.value)
  if (remaining <= 0) return 'expired'
  const minutes = Math.ceil(remaining / 60_000)
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours > 0 ? `${hours}h ${rest}m` : `${rest}m`
})

const shortDate = computed(() => {
  if (!viewDate.value) return ''
  return formatRoomDate(viewDate.value).replace(',', '').replace(/\s+\d{4}$/, '')
})

const barDate = computed(() => {
  if (!viewDate.value) return ''
  return formatRoomDateShort(viewDate.value).replace(',', '')
})

const summaryLabel = computed(() =>
  confirmed.value
    ? `CONFIRMED · ${cities.value.length} OF ${cities.value.length}`
    : 'SHARED WINDOW',
)

const summaryDetail = computed(() => {
  if (confirmed.value) return `${shortDate.value} · every local time is below`
  return `${duration.value / 60}h · ${available.value} of ${cities.value.length} available`
})

const isToday = computed(() => viewDate.value === (room.value?.date ?? ''))

useHead(() => ({
  title: room.value ? `${room.value.name} — Terrmin` : 'Terrmin',
}))

function localStart(city: { timezone: string }): string {
  const offset = getOffsetMinutes(city.timezone, dateFromISODate(viewDate.value || todayISODate()))
  return formatClock(mod(start.value + offset, 1440))
}

function shiftDate(days: number) {
  const date = dateFromISODate(viewDate.value || todayISODate())
  date.setUTCDate(date.getUTCDate() + days)
  viewDate.value = date.toISOString().slice(0, 10)
}

function resetDate() {
  if (room.value) viewDate.value = room.value.date
}

async function chooseDuration(minutes: number) {
  if (busy.value || minutes === duration.value) return
  busy.value = true
  try {
    await session.setDuration(minutes)
  }
  catch {
    toast.error('Could not change the window length.')
  }
  finally {
    busy.value = false
  }
}

function onDurationChange(value: unknown) {
  const minutes = Number(value)
  if (!Number.isNaN(minutes)) chooseDuration(minutes)
}

function onSpanChange(value: unknown) {
  const hours = Number(value)
  if (hours === 12 || hours === 24) spanHours.value = hours
}

async function addCity(input: CityInput) {
  if (busy.value) return
  busy.value = true
  try {
    await session.addCity(input)
    addOpen.value = false
    toast.success(`${input.label} added`)
  }
  catch {
    toast.error('Could not add that city.')
  }
  finally {
    busy.value = false
  }
}

async function removeCity(cityId: string) {
  try {
    await session.removeCity(cityId)
  }
  catch {
    toast.error('Could not remove that clock.')
  }
}

async function confirmWindow() {
  if (busy.value || windows.value.length === 0) return
  busy.value = true
  try {
    await session.confirmWindow(start.value, end.value)
    await copyMessage(false)
    toast.success('Window confirmed · copied to clipboard')
  }
  catch {
    toast.error('Could not confirm that window.')
  }
  finally {
    busy.value = false
  }
}

async function clearConfirm() {
  try {
    await session.clearConfirm()
    toast('Confirmation cleared')
  }
  catch {
    toast.error('Could not clear the confirmation.')
  }
}

async function copyMessage(announce = true) {
  if (!room.value) return

  const lines = [
    `${room.value.name} · ${shortDate.value} · ${duration.value / 60}h`,
    `${formatRange(start.value, end.value)} UTC`,
    cities.value.map(city => `${cityAbbr(city.label)} ${localStart(city)}`).join(' · '),
    link.value,
  ]

  const copied = await copyText(lines.join('\n'))
  if (announce) {
    if (copied) toast.success('Message copied to clipboard')
    else toast.error('Could not copy the message.')
  }
}

function onKeydown(event: KeyboardEvent) {
  if (!snapshot.value) return
  const meta = event.metaKey || event.ctrlKey

  if (event.key === 'Escape') {
    if (addOpen.value) {
      addOpen.value = false
      return
    }
    if (confirmed.value) clearConfirm()
    return
  }

  if (meta && event.key === 'Enter') {
    event.preventDefault()
    if (!confirmed.value) confirmWindow()
    return
  }

  if (meta && event.key.toLowerCase() === 'c' && !window.getSelection()?.toString()) {
    event.preventDefault()
    copyMessage()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div v-if="pending" class="flex flex-1 items-center justify-center bg-card">
    <div class="flex flex-col items-center gap-3">
      <Skeleton class="size-2 rounded-[1px]" />
      <span class="font-mono text-[10px] tracking-[1px] text-faint">OPENING ROOM</span>
    </div>
  </div>

  <div v-else-if="expired" class="flex flex-1 items-center justify-center bg-card px-6">
    <Empty class="w-full max-w-[420px] border border-border bg-card p-7">
      <EmptyHeader>
        <EmptyTitle class="font-display text-[28px] font-black leading-[1.05] tracking-[-1px]">
          This room expired.
        </EmptyTitle>
        <EmptyDescription class="text-[13px] leading-[20px]">
          Rooms self-destruct 24 hours after they are opened. Nothing was kept.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button as-child>
          <NuxtLink to="/new">Start a new room</NuxtLink>
        </Button>
      </EmptyContent>
    </Empty>
  </div>

  <div v-else-if="snapshot" class="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
    <div class="hidden lg:flex">
      <RoomRail
        :cities="cities"
        :sessions="snapshot.presence.sessions"
        :session-id="sessionId"
        :date="viewDate"
        :now="now"
        @add="addOpen = true"
        @remove="removeCity"
      />
    </div>

    <Dialog v-model:open="addOpen">
      <DialogContent class="p-0 sm:max-w-[352px]">
        <DialogHeader class="sr-only">
          <DialogTitle>Add a city clock</DialogTitle>
          <DialogDescription>Search a city or time zone to add to this room.</DialogDescription>
        </DialogHeader>
        <CitySearchForm
          :date="viewDate || todayISODate()"
          show-close
          hide-header
          @close="addOpen = false"
          @submit="addCity"
        />
      </DialogContent>
    </Dialog>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <div class="shrink-0 p-5 pb-0">
        <div class="flex h-[84px] items-center justify-between gap-4 rounded-[4px] bg-accent px-5">
          <div class="flex min-w-0 flex-col gap-1.5">
            <span class="font-mono text-[10px] tracking-[1px] text-primary">{{ summaryLabel }}</span>
            <div class="flex min-w-0 flex-wrap items-baseline gap-2.5">
              <span class="font-display text-[22px] font-black tracking-[-0.6px] text-foreground">
                {{ formatRange(confirmed?.start ?? start, confirmed?.end ?? end) }} UTC
              </span>
              <span class="font-mono text-[10px] text-muted-foreground">{{ summaryDetail }}</span>
            </div>
          </div>

          <div v-if="confirmed" class="flex shrink-0 items-center gap-2">
            <Badge variant="outline" class="gap-2 border-primary/25 bg-card/70 px-3 py-1.5 font-mono text-[10px] text-primary">
              <Lock class="size-3" />
              locked for {{ cities.length }} people
            </Badge>
            <Button variant="ghost" size="sm" class="text-[12px]" @click="clearConfirm">
              Clear
            </Button>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-2.5 lg:h-14 lg:flex-nowrap lg:px-5 lg:py-0">
        <div class="flex min-w-0 items-center gap-2.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous day" @click="shiftDate(-1)">
            <ChevronLeft data-icon />
          </Button>
          <span class="whitespace-nowrap font-mono text-[12px] tracking-[0.6px] text-foreground">
            {{ barDate || '—' }}
          </span>
          <Button variant="ghost" size="icon-sm" aria-label="Next day" @click="shiftDate(1)">
            <ChevronRight data-icon />
          </Button>
          <Separator orientation="vertical" class="h-[18px]" />
          <Button variant="ghost" size="sm" class="text-[13px]" :disabled="isToday" @click="resetDate">
            Today
          </Button>
          <Separator orientation="vertical" class="h-[18px]" />
          <span class="hidden font-mono text-[10px] text-faint md:inline">each row in local time</span>
        </div>

        <div class="flex items-center gap-3.5">
          <ToggleGroup
            type="single"
            :model-value="String(duration)"
            class="overflow-hidden rounded-[4px] border border-border"
            @update:model-value="onDurationChange"
          >
            <ToggleGroupItem
              v-for="option in [30, 60, 90]"
              :key="option"
              :value="String(option)"
              class="px-[11px] py-1.5 font-mono text-[11px]"
              :disabled="busy"
            >
              {{ option }}m
            </ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            type="single"
            :model-value="String(spanHours)"
            class="overflow-hidden rounded-[4px] border border-border"
            @update:model-value="onSpanChange"
          >
            <ToggleGroupItem
              v-for="option in [12, 24] as const"
              :key="option"
              :value="String(option)"
              class="px-[11px] py-1.5 font-mono text-[11px]"
            >
              {{ option }}h
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <RoomGrid
        class="min-h-0 flex-1"
        :cities="cities"
        :date="viewDate"
        :duration="duration"
        :window-start="start"
        :span-hours="spanHours"
        :now="now"
      />
    </div>

    <WindowPanel
      class="max-h-[38dvh] shrink-0 border-t border-border lg:max-h-none lg:min-h-0 lg:w-[344px] lg:border-l lg:border-t-0"
      :cities="cities"
      :date="viewDate"
      :start="start"
      :end="end"
      :available="available"
      :total="cities.length"
      :confirmed="Boolean(confirmed)"
      :busy="busy"
      :name="room?.name"
      :expires-label="expiryLabel"
      @confirm="confirmWindow"
      @clear="clearConfirm"
      @copy="copyMessage()"
      @calendar="() => {}"
    />
  </div>
</template>
