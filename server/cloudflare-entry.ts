import baseHandler from 'nitropack/presets/cloudflare/runtime/cloudflare-module'
import { RoomDurableObject } from './durable/RoomDurableObject'
import { RateLimitDurableObject } from './durable/RateLimitDurableObject'
import { handleRoomUpgrade } from './utils/cloudflareUpgrade'

export { RoomDurableObject, RateLimitDurableObject }

const handler = baseHandler as any

export default {
  ...handler,
  async fetch(request: Request, env: any, ctx: any) {
    const upgrade = await handleRoomUpgrade(request, env)
    if (upgrade) return upgrade
    return handler.fetch(request, env, ctx)
  },
}
