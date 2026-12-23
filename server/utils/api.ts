import { getHeader, readRawBody, setResponseHeader, setResponseStatus } from 'h3'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter?: number

  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

export function getClientIp(event: any): string {
  const cfIp = getHeader(event, 'cf-connecting-ip')?.trim()
  if (cfIp) return cfIp.slice(0, 64)

  const forwarded = getHeader(event, 'x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first.slice(0, 64)
  }

  const remote = event?.node?.req?.socket?.remoteAddress
  return typeof remote === 'string' && remote ? remote.slice(0, 64) : 'unknown'
}

export async function readJsonPayload(event: any, maxBytes: number): Promise<unknown> {
  const lengthHeader = getHeader(event, 'content-length')
  if (lengthHeader) {
    const declared = Number(lengthHeader)
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new ApiError(413, 'payload_too_large', 'Request body is too large.')
    }
  }

  const raw = await readRawBody(event, 'utf8')
  if (raw === undefined || raw === '') return {}

  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new ApiError(413, 'payload_too_large', 'Request body is too large.')
  }

  try {
    return JSON.parse(raw)
  }
  catch {
    throw new ApiError(400, 'invalid_json', 'Request body must be JSON.')
  }
}

export function sendJsonError(event: any, error: unknown): { error: { code: string, message: string, retryAfter?: number } } {
  if (error instanceof ApiError) {
    setResponseStatus(event, error.status)
    setResponseHeader(event, 'cache-control', 'no-store')
    if (error.retryAfter !== undefined) {
      setResponseHeader(event, 'retry-after', String(error.retryAfter))
    }
    return {
      error: {
        code: error.code,
        message: error.message,
        ...(error.retryAfter !== undefined ? { retryAfter: error.retryAfter } : {}),
      },
    }
  }

  console.error('[rooms] unexpected error', error)
  setResponseStatus(event, 500)
  setResponseHeader(event, 'cache-control', 'no-store')
  return {
    error: {
      code: 'internal_error',
      message: 'Something went wrong.',
    },
  }
}
