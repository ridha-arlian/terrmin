<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { Plus, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import CityEditCard from '@/components/CityEditCard.vue'
import CitySearchForm from '@/components/CitySearchForm.vue'
import type { CityInput, RoomCity } from '@/utils/room'
import { dateFromISODate, formatOffset, getOffsetMinutes, zoneLabel } from '@/utils/time'

const props = defineProps<{
  cities: RoomCity[]
  sessions: string[]
  sessionId: string
  date: string
  now: number
  viewerTimezone: string
  viewerOffset: number
  viewerPerson: string
  viewerWorkStart: number
  viewerWorkEnd: number
  viewerVisible: boolean
  adding?: boolean
  busy?: boolean
  locked?: boolean
}>()

const emit = defineEmits<{
  add: []
  remove: [cityId: string]
  submit: [value: CityInput[]]
  person: [cityId: string, person: string]
  hours: [cityId: string, workStart: number, workEnd: number]
  viewerPerson: [person: string]
  viewerHours: [workStart: number, workEnd: number]
  viewerRemove: []
  close: []
}>()

const VIEWER_ID = '__viewer__'

const editingCityId = ref<string | null>(null)
const draftPerson = ref('')
const hoursDraft = ref<[number, number]>([9, 17])
const editCard = ref<HTMLElement | null>(null)

function setEditCard(el: Element | ComponentPublicInstance | null) {
  editCard.value = el instanceof HTMLElement ? el : null
}

function isForeignViewer(city: RoomCity): boolean {
  return city.kind === 'viewer'
    && Boolean(city.sessionId)
    && city.sessionId !== props.sessionId
}

function startEdit(city: RoomCity) {
  if (props.locked || isForeignViewer(city)) return
  if (editingCityId.value && editingCityId.value !== city.id) closeEdit()
  editingCityId.value = city.id
  draftPerson.value = city.person
  hoursDraft.value = [city.workStart, city.workEnd]
}

function startViewerEdit() {
  if (props.locked) return
  if (editingCityId.value && editingCityId.value !== VIEWER_ID) closeEdit()
  editingCityId.value = VIEWER_ID
  draftPerson.value = props.viewerPerson
  hoursDraft.value = [props.viewerWorkStart, props.viewerWorkEnd]
}

function closeEdit() {
  if (editingCityId.value === VIEWER_ID) {
    if (draftPerson.value !== props.viewerPerson) emit('viewerPerson', draftPerson.value)
    const [start, end] = hoursDraft.value
    if (start !== props.viewerWorkStart || end !== props.viewerWorkEnd) {
      emit('viewerHours', start, end)
    }
    editingCityId.value = null
    return
  }

  const city = props.cities.find(item => item.id === editingCityId.value)
  if (city) {
    if (draftPerson.value !== city.person) emit('person', city.id, draftPerson.value)
    const [start, end] = hoursDraft.value
    if (start !== city.workStart || end !== city.workEnd) emit('hours', city.id, start, end)
  }
  editingCityId.value = null
}

function setDraftPerson(value: string) {
  draftPerson.value = value
}

function setDraftHours(range: [number, number]) {
  hoursDraft.value = range
}

onClickOutside(editCard, () => {
  if (editingCityId.value) closeEdit()
})

watch(() => props.locked, (locked) => {
  if (locked && editingCityId.value) editingCityId.value = null
})

function offsetFor(city: RoomCity): string {
  return formatOffset(getOffsetMinutes(city.timezone, dateFromISODate(props.date)))
}

function formatHours(start: number, end: number): string {
  return `${String(start).padStart(2, '0')}–${String(end).padStart(2, '0')}`
}

function hours(city: RoomCity): string {
  return formatHours(city.workStart, city.workEnd)
}

const viewerLabel = computed(() => zoneLabel(props.viewerTimezone))
const viewerOffsetLabel = computed(() => formatOffset(props.viewerOffset))
</script>

<template>
  <aside class="flex h-full w-full shrink-0 flex-col border-r border-border bg-card lg:w-[280px]">
    <div v-if="adding" class="flex min-h-0 flex-1 flex-col overflow-y-auto" @keydown.esc="emit('close')">
      <CitySearchForm
        :date="date"
        :busy="busy"
        @submit="emit('submit', $event)"
      />
    </div>

    <ScrollArea v-else class="min-h-0 flex-1">
      <div v-if="viewerVisible" class="relative">
        <div
          role="button"
          :tabindex="locked ? undefined : 0"
          :aria-disabled="locked || undefined"
          :title="locked ? 'Unlock to edit' : undefined"
          class="group flex h-16 items-center justify-between border-b border-hair px-5 transition-colors hover:bg-paper/50 focus-visible:bg-paper/50 focus-visible:outline-none"
          :class="locked ? 'cursor-not-allowed' : 'cursor-pointer'"
          @click="startViewerEdit"
          @keydown.enter.prevent="startViewerEdit"
          @keydown.space.prevent="startViewerEdit"
        >
          <div class="flex min-w-0 flex-col gap-[5px]">
            <span class="flex min-w-0 items-center gap-1.5">
              <span
                class="truncate text-left text-[14px] font-semibold leading-none transition-colors"
                :class="locked ? 'text-faint' : 'text-foreground group-hover:text-primary'"
              >
                {{ viewerPerson || 'no name yet' }}
              </span>
              <span class="shrink-0 rounded-[2px] bg-paper px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.5px] text-primary">
                you
              </span>
            </span>
            <span class="flex items-baseline gap-1.5 font-mono text-[10px] text-faint">
              <span class="truncate">{{ viewerLabel }}</span>
              <span class="shrink-0">{{ viewerOffsetLabel }}</span>
            </span>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <span class="font-mono text-[10px] text-faint transition-colors group-hover:text-foreground">
              {{ formatHours(viewerWorkStart, viewerWorkEnd) }}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              class="text-faint opacity-0 hover:text-foreground disabled:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Remove your time zone"
              :disabled="locked"
              :title="locked ? 'Unlock to edit' : undefined"
              @click.stop="emit('viewerRemove')"
              @keydown.stop
            >
              <X />
            </Button>
          </div>
        </div>

        <div
          v-if="editingCityId === VIEWER_ID"
          :ref="setEditCard"
          class="absolute inset-x-3 top-2 z-20 rounded-[4px] bg-card shadow-sm"
          @keydown.esc.stop="closeEdit"
        >
          <CityEditCard
            :label="viewerLabel"
            :offset="viewerOffsetLabel"
            :person="draftPerson"
            :work-start="hoursDraft[0]"
            :work-end="hoursDraft[1]"
            autofocus
            remove-label="Close edit"
            @update:person="setDraftPerson"
            @update:hours="setDraftHours"
            @remove="closeEdit"
            @done="closeEdit"
          />
        </div>
      </div>

      <template v-for="city in cities" :key="city.id">
        <div class="relative">
          <div
            role="button"
            :tabindex="locked || isForeignViewer(city) ? undefined : 0"
            :aria-disabled="locked || isForeignViewer(city) || undefined"
            :title="locked ? 'Unlock to edit' : isForeignViewer(city) ? 'Managed by another person' : undefined"
            class="group flex h-16 items-center justify-between border-b border-hair px-5 transition-colors hover:bg-paper/50 focus-visible:bg-paper/50 focus-visible:outline-none"
            :class="locked || isForeignViewer(city) ? 'cursor-not-allowed' : 'cursor-pointer'"
            @click="startEdit(city)"
            @keydown.enter.prevent="startEdit(city)"
            @keydown.space.prevent="startEdit(city)"
          >
            <div class="flex min-w-0 flex-col gap-[5px]">
              <span
                class="truncate text-left text-[14px] font-semibold leading-none transition-colors"
                :class="locked ? 'text-faint' : 'text-foreground group-hover:text-primary'"
              >
                {{ city.person || 'no name yet' }}
              </span>
              <span class="flex items-baseline gap-1.5 font-mono text-[10px] text-faint">
                <span class="truncate">{{ city.label }}</span>
                <span class="shrink-0">{{ offsetFor(city) }}</span>
              </span>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <span class="font-mono text-[10px] text-faint transition-colors group-hover:text-foreground">
                {{ hours(city) }}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                class="text-faint opacity-0 hover:text-foreground disabled:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                :aria-label="`Remove ${city.label}`"
                :disabled="locked || isForeignViewer(city)"
                :title="locked ? 'Unlock to edit' : isForeignViewer(city) ? 'Managed by another person' : undefined"
                @click.stop="emit('remove', city.id)"
                @keydown.stop
              >
                <X />
              </Button>
            </div>
          </div>

          <div
            v-if="editingCityId === city.id"
            :ref="setEditCard"
            class="absolute inset-x-3 top-2 z-20 rounded-[4px] bg-card shadow-sm"
            @keydown.esc.stop="closeEdit"
          >
            <CityEditCard
              :label="city.label"
              :offset="offsetFor(city)"
              :person="draftPerson"
              :work-start="hoursDraft[0]"
              :work-end="hoursDraft[1]"
              autofocus
              remove-label="Close edit"
              @update:person="setDraftPerson"
              @update:hours="setDraftHours"
              @remove="closeEdit"
              @done="closeEdit"
            />
          </div>
        </div>
      </template>

      <p
        v-if="cities.length === 0"
        class="px-5 py-5 text-[13px] leading-[20px] text-faint"
      >
        No clocks yet. Add the first city and its day appears on the rail.
      </p>
    </ScrollArea>

    <div class="shrink-0 p-5">
      <Button
        type="button"
        class="h-auto w-full rounded-[4px] py-[13px] text-[14px] font-semibold"
        :aria-expanded="Boolean(adding)"
        :disabled="locked"
        :title="locked ? 'Unlock to add cities' : undefined"
        @click="adding ? emit('close') : emit('add')"
      >
        {{ adding ? 'Cancel' : 'Add city' }}
        <X v-if="adding" data-icon="inline-end" />
        <Plus v-else data-icon="inline-end" />
      </Button>
    </div>
  </aside>
</template>
