import { describe, expect, it } from 'vitest'
import { signInGuard, signInLimit } from '@/lib/sign-in-guard'

// Security audit M7 (17.12.2026): sign-in attempts per address.
describe('sign-in attempts', () => {
  it('count per address, on every route that takes a password or sends a link', () => {
    const allow = signInGuard(2, 60_000)
    expect(allow('POST', '/api/users/login', 'a', 0)).toBe(true)
    expect(allow('POST', '/api/users/forgot-password', 'a', 1)).toBe(true)
    expect(allow('POST', '/api/users/reset-password', 'a', 2)).toBe(false)
    expect(allow('POST', '/api/users/login', 'b', 3)).toBe(true)
    expect(allow('POST', '/api/users/login', 'a', 60_010)).toBe(true)
  })

  it('leave every other request alone', () => {
    const allow = signInGuard(1, 60_000)
    expect(allow('POST', '/api/users/login', 'a', 0)).toBe(true)
    expect(allow('GET', '/api/users/me', 'a', 1)).toBe(true)
    expect(allow('POST', '/api/users/logout', 'a', 2)).toBe(true)
    expect(allow('POST', '/api/courses', 'a', 3)).toBe(true)
    expect(allow('POST', '/api/users/login-x', 'a', 4)).toBe(true)
  })

  it('are ten unless set', () => {
    expect(signInLimit(undefined)).toBe(10)
    expect(signInLimit('25')).toBe(25)
    expect(signInLimit('none')).toBe(10)
  })
})
