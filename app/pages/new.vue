<script setup lang="ts">
import { getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date'
import { ArrowRight, Calendar, Plus, X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar as CalendarPicker } from '@/components/ui/calendar'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createRoom, type CityInput } from '@/utils/room'
import {
  dateFromISODate,
  formatOffset,
  formatRoomDate,
  getOffsetMinutes,
  todayISODate,
} from '@/utils/time'

definePageMeta({ layout: 'create' })

useHead({ title: 'Terrmin — what are we scheduling?' })

interface DraftCity extends CityInput {
  id: string
}

const DEFAULT_CITIES: DraftCity[] = [
  { id: 'lisbon', label: 'Lisbon', timezone: 'Europe/Lisbon', workStart: 9, workEnd: 17 },
  { id: 'berlin', label: 'Berlin', timezone: 'Europe/Berlin', workStart: 9, workEnd: 17 },
  { id: 'cairo', label: 'Cairo', timezone: 'Africa/Cairo', workStart: 9, workEnd: 17 },
  { id: 'new-york', label: 'New York', timezone: 'America/New_York', workStart: 9, workEnd: 17 },
  { id: 'bengaluru', label: 'Bengaluru', timezone: 'Asia/Kolkata', workStart: 9, workEnd: 17 },
]

const name = ref('Design sync')
const date = ref(todayISODate(1))
const duration = ref(60)
const cities = ref<DraftCity[]>(DEFAULT_CITIES.map(city => ({ ...city })))
const addOpen = ref(false)
const dateOpen = ref(false)
const busy = ref(false)

const durationOptions = [30, 45, 60, 90, 120]

const axisCities = computed(() => cities.value.map(city => ({
  timezone: city.timezone,
  workStart: city.workStart,
  workEnd: city.workEnd,
})))

const dateLabel = computed(() => formatRoomDate(date.value))
const minDate = computed(() => today(getLocalTimeZone()))
const selectedDate = computed(() => parseDate(date.value))

const durationModel = computed({
  get: () => String(duration.value),
  set: (value: string) => {
    duration.value = Number(value)
  },
})

function offsetLabel(city: DraftCity): string {
  return formatOffset(getOffsetMinutes(city.timezone, dateFromISODate(date.value)))
}

function onDateChange(value: DateValue | undefined) {
  if (!value) return
  date.value = value.toString()
  dateOpen.value = false
}

function addCity(input: CityInput) {
  if (cities.value.length >= 24) {
    toast.error('That is the maximum number of clocks in one room.')
    return
  }

  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `c-${Date.now().toString(36)}`

  cities.value.push({ ...input, id })
  addOpen.value = false
}

function removeCity(id: string) {
  cities.value = cities.value.filter(city => city.id !== id)
}

