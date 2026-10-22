import { describe, expect, it } from 'vitest'
import { ApiError, toApiError, UNREACHABLE_MESSAGE } from './api-error'
import { errorMessage } from './error-message'

function req(method: string) {
  return new Request('https://example.com/api/thing', { method })
}

function res(status: number) {
  return new Response(null, { status })
}

describe('errorMessage (RFC 0072 §5.1)', () => {
  it('extracts message from a JSON error body shape', () => {
    expect(errorMessage({ message: 'bad request' }, 'fallback')).toBe('bad request')
    expect(errorMessage({ error: 'nope' }, 'fallback')).toBe('nope')
    expect(errorMessage({ detail: 'detail text' }, 'fallback')).toBe('detail text')
  })

  it('extracts message from a plain string', () => {
    expect(errorMessage('boom', 'fallback')).toBe('boom')
  })

  it('extracts message from a thrown Error / TypeError', () => {
    expect(errorMessage(new TypeError('Failed to fetch'), 'fallback')).toBe('Failed to fetch')
  })

  it('falls back for null, empty, or shapeless values — never [object Object]', () => {
    expect(errorMessage(null, 'fallback')).toBe('fallback')
    expect(errorMessage({}, 'fallback')).toBe('fallback')
    expect(errorMessage(undefined, 'fallback')).toBe('fallback')
  })
})

describe('toApiError classification (RFC 0072 §4)', () => {
  it('classifies a thrown network error (no response) as environmental', () => {
    const err = toApiError(new TypeError('Failed to fetch'), undefined, req('GET'))
    expect(err.kind).toBe('environmental')
    expect(err.code).toBe('NETWORK_ERROR')
    expect(err.message).toBe(UNREACHABLE_MESSAGE)
  })

  it("replaces a gateway's own page or an empty body with the unreachable message", () => {
    expect(toApiError('<html>502 Bad Gateway</html>', res(502), req('POST')).message).toBe(UNREACHABLE_MESSAGE)
    expect(toApiError(null, res(503), req('GET')).message).toBe(UNREACHABLE_MESSAGE)
  })

  it('keeps the message of a 503 the api sent itself', () => {
    expect(toApiError({ message: 'Secrets are unavailable' }, res(503), req('GET')).message).toBe(
      'Secrets are unavailable'
    )
  })

  it('classifies a gateway 5xx (502/503/504) as environmental regardless of method', () => {
    expect(toApiError({ message: 'oops' }, res(502), req('GET')).kind).toBe('environmental')
    expect(toApiError({ message: 'oops' }, res(503), req('POST')).kind).toBe('environmental')
    expect(toApiError({ message: 'oops' }, res(504), req('GET')).kind).toBe('environmental')
  })

  it("classifies a 503 carrying the api's own code as the call failing, not the api being down", () => {
    const answered = { code: 'aws_unavailable', message: "We couldn't check this address just now." }
    expect(toApiError(answered, res(503), req('POST')).kind).toBe('call')
    expect(toApiError(answered, res(503), req('GET')).kind).toBe('page')
    expect(toApiError(answered, res(503), req('POST')).message).toBe(answered.message)
    // A 502/504 is always the gateway's, whatever it carries.
    expect(toApiError(answered, res(502), req('POST')).kind).toBe('environmental')
  })

  it('classifies a 500 as page/call — the api answered, so it is not a connectivity failure', () => {
    expect(toApiError({ message: 'oops' }, res(500), req('GET')).kind).toBe('page')
    expect(toApiError({ message: 'oops' }, res(500), req('POST')).kind).toBe('call')
    expect(toApiError({ message: 'oops' }, res(500), req('GET')).code).toBe('API_ERROR')
  })

  it('classifies a 401 as call (existing login-redirect path stays separate)', () => {
    const err = toApiError({ message: 'unauthorized' }, res(401), req('GET'))
    expect(err.kind).toBe('call')
    expect(err.code).toBe('UNAUTHORIZED')
  })

  it('classifies a non-401 4xx on a GET as page', () => {
    const err = toApiError({ message: 'not found' }, res(404), req('GET'))
    expect(err.kind).toBe('page')
    expect(err.code).toBe('API_ERROR')
  })

  it('classifies a non-401 4xx on a mutation as call', () => {
    const err = toApiError({ message: 'conflict' }, res(409), req('POST'))
    expect(err.kind).toBe('call')
  })

  it('passes an existing ApiError through unchanged', () => {
    const original = new ApiError('API_ERROR', 'already normalized', 'page', undefined, 404)
    expect(toApiError(original, res(404), req('GET'))).toBe(original)
  })

  it('toString() is always readable — never [object Object]', () => {
    const err = toApiError({ some: 'shapeless body' }, res(500), req('GET'))
    expect(String(err)).not.toContain('[object Object]')
    expect(String(err)).toContain(err.message)
  })
})
