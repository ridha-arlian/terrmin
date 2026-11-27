<script setup lang="ts">
import { Search, X } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { searchCities, type CityOption } from '@/utils/cities'
import {
  dateFromISODate,
  formatClock,
  formatOffset,
  getOffsetMinutes,
  mod,
  nowUtcMinutes,
} from '@/utils/time'

const props = withDefaults(defineProps<{
  date: string
  title?: string
  submitLabel?: string
  busy?: boolean
  showClose?: boolean
  withPerson?: boolean
  withHours?: boolean
  hideHeader?: boolean
}>(), {
  title: 'ADD A CITY CLOCK',
  submitLabel: 'Add clock',
  busy: false,
  showClose: false,
  withPerson: true,
  withHours: false,
  hideHeader: false,
})

const emit = defineEmits<{
  submit: [value: { label: string, timezone: string, person: string, workStart: number, workEnd: number }]
  close: []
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

const query = ref('')
const picked = ref<CityOption | null>(null)
const person = ref('')

const results = computed(() => searchCities(query.value, 4))

function offsetFor(city: CityOption): string {
  return formatOffset(getOffsetMinutes(city.timezone, dateFromISODate(props.date)))
}

function localNow(city: CityOption): string {
  return formatClock(mod(nowUtcMinutes() + getOffsetMinutes(city.timezone, dateFromISODate(props.date)), 1440))
}

function pick(city: CityOption) {
  picked.value = city
  query.value = ''
}

function submit() {
  if (!picked.value || props.busy) return
  emit('submit', {
    label: picked.value.name,
    timezone: picked.value.timezone,
    person: person.value.trim(),
    workStart: 9,
    workEnd: 17,
  })
  picked.value = null
  person.value = ''
  query.value = ''
}
</script>

<template>
  <form class="flex w-full flex-col bg-card" @submit.prevent="submit">
    <div v-if="!hideHeader" class="flex h-9 shrink-0 items-center justify-between border-b border-hair px-3.5">
      <span class="font-mono text-[10px] tracking-[1px] text-faint">{{ title }}</span>
      <Button
        v-if="showClose"
        type="button"
        variant="ghost"
        size="icon-xs"
        class="text-faint hover:text-foreground"
        aria-label="Close"
        @click="emit('close')"
      >
        <X />
      </Button>
      <span v-else class="font-mono text-[10px] text-faint">{{ results.length }} results</span>
    </div>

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

      <template v-if="!picked">
        <span class="font-mono text-[9px] tracking-[1px] text-faint">SUGGESTIONS</span>

        <Command class="bg-transparent">
          <CommandList class="max-h-none overflow-visible">
            <CommandGroup class="p-0">
              <CommandItem
                v-for="(city, index) in results"
                :key="`${city.name}-${city.timezone}`"
                :value="`${city.name} ${city.country} ${city.timezone}`"
                class="w-full gap-2 rounded-[3px] px-2 py-[7px] text-left"
                :class="index === 0 ? 'bg-paper' : ''"
                @select="pick(city)"
              >
                <span class="flex min-w-0 flex-1 items-baseline gap-2">
                  <span class="text-[13px] font-medium text-foreground">{{ city.name }}</span>
                  <span class="truncate font-mono text-[9px] text-faint">
                    {{ COUNTRIES[city.country] || city.country }} · {{ offsetFor(city) }}
                  </span>
                </span>
                <span class="shrink-0 font-mono text-[11px]" :class="index === 0 ? 'text-foreground' : 'text-faint'">
                  {{ localNow(city) }}
                </span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>

        <Empty v-if="results.length === 0" class="items-start border-0 p-0 text-left">
          <EmptyHeader class="items-start text-left">
            <EmptyTitle class="text-[12px] font-medium">No match.</EmptyTitle>
            <EmptyDescription class="text-[10px]">
              Try a time zone such as “Asia/Tokyo”.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </template>

      <template v-else>
        <div class="flex items-center justify-between gap-2 rounded-[4px] bg-paper px-2.5 py-2">
          <span class="flex min-w-0 items-baseline gap-2">
            <span class="text-[13px] font-semibold text-foreground">{{ picked.name }}</span>
            <Badge variant="secondary" class="rounded-[3px] px-1.5 py-px font-mono text-[9px] font-normal">
              {{ offsetFor(picked) }}
            </Badge>
          </span>
          <span class="flex shrink-0 items-center gap-2">
            <span class="font-mono text-[11px] text-foreground">{{ localNow(picked) }}</span>
            <Button
              type="button"
              variant="link"
              size="xs"
              class="h-auto p-0 font-mono text-[9px]"
              @click="picked = null"
            >
              change
            </Button>
          </span>
        </div>

        <Field class="gap-2">
          <FieldLabel for="city-person" class="font-mono text-[9px] tracking-[1px] text-faint">
            WHO'S THIS FOR? (OPTIONAL)
          </FieldLabel>
          <Input
            id="city-person"
            v-model="person"
            type="text"
            maxlength="48"
            placeholder="name or @handle"
            class="h-[38px] rounded-[4px] px-2.5 text-[13px]"
          />
        </Field>

        <FieldDescription class="font-mono text-[9px] leading-[14px] text-muted-foreground">
          Leave it empty and the row stays an anonymous clock — it still counts toward the
          overlap.
        </FieldDescription>
      </template>
    </div>

    <div class="flex h-[49.5px] shrink-0 items-center justify-between border-t border-hair px-3.5">
      <span class="font-mono text-[9px] text-faint">↵ add · esc close</span>
      <Button
        type="submit"
        size="sm"
        class="h-auto rounded-[3px] px-3.5 py-2 text-[12px] font-semibold"
        :disabled="!picked || busy"
      >
        {{ busy ? 'Adding…' : submitLabel }}
      </Button>
    </div>
  </form>
</template>
