export interface CityOption {
  name: string
  country: string
  timezone: string
}

export const CITY_CATALOG: CityOption[] = [
  { name: 'San Francisco', country: 'US', timezone: 'America/Los_Angeles' },
  { name: 'Los Angeles', country: 'US', timezone: 'America/Los_Angeles' },
  { name: 'Seattle', country: 'US', timezone: 'America/Los_Angeles' },
  { name: 'Vancouver', country: 'CA', timezone: 'America/Vancouver' },
  { name: 'Denver', country: 'US', timezone: 'America/Denver' },
  { name: 'Chicago', country: 'US', timezone: 'America/Chicago' },
  { name: 'Austin', country: 'US', timezone: 'America/Chicago' },
  { name: 'Mexico City', country: 'MX', timezone: 'America/Mexico_City' },
  { name: 'Toronto', country: 'CA', timezone: 'America/Toronto' },
  { name: 'New York', country: 'US', timezone: 'America/New_York' },
  { name: 'Miami', country: 'US', timezone: 'America/New_York' },
  { name: 'Bogotá', country: 'CO', timezone: 'America/Bogota' },
  { name: 'Lima', country: 'PE', timezone: 'America/Lima' },
  { name: 'Santiago', country: 'CL', timezone: 'America/Santiago' },
  { name: 'Buenos Aires', country: 'AR', timezone: 'America/Argentina/Buenos_Aires' },
  { name: 'São Paulo', country: 'BR', timezone: 'America/Sao_Paulo' },
  { name: 'Reykjavík', country: 'IS', timezone: 'Atlantic/Reykjavik' },
  { name: 'Lisbon', country: 'PT', timezone: 'Europe/Lisbon' },
  { name: 'London', country: 'GB', timezone: 'Europe/London' },
  { name: 'Dublin', country: 'IE', timezone: 'Europe/Dublin' },
  { name: 'Madrid', country: 'ES', timezone: 'Europe/Madrid' },
  { name: 'Barcelona', country: 'ES', timezone: 'Europe/Madrid' },
  { name: 'Paris', country: 'FR', timezone: 'Europe/Paris' },
  { name: 'Amsterdam', country: 'NL', timezone: 'Europe/Amsterdam' },
  { name: 'Brussels', country: 'BE', timezone: 'Europe/Brussels' },
  { name: 'Berlin', country: 'DE', timezone: 'Europe/Berlin' },
  { name: 'Munich', country: 'DE', timezone: 'Europe/Berlin' },
  { name: 'Zurich', country: 'CH', timezone: 'Europe/Zurich' },
  { name: 'Milan', country: 'IT', timezone: 'Europe/Rome' },
  { name: 'Rome', country: 'IT', timezone: 'Europe/Rome' },
  { name: 'Vienna', country: 'AT', timezone: 'Europe/Vienna' },
  { name: 'Prague', country: 'CZ', timezone: 'Europe/Prague' },
  { name: 'Warsaw', country: 'PL', timezone: 'Europe/Warsaw' },
  { name: 'Stockholm', country: 'SE', timezone: 'Europe/Stockholm' },
  { name: 'Oslo', country: 'NO', timezone: 'Europe/Oslo' },
  { name: 'Copenhagen', country: 'DK', timezone: 'Europe/Copenhagen' },
  { name: 'Helsinki', country: 'FI', timezone: 'Europe/Helsinki' },
  { name: 'Tallinn', country: 'EE', timezone: 'Europe/Tallinn' },
  { name: 'Athens', country: 'GR', timezone: 'Europe/Athens' },
  { name: 'Bucharest', country: 'RO', timezone: 'Europe/Bucharest' },
  { name: 'Kyiv', country: 'UA', timezone: 'Europe/Kyiv' },
  { name: 'Istanbul', country: 'TR', timezone: 'Europe/Istanbul' },
  { name: 'Moscow', country: 'RU', timezone: 'Europe/Moscow' },
  { name: 'Tel Aviv', country: 'IL', timezone: 'Asia/Jerusalem' },
  { name: 'Cairo', country: 'EG', timezone: 'Africa/Cairo' },
  { name: 'Lagos', country: 'NG', timezone: 'Africa/Lagos' },
  { name: 'Accra', country: 'GH', timezone: 'Africa/Accra' },
  { name: 'Nairobi', country: 'KE', timezone: 'Africa/Nairobi' },
  { name: 'Johannesburg', country: 'ZA', timezone: 'Africa/Johannesburg' },
  { name: 'Cape Town', country: 'ZA', timezone: 'Africa/Johannesburg' },
  { name: 'Dubai', country: 'AE', timezone: 'Asia/Dubai' },
  { name: 'Riyadh', country: 'SA', timezone: 'Asia/Riyadh' },
  { name: 'Karachi', country: 'PK', timezone: 'Asia/Karachi' },
  { name: 'Mumbai', country: 'IN', timezone: 'Asia/Kolkata' },
  { name: 'Bengaluru', country: 'IN', timezone: 'Asia/Kolkata' },
  { name: 'New Delhi', country: 'IN', timezone: 'Asia/Kolkata' },
  { name: 'Kathmandu', country: 'NP', timezone: 'Asia/Kathmandu' },
  { name: 'Dhaka', country: 'BD', timezone: 'Asia/Dhaka' },
  { name: 'Bangkok', country: 'TH', timezone: 'Asia/Bangkok' },
  { name: 'Jakarta', country: 'ID', timezone: 'Asia/Jakarta' },
  { name: 'Singapore', country: 'SG', timezone: 'Asia/Singapore' },
  { name: 'Kuala Lumpur', country: 'MY', timezone: 'Asia/Kuala_Lumpur' },
  { name: 'Manila', country: 'PH', timezone: 'Asia/Manila' },
  { name: 'Hong Kong', country: 'HK', timezone: 'Asia/Hong_Kong' },
  { name: 'Shanghai', country: 'CN', timezone: 'Asia/Shanghai' },
  { name: 'Beijing', country: 'CN', timezone: 'Asia/Shanghai' },
  { name: 'Taipei', country: 'TW', timezone: 'Asia/Taipei' },
  { name: 'Seoul', country: 'KR', timezone: 'Asia/Seoul' },
  { name: 'Tokyo', country: 'JP', timezone: 'Asia/Tokyo' },
  { name: 'Osaka', country: 'JP', timezone: 'Asia/Tokyo' },
  { name: 'Sydney', country: 'AU', timezone: 'Australia/Sydney' },
  { name: 'Melbourne', country: 'AU', timezone: 'Australia/Melbourne' },
  { name: 'Brisbane', country: 'AU', timezone: 'Australia/Brisbane' },
  { name: 'Perth', country: 'AU', timezone: 'Australia/Perth' },
  { name: 'Auckland', country: 'NZ', timezone: 'Pacific/Auckland' },
  { name: 'Honolulu', country: 'US', timezone: 'Pacific/Honolulu' },
]

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function searchCities(query: string, limit = 6): CityOption[] {
  const term = normalize(query)
  const pool = CITY_CATALOG

  if (!term) return pool.slice(0, limit)

  const scored = pool
    .map((city) => {
      const name = normalize(city.name)
      const zone = normalize(city.timezone)
      const country = normalize(city.country)

      let score = -1
      if (name.startsWith(term)) score = 0
      else if (name.includes(term)) score = 1
      else if (zone.includes(term)) score = 2
      else if (country === term) score = 3
      return { city, score }
    })
    .filter(entry => entry.score >= 0)
    .sort((a, b) => a.score - b.score || a.city.name.localeCompare(b.city.name))
    .slice(0, limit)

  return scored.map(entry => entry.city)
}

export function cityForTimezone(timezone: string): CityOption {
  const exact = CITY_CATALOG.find(city => city.timezone === timezone)
  if (exact) return exact

  const fallback = timezone.split('/').pop()?.replace(/_/g, ' ') ?? 'Local'
  return { name: fallback, country: '', timezone }
}
