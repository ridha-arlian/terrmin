import { defineEventHandler, setResponseHeader, setResponseStatus } from 'h3'

export default defineEventHandler((event) => {
  setResponseStatus(event, 426)
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'upgrade', 'websocket')
  return {
    error: {
      code: 'websocket_required',
      message: 'Open this endpoint as a WebSocket connection.',
    },
  }
})
