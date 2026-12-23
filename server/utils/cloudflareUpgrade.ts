import {
  isValidRoomSlug,
  isValidSessionId,
  RATE_LIMITS,
} from '../../shared/room'
import { consumeRateLimit } from './rateLimitCore'

const WS_PATH_RE = /^\/api\/rooms\/([^/]+)\/ws$/

function json(data: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  })
}

function jsonRateLimited(retryAfter: number, message: string): Response {
  return json(
    {
      error: {
        code: 'rate_limited',
        message,
        retryAfter,
      },
    },
    429,
    { 'retry-after': String(retryAfter) },
  )
}

function clientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp.slice(0, 64)
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded.slice(0, 64)
  return 'unknown'
}

export async function handleRoomUpgrade(request: Request, env: any): Promise<Response | null> {
  if (request.method !== 'GET') return null
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return null

  const url = new URL(request.url)
  const match = WS_PATH_RE.exec(url.pathname)
  if (!match) return null

  const limit = await consumeRateLimit(
    env,
    'ws_upgrade',
    clientIp(request),
    RATE_LIMITS.wsUpgrade,
    Date.now(),
  )
  if (!limit.allowed) {
    return jsonRateLimited(
      limit.retryAfter,
      `Too many attempts. Try again in ${limit.retryAfter}s.`,
    )
  }

  let slug = match[1] ?? ''
  try {
    slug = decodeURIComponent(slug)
  }
  catch {
    return json({ error: { code: 'room_not_found', message: 'This room is gone.' } }, 404)
  }

  if (!isValidRoomSlug(slug)) {
    return json({ error: { code: 'room_not_found', message: 'This room is gone.' } }, 404)
  }

  const session = url.searchParams.get('session') ?? ''
  if (!isValidSessionId(session)) {
    return json(
      { error: { code: 'invalid_session', message: 'A valid room session is required.' } },
      400,
    )
  }

  if (!env?.ROOM || typeof env.ROOM.idFromName !== 'function') {
    return json(
      { error: { code: 'room_backend_unavailable', message: 'Rooms are unavailable.' } },
      503,
    )
  }

  const id = env.ROOM.idFromName(slug)
  const stub = env.ROOM.get(id)
  return stub.fetch(request)
}
