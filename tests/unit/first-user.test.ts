import { describe, expect, it } from 'vitest'
import { firstUserAllowed, makesFirstUser } from '@/lib/first-user'

// Security audit M8 (17.12.2026).
describe('the first account', () => {
  it('is made by its page and its API route', () => {
    expect(makesFirstUser('/admin/create-first-user')).toBe(true)
    expect(makesFirstUser('/admin/create-first-user/')).toBe(true)
    expect(makesFirstUser('/api/users/first-register')).toBe(true)
    expect(makesFirstUser('/api/users/login')).toBe(false)
    expect(makesFirstUser('/admin')).toBe(false)
  })

  it('can be made only where the server says so', () => {
    expect(firstUserAllowed({ ALLOW_FIRST_USER: 'true' })).toBe(true)
    expect(firstUserAllowed({ ALLOW_FIRST_USER: '1' })).toBe(false)
    expect(firstUserAllowed({})).toBe(false)
  })
})
