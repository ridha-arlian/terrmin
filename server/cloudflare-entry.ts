import baseHandler from 'nitropack/presets/cloudflare/runtime/cloudflare-module'
import { RoomDurableObject } from './durable/RoomDurableObject'
import { RateLimitDurableObject } from './durable/RateLimitDurableObject'
import { handleRoomUpgrade } from './utils/cloudflareUpgrade'

export { RoomDurableObject, RateLimitDurableObject }

const handler = baseHandler as any

async function handleNuxtAssetRequest(request: Request, env: any): Promise<Response | null> {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== 'function') return null

  const url = new URL(request.url)
  if (!url.pathname.startsWith('/_nuxt/')) return null

  const response = await env.ASSETS.fetch(request)
  if (response.status !== 404) return response

  const headers = new Headers(response.headers)
  headers.set('cache-control', 'no-store')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default {
  ...handler,
  async fetch(request: Request, env: any, ctx: any) {
    const asset = await handleNuxtAssetRequest(request, env)
    if (asset) return asset
    const upgrade = await handleRoomUpgrade(request, env)
    if (upgrade) return upgrade
    return handler.fetch(request, env, ctx)
  },
}
