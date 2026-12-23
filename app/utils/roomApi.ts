export class RoomApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter?: number

  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message)
    this.name = 'RoomApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

export async function roomApiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
  }
  catch {
    throw new RoomApiError(0, 'network_error', 'Could not reach the room server.')
  }

  let payload: any = null
  try {
    payload = await response.json()
  }
  catch {
    payload = null
  }

  if (!response.ok) {
    const error = payload?.error
    const retryHeader = Number(response.headers.get('retry-after'))
    const retryAfter = typeof error?.retryAfter === 'number'
      ? error.retryAfter
      : Number.isFinite(retryHeader) && retryHeader > 0
        ? retryHeader
        : undefined

    throw new RoomApiError(
      response.status,
      typeof error?.code === 'string' ? error.code : 'request_failed',
      typeof error?.message === 'string' ? error.message : 'The room request failed.',
      retryAfter,
    )
  }

  return payload as T
}

export function roomErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof RoomApiError) {
    if (error.status === 429 && error.retryAfter) {
      return `Too many requests. Try again in ${error.retryAfter}s.`
    }
    return error.message
  }
  return fallback
}
