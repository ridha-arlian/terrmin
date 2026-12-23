<script setup lang="ts">
import { Search } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import CityEditCard from '@/components/CityEditCard.vue'
import type { CityInput } from '@/utils/room'
import { searchCities, type CityOption } from '@/utils/cities'
import { dateFromISODate, formatOffset, getOffsetMinutes } from '@/utils/time'

const props = withDefaults(defineProps<{
  date: string
  submitLabel?: string
  busy?: boolean
}>(), {
  submitLabel: 'Add city',
  busy: false,
})

const emit = defineEmits<{
  submit: [value: CityInput[]]
}>()

const COUNTRIES: Record<string, string> = {
  US: 'United States', CA: 'Canada', GB: 'United Kingdom', IE: 'Ireland', DE: 'Germany',
  FR: 'France', NL: 'Netherlands', ES: 'Spain', IT: 'Italy', CH: 'Switzerland', AT: 'Austria',
  PT: 'Portugal', SE: 'Sweden', NO: 'Norway', DK: 'Denmark', FI: 'Finland', PL: 'Poland',
  CZ: 'Czechia', BE: 'Belgium', GR: 'Greece', RO: 'Romania', UA: 'Ukraine', TR: 'Türkiye',
  RU: 'Russia', IL: 'Israel', EG: 'Egypt', NG: 'Nigeria', KE: 'Kenya', ZA: 'South Africa',
  AE: 'United Arab Emirates', SA: 'Saudi Arabia', PK: 'Pakistan', IN: 'India', NP: 'Nepal',
  BD: 'Bangladesh', TH: 'Thailand', ID: 'Indonesia', SG: 'Singapore', MY: 'Malaysia',
  PH: 'Philippines', HK: 'Hong Kong', CN: 'China', TW: 'Taiwan', KR: 'South Korea',
  JP: 'Japan', AU: 'Australia', NZ: 'New Zealand', BR: 'Brazil', AR: 'Argentina', CL: 'Chile',
  PE: 'Peru', CO: 'Colombia', MX: 'Mexico', IS: 'Iceland', EE: 'Estonia', GH: 'Ghana',
}

interface SelectedCity {
  city: CityOption
  person: string
  workStart: number
  workEnd: number
}

const query = ref('')
const selected = ref<SelectedCity[]>([])

const results = computed(() =>
  query.value.trim() ? searchCities(query.value, 4) : [],
)

const submitText = computed(() => {
  if (props.busy) return 'Adding…'
  if (selected.value.length > 1) return `Add ${selected.value.length} cities`
  return props.submitLabel
})

function offsetFor(city: CityOption): string {
  return formatOffset(getOffsetMinutes(city.timezone, dateFromISODate(props.date)))
}

function pick(city: CityOption) {
  const exists = selected.value.some(
    entry => entry.city.name === city.name && entry.city.timezone === city.timezone,
  )
  if (!exists) selected.value.push({ city, person: '', workStart: 9, workEnd: 17 })
  query.value = ''
}

function clampHour(value: unknown): number {
  const hour = Number(value)
  if (!Number.isFinite(hour)) return 0
  return Math.min(23, Math.max(0, Math.trunc(hour)))
}

function remove(index: number) {
  selected.value.splice(index, 1)
}

function submit() {
  if (!selected.value.length || props.busy) return
  emit('submit', selected.value.map(({ city, person, workStart, workEnd }) => ({
    label: city.name,
    timezone: city.timezone,
    person: person.trim(),
    workStart: clampHour(workStart),
    workEnd: clampHour(workEnd),
  })))
  selected.value = []
  query.value = ''
}
</script>

<template>
  <form class="flex w-full flex-col bg-card" @submit.prevent="submit">
    <div class="flex flex-col gap-2.5 p-3.5">
      <InputGroup class="h-10 rounded-[4px] border-[1.5px] border-primary">
        <InputGroupAddon class="text-faint">
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          v-model="query"
          type="text"
          placeholder="Search a city or time zone"
          autocomplete="off"
          autofocus
          class="text-[14px]"
        />
      </InputGroup>

      <div v-if="query.trim()" class="flex flex-col">
        <button
          v-for="city in results"
          :key="`${city.name}-${city.timezone}`"
          type="button"
          class="flex w-full items-baseline justify-between gap-2 rounded-[3px] px-2 py-[7px] text-left transition-colors hover:bg-paper"
          @click="pick(city)"
        >
          <span class="truncate text-[13px] font-medium text-foreground">{{ city.name }}</span>
          <span class="shrink-0 truncate font-mono text-[9px] text-faint">
            {{ COUNTRIES[city.country] || city.country }} · {{ offsetFor(city) }}
          </span>
        </button>

        <p v-if="results.length === 0" class="px-2 py-1 text-[12px] text-faint">
          No match. Try a time zone such as “Asia/Tokyo”.
        </p>
      </div>

      <div v-if="selected.length" class="flex flex-col gap-2">
        <CityEditCard
          v-for="(entry, index) in selected"
          :key="`${entry.city.name}-${entry.city.timezone}`"
          :label="entry.city.name"
          :offset="offsetFor(entry.city)"
          :person="entry.person"
          :work-start="entry.workStart"
          :work-end="entry.workEnd"
          @update:person="entry.person = $event"
          @update:hours="[entry.workStart, entry.workEnd] = $event"
          @remove="remove(index)"
        />
      </div>

      <Button
        type="submit"
        class="h-auto w-full rounded-[4px] py-2.5 text-[13px] font-semibold"
        :disabled="selected.length === 0 || busy"
      >
        {{ submitText }}
      </Button>
    </div>
  </form>
</template>
