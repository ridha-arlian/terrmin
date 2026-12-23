import type { RateLimitConfig, RateLimitResult } from '../../shared/room'

interface MemoryBucket {
  windowStart: number
  count: number
}

interface RateLimiterGlobals {
  __terrminRateLimits?: Map<string, MemoryBucket>
}

function getMemoryBuckets(): Map<string, MemoryBucket> {
  const scope = globalThis as RateLimiterGlobals
  scope.__terrminRateLimits ??= new Map()
  return scope.__terrminRateLimits
}

export function consumeMemoryBucket(
  key: string,
  config: RateLimitConfig,
  now: number = Date.now(),
): RateLimitResult {
  const buckets = getMemoryBuckets()
  const existing = buckets.get(key)

  if (!existing || now - existing.windowStart >= config.windowMs) {
    buckets.set(key, { windowStart: now, count: 1 })
    return { allowed: true, remaining: Math.max(0, config.limit - 1), retryAfter: 0 }
  }

  if (existing.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((existing.windowStart + config.windowMs - now) / 1000)),
    }
  }

  existing.count += 1
  return {
    allowed: true,
    remaining: Math.max(0, config.limit - existing.count),
    retryAfter: 0,
  }
}

function hashSubject(subject: string): string {
  let hash = 2166136261
  for (let index = 0; index < subject.length; index++) {
    hash ^= subject.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

const RATE_LIMIT_SHARDS = 16

export async function consumeRateLimit(
  env: any,
  scope: string,
  subject: string,
  config: RateLimitConfig,
  now: number = Date.now(),
): Promise<RateLimitResult> {
  const subjectHash = hashSubject(subject)
  const key = `${scope}:${subjectHash}`
  const namespace = env?.RATE_LIMIT

  if (namespace && typeof namespace.idFromName === 'function') {
    try {
      const shard = Number.parseInt(subjectHash.slice(-2), 16) % RATE_LIMIT_SHARDS
      const id = namespace.idFromName(`shard-${shard}`)
      const stub = namespace.get(id)
      const response = await stub.fetch('https://rate-limit.internal/consume', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, limit: config.limit, windowMs: config.windowMs }),
      })
      if (response.ok) {
        const result = await response.json() as RateLimitResult
        if (typeof result?.allowed === 'boolean') return result
      }
    }
    catch {
      // Fall through to the per-isolate limiter so the app still responds.
    }
  }

  return consumeMemoryBucket(key, config, now)
}
