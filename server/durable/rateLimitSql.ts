import type { RateLimitConfig, RateLimitResult } from '../../shared/room'

export const RATE_LIMIT_SCHEMA = `
  CREATE TABLE IF NOT EXISTS rate_buckets (
    key TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    count INTEGER NOT NULL
  );
`

interface BucketRow {
  window_start: number
  count: number
}

export function consumeSqlBucket(
  sql: any,
  key: string,
  config: RateLimitConfig,
  now: number = Date.now(),
): RateLimitResult {
  const rows = sql.exec(
    'SELECT window_start, count FROM rate_buckets WHERE key = ?',
    key,
  ).toArray() as BucketRow[]
  const existing = rows[0]

  if (!existing || now - existing.window_start >= config.windowMs) {
    sql.exec(
      `INSERT INTO rate_buckets (key, window_start, count)
       VALUES (?, ?, 1)
       ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1`,
      key,
      now,
    )
    return { allowed: true, remaining: Math.max(0, config.limit - 1), retryAfter: 0 }
  }

  if (existing.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((existing.window_start + config.windowMs - now) / 1000)),
    }
  }

  const count = existing.count + 1
  sql.exec('UPDATE rate_buckets SET count = ? WHERE key = ?', count, key)
  return {
    allowed: true,
    remaining: Math.max(0, config.limit - count),
    retryAfter: 0,
  }
}
