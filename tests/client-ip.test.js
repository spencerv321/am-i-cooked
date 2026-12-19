import { describe, it, expect, afterEach, vi } from 'vitest'
import { getClientIp } from '../server/clientIp.js'

const VISITOR = '203.0.113.7'
const EDGE = '152.233.0.9'
const req = (headers, ip = EDGE) => ({ headers, ip })

describe('getClientIp', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns the visitor, not the Railway edge', () => {
    vi.stubEnv('RAILWAY_PROJECT_ID', 'x')
    expect(getClientIp(req({ 'x-forwarded-for': `${VISITOR}, ${EDGE}`, 'x-real-ip': VISITOR }))).toBe(VISITOR)
  })

  it('supports IPv6 visitors', () => {
    vi.stubEnv('RAILWAY_PROJECT_ID', 'x')
    expect(getClientIp(req({ 'x-real-ip': '2001:db8::1' }))).toBe('2001:db8::1')
  })

  it('falls back to req.ip when the header is missing or junk', () => {
    vi.stubEnv('RAILWAY_PROJECT_ID', 'x')
    expect(getClientIp(req({}))).toBe(EDGE)
    expect(getClientIp(req({ 'x-real-ip': 'not-an-ip' }))).toBe(EDGE)
  })

  it('ignores the header off Railway, where a client could set it', () => {
    vi.stubEnv('RAILWAY_PROJECT_ID', '')
    vi.stubEnv('RAILWAY_ENVIRONMENT', '')
    vi.stubEnv('RAILWAY_ENVIRONMENT_NAME', '')
    vi.stubEnv('NODE_ENV', 'test')
    expect(getClientIp(req({ 'x-real-ip': VISITOR }, '127.0.0.1'))).toBe('127.0.0.1')
  })
})
