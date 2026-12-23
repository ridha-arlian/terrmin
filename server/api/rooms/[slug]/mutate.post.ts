import { defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import {
  isValidRoomSlug,
  isValidSessionId,
  MAX_MUTATE_BODY_BYTES,
} from '../../../../shared/room'
import { ApiError, readJsonPayload, sendJsonError } from '../../../utils/api'
import { getRoomBackend } from '../../../utils/roomBackend'

export default defineEventHandler(async (event) => {
  try {
    const slug = getRouterParam(event, 'slug') ?? ''
    if (!isValidRoomSlug(slug)) {
      throw new ApiError(404, 'room_not_found', 'This room is gone.')
    }

    const payload = await readJsonPayload(event, MAX_MUTATE_BODY_BYTES) as Record<string, unknown>
    if (!payload || typeof payload !== 'object' || !isValidSessionId(payload.sessionId)) {
      throw new ApiError(400, 'invalid_session', 'A valid room session is required.')
    }

    const result = await getRoomBackend(event).mutate(slug, payload.sessionId, payload.action)
    if (!result.ok) {
      throw new ApiError(result.status, result.code, result.message, result.retryAfter)
    }

    setResponseHeader(event, 'cache-control', 'no-store')
    return result.snapshot
  }
  catch (error) {
    return sendJsonError(event, error)
  }
})
