import { describe, expect, it } from 'vitest'
import { availabilityOf, isAvailability, isListed, switchOffOptions } from '@/lib/availability'
import { searchRecord } from '@/lib/search-records'

// «Провежда се» (Trello #28): a record from before the switch is running; only a running course
// is listed or searched.

describe('availability', () => {
  it('reads a missing or unknown value as running', () => {
    expect(availabilityOf({})).toBe('running')
    expect(availabilityOf({ availability: null })).toBe('running')
    expect(availabilityOf({ availability: 'other' })).toBe('running')
    expect(availabilityOf({ availability: 'paused' })).toBe('paused')
    expect(isAvailability('hidden')).toBe(true)
    expect(isAvailability('off')).toBe(false)
  })

  it('lists a running course only', () => {
    expect(isListed({ availability: 'running' })).toBe(true)
    expect(isListed({})).toBe(true)
    expect(isListed({ availability: 'paused' })).toBe(false)
    expect(isListed({ availability: 'hidden' })).toBe(false)
  })

  it('offers both ways of switching off, the page with its notice first', () => {
    expect(switchOffOptions.map((option) => option.value)).toEqual(['paused', 'hidden'])
  })

  it('leaves a course that isn’t running out of the search', () => {
    const course = { id: 1, title: 'Test course A', slug: 'test-course-a' }
    expect(searchRecord('courses', course)?.url).toBe('/kursove/test-course-a')
    expect(searchRecord('courses', { ...course, availability: 'paused' })).toBeNull()
  })
})
