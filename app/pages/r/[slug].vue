<script setup lang="ts">
import { ChevronLeft, ChevronRight, Lock, PanelLeft, PanelRight, Plus, SlidersHorizontal } from '@lucide/vue'
import { useLocalStorage, useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRoomSession } from '@/composables/useRoomSession'
import { useViewerProfile } from '@/composables/useViewerProfile'
import { useViewerTimeZone } from '@/composables/useViewerTimeZone'
import { copyText } from '@/utils/clipboard'
import { cityAbbr, type CityInput, type RoomCity } from '@/utils/room'
import { roomErrorMessage } from '@/utils/roomApi'
import {
  availableInWindow,
  computeWindows,
  dateFromISODate,
  formatClock,
  formatDateInZone,
  formatHourTick,
  formatRange,
  getOffsetMinutes,
  mod,
  todayInZone,
  todayISODate,
  uncoveredNote,
  windowMargins,
  zoneLabel,
  type TimeFormat,
} from '@/utils/time'

definePageMeta({ layout: 'room' })

const session = useRoomSession()
const { snapshot, sessionId, pending, expired, gone, now, addOpen, viewDate, locked } = session
const { openNewRoom } = useNewRoom()

const isDesktop = useMediaQuery('(min-width: 1024px)')

const timeFormat = useLocalStorage<TimeFormat>('terrmin:time-format', '24h')
const { timezone: viewerTimezone, offset: viewerOffset, label: viewerLabel, setTimezone: setViewerTimezone } = useViewerTimeZone(viewDate)
const {
  person: viewerPerson,
  workStart: viewerWorkStart,
  workEnd: viewerWorkEnd,
  visible: viewerVisible,
  setPerson: setViewerPerson,
  setHours: setViewerHours,
  setVisible: setViewerVisible,
} = useViewerProfile()
const busy = ref(false)
const railOpen = ref(false)
const panelOpen = ref(false)

watch(addOpen, (open) => {
  if (open && !isDesktop.value) railOpen.value = true
})

watch(railOpen, (open) => {
  if (!open && addOpen.value) addOpen.value = false
})

const hourTicks = computed(() =>
  Array.from({ length: 12 }, (_, index) => formatHourTick(index * 120, timeFormat.value)),
)

const room = computed(() => snapshot.value?.room ?? null)
const cities = computed(() => snapshot.value?.cities ?? [])
const viewerCity = computed<RoomCity>(() => ({
  id: '__viewer__',
  label: zoneLabel(viewerTimezone.value),
  timezone: viewerTimezone.value,
  person: viewerPerson.value,
  workStart: viewerWorkStart.value,
  workEnd: viewerWorkEnd.value,
  sessionId: sessionId.value || null,
  createdAt: 0,
}))
const allCities = computed(() =>
  viewerVisible.value ? [viewerCity.value, ...cities.value] : cities.value,
)
const duration = computed(() => room.value?.duration ?? 60)
const confirmed = computed(() => room.value?.confirmed ?? null)

// One recompute per minute: `now` ticks every second, the slot grid does not.
const minuteNow = computed(() => Math.floor(now.value / 60_000) * 60_000)

const windows = computed(() =>
  computeWindows(allCities.value, viewDate.value, duration.value, { now: minuteNow.value }),
)
const hasWindow = computed(() => Boolean(confirmed.value) || windows.value.length > 0)
const start = computed(() => confirmed.value?.start ?? windows.value[0]?.start ?? 0)
const end = computed(() => confirmed.value?.end ?? start.value + duration.value)
const available = computed(() =>
  viewDate.value ? availableInWindow(allCities.value, viewDate.value, start.value, end.value) : 0,
)

const selectedMargins = computed(() =>
  hasWindow.value && viewDate.value
    ? windowMargins(allCities.value, viewDate.value, start.value, end.value)
    : [],
)

const coverageNote = computed(() =>
  confirmed.value
    ? null
    : uncoveredNote(allCities.value.map(city => city.label), selectedMargins.value),
)

const viewerStart = computed(() => (hasWindow.value ? mod(start.value + viewerOffset.value, 1440) : 0))
const viewerEnd = computed(() => viewerStart.value + duration.value)
const viewerRange = computed(() =>
  hasWindow.value ? formatRange(viewerStart.value, viewerEnd.value, timeFormat.value) : '—',
)
const utcRange = computed(() =>
  hasWindow.value ? `${formatRange(start.value, end.value, timeFormat.value)} UTC` : '',
)

