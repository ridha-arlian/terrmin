import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

const isWorkersBuild = Boolean(process.env.WORKERS_CI || process.env.CF_PAGES)
  || process.env.NITRO_PRESET === 'cloudflare_module'
  || process.env.NITRO_PRESET === 'cloudflare'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-23',
  devtools: { enabled: true },
  css: ['~/assets/css/tailwind.css'],
  app: {
    head: {
      title: 'Terrmin — find the hour that works',
      meta: [
        {
          name: 'description',
          content: 'Shared rooms that find the meeting hour across time zones. No account, no calendar. Every room expires in 24 hours.',
        },
        { name: 'theme-color', content: '#F0F2F1' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon-kotak-biru-petak.svg' },
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  nitro: {
    preset: isWorkersBuild ? 'cloudflare_module' : undefined,
    ...(isWorkersBuild
      ? { entry: fileURLToPath(new URL('./server/cloudflare-entry.ts', import.meta.url)) }
      : {}),
  },
  modules: ['shadcn-nuxt', '@vueuse/nuxt', '@nuxt/fonts'],
  shadcn: {
    prefix: '',
    componentDir: '@/components/ui',
  },
  fonts: {
    families: [
      { name: 'Schibsted Grotesk', provider: 'google', weights: [400, 500, 700, 900] },
      { name: 'Public Sans', provider: 'google', weights: [400, 500, 600, 700] },
      { name: 'IBM Plex Mono', provider: 'google', weights: [400, 500] },
    ],
  },
})
