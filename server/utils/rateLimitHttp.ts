import type { RateLimitConfig } from '../../shared/room'
import { ApiError, getClientIp } from './api'
import { consumeRateLimit } from './rateLimitCore'
import { getRuntimeEnv } from './runtime'

export async function enforceRateLimit(
  event: any,
  scope: string,
  config: RateLimitConfig,
): Promise<void> {
  const result = await consumeRateLimit(
    getRuntimeEnv(event),
    scope,
    getClientIp(event),
    config,
    Date.now(),
  )

  if (!result.allowed) {
    throw new ApiError(
      429,
      'rate_limited',
      `Too many requests. Try again in ${result.retryAfter}s.`,
      result.retryAfter,
    )
  }
}