const link = computed(() => (import.meta.client ? window.location.href : ''))

const shortDate = computed(() => {
  if (!viewDate.value) return ''
  return formatDateInZone(viewDate.value, start.value, viewerTimezone.value)
})

const barDate = computed(() => {
  if (!viewDate.value) return ''
  return formatDateInZone(viewDate.value, 12 * 60, viewerTimezone.value).toUpperCase()
})

const summaryLabel = computed(() =>
  confirmed.value ? 'CONFIRMED WINDOW' : 'SHARED WINDOW',
)

const summaryAvailability = computed(() => {
  if (!hasWindow.value || confirmed.value) return null
  const count = allCities.value.length
  return available.value >= count
    ? `all ${count} available`
    : `${available.value} of ${count} available`
})

const confirmedAgo = computed(() => {
  const at = room.value?.confirmedAt
  if (!at) return ''
  const minutes = Math.max(0, Math.floor((now.value - at) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.floor(minutes / 60)}h ago`
})

const windowPassed = computed(() => {
  if (!confirmed.value || !viewDate.value) return false
  const endInstant = Date.parse(`${viewDate.value}T00:00:00Z`) + end.value * 60_000
  return endInstant < now.value
})

const summaryNote = computed(() => {
  if (confirmed.value) {
    const base = `${shortDate.value} · locked`
    if (windowPassed.value) return `${base} · window passed`
    return confirmedAgo.value ? `${base} · confirmed ${confirmedAgo.value}` : base
  }
  if (!hasWindow.value) return 'No slots left for this day'
  return coverageNote.value
})

const isToday = computed(() => viewDate.value === todayInZone(viewerTimezone.value))

useHead(() => ({
  title: room.value ? `${room.value.name} — Terrmin` : 'Terrmin',
}))

function localStart(city: { timezone: string }): string {
  const offset = getOffsetMinutes(city.timezone, dateFromISODate(viewDate.value || todayISODate()))
  return formatClock(mod(start.value + offset, 1440), timeFormat.value)
}

function shiftDate(days: number) {
  if (locked.value) return
  const date = dateFromISODate(viewDate.value || todayISODate())
  date.setUTCDate(date.getUTCDate() + days)
  viewDate.value = date.toISOString().slice(0, 10)
}

function resetDate() {
  if (locked.value) return
  viewDate.value = todayInZone(viewerTimezone.value)
}

async function chooseDuration(minutes: number) {
  if (busy.value || locked.value || minutes === duration.value) return
  busy.value = true
  try {
    await session.setDuration(minutes)
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not change the window length.'))
  }
  finally {
    busy.value = false
  }
}

function onDurationChange(value: unknown) {
  const minutes = Number(value)
  if (!Number.isNaN(minutes)) chooseDuration(minutes)
}

function onFormatChange(value: unknown) {
  if (value === '12h' || value === '24h') timeFormat.value = value
}

async function addCities(inputs: CityInput[]) {
  if (busy.value || locked.value || inputs.length === 0) return
  busy.value = true
  try {
    for (const input of inputs) await session.addCity(input)
    addOpen.value = false
    toast.success(inputs.length === 1 ? `${inputs[0].label} added` : `${inputs.length} cities added`)
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not add those cities.'))
  }
  finally {
    busy.value = false
  }
}

function promptViewerZone() {
  toast(`Add ${viewerLabel.value} as your time?`, {
    action: { label: 'Set as default', onClick: () => setViewerVisible(true) },
  })
}

function changeViewerTimezone(zone: string) {
  setViewerTimezone(zone)
  if (!viewerVisible.value) promptViewerZone()
}

function removeViewerCity() {
  setViewerVisible(false)
  toast('Your time zone removed', {
    action: { label: 'Set as default', onClick: () => setViewerVisible(true) },
  })
}

async function removeCity(cityId: string) {
  if (locked.value) return
  try {
    await session.removeCity(cityId)
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not remove that clock.'))
  }
}

async function renameCity(cityId: string, person: string) {
  if (locked.value) return
  try {
    await session.setCityPerson(cityId, person)
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not rename that clock.'))
  }
}

async function updateHours(cityId: string, workStart: number, workEnd: number) {
  if (locked.value) return
  try {
    await session.setCityHours(cityId, workStart, workEnd)
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not update those hours.'))
  }
}

async function confirmWindow() {
  if (busy.value || locked.value || !hasWindow.value || windows.value.length === 0) return
  busy.value = true
  try {
    await session.confirmWindow(start.value, end.value, viewDate.value)
    addOpen.value = false
    await copyMessage(false)
    toast.success('Window locked · copied', {
      action: { label: 'Undo', onClick: () => clearConfirm() },
    })
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not lock that window.'))
  }
  finally {
    busy.value = false
  }
}

async function clearConfirm() {
  try {
    await session.clearConfirm()
    toast('Window unlocked')
  }
  catch (error) {
    toast.error(roomErrorMessage(error, 'Could not unlock the window.'))
  }
}

async function copyMessage(announce = true) {
  if (!room.value || !hasWindow.value) return

  const lines = [
    `${room.value.name} · ${shortDate.value} · ${duration.value / 60}h`,
    `${viewerRange.value} ${viewerLabel.value}`,
    utcRange.value,
    allCities.value.map(city => `${cityAbbr(city.label)} ${localStart(city)}`).join(' · '),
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
  if (!viewerVisible.value) {
    requestAnimationFrame(() => promptViewerZone())
  }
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

  <div v-else-if="gone" class="flex flex-1 items-center justify-center bg-card px-6">
    <Empty class="w-full max-w-[420px] border border-border bg-card p-7">
      <EmptyHeader>
        <EmptyTitle class="font-display text-[28px] font-black leading-[1.05] tracking-[-1px]">
          This room is gone.
        </EmptyTitle>
        <EmptyDescription class="text-[13px] leading-[20px]">
          The link does not match a room. Nothing was kept.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button @click="openNewRoom">
          Open a new room
        </Button>
      </EmptyContent>
    </Empty>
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
        <Button @click="openNewRoom">
          Start a new room
        </Button>
      </EmptyContent>
    </Empty>
  </div>

  <div v-else-if="snapshot" class="flex min-h-0 flex-1 flex-col overflow-hidden">
    <div class="flex shrink-0 items-center justify-between gap-x-4 border-b border-border px-4 py-2.5 lg:h-14 lg:px-5 lg:py-0">
      <div class="flex min-w-0 items-center gap-2.5">
        <Button variant="ghost" size="icon-sm" aria-label="Previous day" :disabled="busy || locked" @click="shiftDate(-1)">
          <ChevronLeft data-icon />
        </Button>
        <span class="whitespace-nowrap font-mono text-[12px] tracking-[0.6px] text-foreground">
          {{ barDate || '—' }}
        </span>
        <Button variant="ghost" size="icon-sm" aria-label="Next day" :disabled="busy || locked" @click="shiftDate(1)">
          <ChevronRight data-icon />
        </Button>
        <Separator orientation="vertical" class="hidden h-[18px] lg:block" />
        <Button variant="ghost" size="sm" class="hidden text-[13px] lg:inline-flex" :disabled="isToday || locked" @click="resetDate">
          Today
        </Button>
      </div>

      <div class="hidden items-center gap-3.5 lg:flex">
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
            :disabled="busy || locked"
          >
            {{ option }}m
          </ToggleGroupItem>
        </ToggleGroup>

        <ToggleGroup
          type="single"
          :model-value="timeFormat"
          class="overflow-hidden rounded-[4px] border border-border"
          @update:model-value="onFormatChange"
        >
          <ToggleGroupItem
            v-for="option in ['12h', '24h'] as const"
            :key="option"
            :value="option"
            class="px-[11px] py-1.5 font-mono text-[11px]"
          >
            {{ option }}
          </ToggleGroupItem>
        </ToggleGroup>

        <TimeZonePicker
          :model-value="viewerTimezone"
          :date="viewDate"
          @update:model-value="changeViewerTimezone"
        />
      </div>

      <div class="flex items-center gap-2 lg:hidden">
        <TimeZonePicker
          compact
          :model-value="viewerTimezone"
          :date="viewDate"
          @update:model-value="changeViewerTimezone"
        />

        <Popover>
          <PopoverTrigger as-child>
            <Button variant="outline" size="icon-sm" aria-label="Time settings">
              <SlidersHorizontal data-icon />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" class="w-60 p-3">
            <div class="flex flex-col gap-3">
              <div class="flex flex-col gap-1.5">
                <span class="font-mono text-[9px] tracking-[1px] text-faint">WINDOW</span>
                <ToggleGroup
                  type="single"
                  :model-value="String(duration)"
                  class="w-full overflow-hidden rounded-[4px] border border-border"
                  @update:model-value="onDurationChange"
                >
                  <ToggleGroupItem
                    v-for="option in [30, 60, 90]"
                    :key="option"
                    :value="String(option)"
                    class="flex-1 px-[11px] py-1.5 font-mono text-[11px]"
                    :disabled="busy || locked"
                  >
                    {{ option }}m
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div class="flex flex-col gap-1.5">
                <span class="font-mono text-[9px] tracking-[1px] text-faint">TIME</span>
                <ToggleGroup
                  type="single"
                  :model-value="timeFormat"
                  class="w-full overflow-hidden rounded-[4px] border border-border"
                  @update:model-value="onFormatChange"
                >
                  <ToggleGroupItem
                    v-for="option in ['12h', '24h'] as const"
                    :key="option"
                    :value="option"
                    class="flex-1 px-[11px] py-1.5 font-mono text-[11px]"
                  >
                    {{ option }}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>

    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <div class="hidden lg:flex">
        <RoomRail
          :cities="cities"
          :sessions="snapshot.presence.sessions"
          :session-id="sessionId"
          :date="viewDate"
          :now="now"
          :viewer-timezone="viewerTimezone"
          :viewer-offset="viewerOffset"
          :viewer-person="viewerPerson"
          :viewer-work-start="viewerWorkStart"
          :viewer-work-end="viewerWorkEnd"
          :viewer-visible="viewerVisible"
          :adding="addOpen"
          :busy="busy"
          :locked="locked"
          @add="addOpen = true"
          @close="addOpen = false"
          @submit="addCities"
          @person="renameCity"
          @hours="updateHours"
          @remove="removeCity"
          @viewer-person="setViewerPerson"
          @viewer-hours="setViewerHours"
          @viewer-remove="removeViewerCity"
        />
      </div>

      <Sheet v-if="!isDesktop" v-model:open="railOpen">
        <SheetContent side="left" class="w-[86vw] max-w-[320px] gap-0 border-r-border bg-card p-0">
          <SheetHeader class="h-12 shrink-0 flex-row items-center border-b border-border px-5 pr-12">
            <SheetTitle class="font-mono text-[10px] font-normal uppercase tracking-[1px] text-faint">
              Cities
            </SheetTitle>
            <SheetDescription class="sr-only">
              City clocks in this room.
            </SheetDescription>
          </SheetHeader>
          <div class="flex min-h-0 flex-1">
            <RoomRail
              :cities="cities"
              :sessions="snapshot.presence.sessions"
              :session-id="sessionId"
              :date="viewDate"
              :now="now"
              :viewer-timezone="viewerTimezone"
              :viewer-offset="viewerOffset"
              :viewer-person="viewerPerson"
              :viewer-work-start="viewerWorkStart"
              :viewer-work-end="viewerWorkEnd"
              :viewer-visible="viewerVisible"
              :adding="addOpen"
              :busy="busy"
              :locked="locked"
              @add="addOpen = true"
              @close="addOpen = false"
              @submit="addCities"
              @person="renameCity"
              @hours="updateHours"
              @remove="removeCity"
              @viewer-person="setViewerPerson"
              @viewer-hours="setViewerHours"
              @viewer-remove="removeViewerCity"
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet v-if="!isDesktop" v-model:open="panelOpen">
        <SheetContent side="right" class="w-[92vw] max-w-[380px] gap-0 border-l-border bg-card p-0">
          <SheetHeader class="h-12 shrink-0 flex-row items-center border-b border-border px-5 pr-12">
            <SheetTitle class="font-mono text-[10px] font-normal uppercase tracking-[1px] text-faint">
              Window
            </SheetTitle>
            <SheetDescription class="sr-only">
              Shared window and each city's local time.
            </SheetDescription>
          </SheetHeader>
          <div class="flex min-h-0 flex-1 overflow-hidden">
            <WindowPanel
              class="h-full min-h-0"
              :cities="allCities"
              :date="viewDate"
              :start="start"
              :end="end"
              :format="timeFormat"
              :viewer-offset="viewerOffset"
              :viewer-timezone="viewerTimezone"
              :viewer-label="viewerLabel"
              :total="allCities.length"
              :confirmed="Boolean(confirmed)"
              :has-window="hasWindow"
              :margins="selectedMargins"
              :busy="busy"
              :name="room?.name"
              @confirm="confirmWindow"
              @clear="clearConfirm"
              @copy="copyMessage()"
              @calendar="() => {}"
            />
          </div>
        </SheetContent>
      </Sheet>

      <div class="flex min-h-0 min-w-0 flex-1 flex-col pb-[72px] lg:pb-0">
        <div v-if="allCities.length > 0" class="shrink-0 p-5 pb-0">
          <div class="flex min-h-[84px] items-center justify-between gap-4 rounded-[4px] bg-accent px-5 py-3">
            <div class="flex min-w-0 flex-col gap-1.5">
              <span class="flex items-center gap-1.5 font-mono text-[10px] tracking-[1px] text-primary">
                <Lock v-if="confirmed" class="size-3" />
                {{ summaryLabel }}
              </span>
              <div class="flex min-w-0 flex-wrap items-baseline gap-2.5">
                <span class="font-display text-[22px] font-black tracking-[-0.6px] text-foreground">
                  {{ viewerRange }}
                </span>
                <span class="font-mono text-[10px] text-muted-foreground">{{ viewerLabel }}</span>
              </div>
              <div class="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-[10px]">
                <span v-if="hasWindow && viewerTimezone !== 'UTC'" class="text-faint">{{ utcRange }}</span>
                <span
                  v-if="hasWindow && viewerTimezone !== 'UTC' && summaryNote"
                  class="text-faint"
                  aria-hidden="true"
                >·</span>
                <span v-if="summaryNote" :class="coverageNote ? 'text-amber-600' : 'text-faint'">
                  {{ summaryNote }}
                </span>
              </div>
            </div>

            <span v-if="summaryAvailability" class="shrink-0 self-start font-mono text-[10px] text-faint">
              {{ summaryAvailability }}
            </span>

            <div v-if="confirmed" class="flex shrink-0 items-center gap-2">
              <Badge variant="outline" class="gap-2 border-primary/25 bg-card/70 px-3 py-1.5 font-mono text-[10px] text-primary">
                <Lock class="size-3" />
                locked for {{ allCities.length }} people
              </Badge>
            </div>
          </div>
        </div>

        <div v-if="allCities.length === 0" class="flex min-h-0 flex-1 flex-col px-5 pb-4 pt-1 lg:px-6 lg:pb-5">
          <div class="flex h-11 w-full shrink-0 items-start justify-between pt-3.5 font-mono text-[11px] text-faint">
            <span v-for="tick in hourTicks" :key="tick">{{ tick }}</span>
          </div>

          <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5">
            <h1 class="font-display text-[34px] font-black leading-none tracking-[-1.2px] text-foreground">
              Who is awake?
            </h1>
            <p class="w-full max-w-[380px] text-center text-[14px] leading-[22px] text-muted-foreground">
              Add two cities and the hour they share is drawn across both rows. Names come later, if
              anyone wants one.
            </p>
            <Button class="mt-2 w-full max-w-[300px] lg:hidden" @click="addOpen = true">
              Add your first city
              <Plus data-icon="inline-end" />
            </Button>
          </div>

          <div class="w-full shrink-0 pt-4 text-[12px] text-faint">
            Nothing is stored until you share the link.
          </div>
        </div>

        <RoomGrid
          v-else
          class="min-h-0 flex-1 lg:mx-5"
          :cities="allCities"
          :date="viewDate"
          :duration="duration"
          :window-start="start"
          :viewer-offset="viewerOffset"
          :format="timeFormat"
          :now="now"
          :has-window="hasWindow"
        />
      </div>

      <div v-if="allCities.length > 0" class="hidden shrink-0 lg:flex lg:w-[344px]">
        <WindowPanel
          class="border-t border-border lg:min-h-0 lg:border-l lg:border-t-0"
          :cities="allCities"
          :date="viewDate"
          :start="start"
          :end="end"
          :format="timeFormat"
          :viewer-offset="viewerOffset"
          :viewer-timezone="viewerTimezone"
          :viewer-label="viewerLabel"
          :total="allCities.length"
          :confirmed="Boolean(confirmed)"
          :has-window="hasWindow"
          :margins="selectedMargins"
          :busy="busy"
          :name="room?.name"
          @confirm="confirmWindow"
          @clear="clearConfirm"
          @copy="copyMessage()"
          @calendar="() => {}"
        />
      </div>

      <div class="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
        <Button
          variant="outline"
          size="icon"
          class="pointer-events-auto size-10 rounded-[4px] bg-card shadow-sm"
          aria-label="Open cities sidebar"
          title="Cities"
          @click="railOpen = true"
        >
          <PanelLeft class="size-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          class="pointer-events-auto size-10 rounded-[4px] bg-card shadow-sm"
          aria-label="Open window sidebar"
          title="Window"
          @click="panelOpen = true"
        >
          <PanelRight class="size-4" />
        </Button>
      </div>
    </div>
  </div>
</template>
