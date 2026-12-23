import { defineEventHandler, getQuery, getRouterParam, setResponseHeader } from 'h3'
import {
  isValidRoomSlug,
  isValidSessionId,
  RATE_LIMITS,
} from '../../../../shared/room'
import { ApiError, sendJsonError } from '../../../utils/api'
import { enforceRateLimit } from '../../../utils/rateLimitHttp'
import { getRoomBackend } from '../../../utils/roomBackend'

export default defineEventHandler(async (event) => {
  try {
    await enforceRateLimit(event, 'get', RATE_LIMITS.get)

    const slug = getRouterParam(event, 'slug') ?? ''
    if (!isValidRoomSlug(slug)) {
      throw new ApiError(404, 'room_not_found', 'This room is gone.')
    }

    const query = getQuery(event)
    const session = typeof query.session === 'string' && isValidSessionId(query.session)
      ? query.session
      : undefined

    const result = await getRoomBackend(event).get(slug, session)
    if (result.status === 'gone') {
      throw new ApiError(404, 'room_not_found', 'This room is gone.')
    }
    if (result.status === 'expired') {
      throw new ApiError(410, 'room_expired', 'This room expired.')
    }

    setResponseHeader(event, 'cache-control', 'no-store')
    return result.snapshot
  }
  catch (error) {
    return sendJsonError(event, error)
  }
})