async function submit() {
  if (busy.value) return

  if (name.value.trim().length < 2) {
    toast.error('Give the room a name first.')
    return
  }

  if (cities.value.length === 0) {
    toast.error('Add at least one city clock.')
    return
  }

  busy.value = true
  try {
    const result = createRoom({
      name: name.value.trim(),
      date: date.value,
      duration: duration.value,
      cities: cities.value.map(({ label, timezone, person, workStart, workEnd }) => ({
        label,
        timezone,
        person,
        workStart,
        workEnd,
      })),
    })

    await navigateTo(`/r/${result.slug}`)
  }
  catch {
    toast.error('Could not open the room.')
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-[720px] flex-col gap-[22px]">
    <div class="flex items-center gap-2">
      <span class="font-mono text-[10px] tracking-[1.4px] text-faint">NEW ROOM · ONE STEP</span>
    </div>

    <h1 class="font-display text-[40px] font-black leading-[0.98] tracking-[-2px] text-foreground sm:text-[52px] sm:leading-[52px]">
      What are we scheduling?
    </h1>

    <p class="max-w-[540px] text-[15px] leading-[24px] text-muted-foreground">
      Name it, pick a day, add the cities. The overlap builds as you type — no account, no
      calendar, nothing saved.
    </p>

    <form @submit.prevent="submit">
      <FieldGroup class="gap-[22px]">
        <Field class="gap-2">
          <FieldLabel for="room-name" class="font-mono text-[10px] tracking-[1px] text-faint">
            ROOM NAME
          </FieldLabel>
          <Input
            id="room-name"
            v-model="name"
            type="text"
            maxlength="80"
            autocomplete="off"
            placeholder="Design sync"
            class="h-[52px] rounded-[4px] px-[14px] text-[16px] font-medium"
          />
        </Field>

        <div class="flex w-full flex-col gap-4 sm:flex-row">
          <Field class="flex-1 gap-2">
            <FieldLabel class="font-mono text-[10px] tracking-[1px] text-faint">
              DATE
            </FieldLabel>
            <Popover v-model:open="dateOpen">
              <PopoverTrigger as-child>
                <Button
                  type="button"
                  variant="outline"
                  class="h-[52px] w-full justify-between rounded-[4px] px-[14px] text-[15px] font-medium"
                >
                  {{ dateLabel }}
                  <Calendar data-icon="inline-end" class="text-faint" />
                </Button>
              </PopoverTrigger>
              <PopoverContent class="w-auto p-0" align="start">
                <CalendarPicker
                  :model-value="selectedDate"
                  :min-value="minDate"
                  @update:model-value="onDateChange"
                />
              </PopoverContent>
            </Popover>
          </Field>

          <Field class="flex-1 gap-2">
            <FieldLabel class="font-mono text-[10px] tracking-[1px] text-faint">
              LENGTH
            </FieldLabel>
            <Select v-model="durationModel">
              <SelectTrigger class="h-[52px] w-full rounded-[4px] px-[14px] text-[15px] font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem v-for="option in durationOptions" :key="option" :value="String(option)">
                    {{ option }} minutes
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field class="gap-[10px]">
          <FieldLabel class="font-mono text-[10px] tracking-[1px] text-faint">
            CITY CLOCKS · {{ cities.length }}
          </FieldLabel>

          <div class="flex w-full flex-wrap items-center gap-2">
            <Badge
              v-for="city in cities"
              :key="city.id"
              variant="outline"
              class="gap-2 rounded-[4px] px-[10px] py-[7px] text-[13px] font-medium"
            >
              <span class="leading-none">{{ city.label }}</span>
              <span class="font-mono text-[10px] font-normal leading-none text-faint">{{ offsetLabel(city) }}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                class="-mr-1 text-faint hover:text-foreground"
                :aria-label="`Remove ${city.label}`"
                @click="removeCity(city.id)"
              >
                <X />
              </Button>
            </Badge>

            <Button
              type="button"
              variant="outline"
              class="gap-2 rounded-[4px] border-dashed px-[10px] py-[7px] text-[13px] font-medium text-muted-foreground hover:border-primary/50 hover:text-primary"
              @click="addOpen = !addOpen"
            >
              Add city or time zone
              <Plus class="text-primary" />
            </Button>
          </div>

          <div v-if="addOpen" class="overflow-hidden rounded-[4px] border border-border bg-card">
            <CitySearchForm
              :date="date"
              title="ADD CITY OR TIME ZONE"
              submit-label="Add clock"
              with-person
              with-hours
              @submit="addCity"
            />
          </div>

          <FieldDescription class="font-mono text-[9px] leading-[14px] text-faint">
            A clock is enough to find the overlap. Names are optional — you can add them now or
            let people claim their own inside the room.
          </FieldDescription>
        </Field>

        <OverlapTrack :cities="axisCities" :date="date" :duration="duration" />

        <div class="flex flex-wrap items-center gap-4 pt-2">
          <Button
            type="submit"
            class="h-[50px] gap-[10px] rounded-[4px] px-6 text-[15px] font-semibold"
            :disabled="busy"
          >
            {{ busy ? 'Opening room…' : 'Open room' }}
            <ArrowRight data-icon="inline-end" />
          </Button>
          <Button as-child variant="ghost" class="text-[14px] text-muted-foreground hover:text-foreground">
            <NuxtLink to="/r/sample">or open a sample room</NuxtLink>
          </Button>
        </div>
      </FieldGroup>
    </form>

    <p class="font-mono text-[9px] tracking-[0.8px] text-faint">
      THE LINK IS THE ROOM · IT EXPIRES IN 24 HOURS
    </p>
  </div>
</template>
