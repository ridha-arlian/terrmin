import { DurableObject } from 'cloudflare:workers'
import { consumeSqlBucket, RATE_LIMIT_SCHEMA } from './rateLimitSql'

export class RateLimitDurableObject extends DurableObject {
  private readonly sql: any

  constructor(ctx: any, env: any) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(RATE_LIMIT_SCHEMA)
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (request.method !== 'POST' || url.pathname !== '/consume') {
      return Response.json({ error: 'not_found' }, { status: 404 })
    }

    let payload: { key?: unknown, limit?: unknown, windowMs?: unknown }
    try {
      payload = await request.json() as typeof payload
    }
    catch {
      return Response.json({ error: 'invalid_json' }, { status: 400 })
    }

    if (
      typeof payload.key !== 'string'
      || payload.key.length < 1
      || payload.key.length > 200
      || typeof payload.limit !== 'number'
      || !Number.isInteger(payload.limit)
      || payload.limit < 1
      || payload.limit > 10_000
      || typeof payload.windowMs !== 'number'
      || !Number.isInteger(payload.windowMs)
      || payload.windowMs < 1000
      || payload.windowMs > 60 * 60_000
    ) {
      return Response.json({ error: 'invalid_request' }, { status: 400 })
    }

    const result = consumeSqlBucket(
      this.sql,
      payload.key,
      { limit: payload.limit, windowMs: payload.windowMs },
      Date.now(),
    )
    return Response.json(result)
  }
}
