import { describe, expect, it } from 'vitest'
import {
  aboutLayout,
  degreeRow,
  hasProfession,
  professionDegrees,
  scopeDocuments,
  scopeSample,
  subjectsTotal,
} from '@/lib/professions'
import { professions } from '@/seed/programs'

// A profession's degrees and its courses' hours (Trello #27).

describe('professions', () => {
  it('lists a profession’s degrees in the order I–IV, whatever the rows’ order', () => {
    expect(professionDegrees([{ degree: 'III' }, { degree: 'I' }])).toEqual(['I', 'III'])
    expect(professionDegrees(null)).toEqual([])
    expect(degreeRow([{ degree: 'II', fullHours: 960 }], 'II')?.fullHours).toBe(960)
    expect(degreeRow([{ degree: 'II' }], 'III')).toBeUndefined()
  })

  it('adds up the subjects only when every one has its hours', () => {
    expect(subjectsTotal([{ hours: 50 }, { hours: 100 }])).toBe(150)
    expect(subjectsTotal([{ hours: 50 }, { hours: null }])).toBeNull()
    expect(subjectsTotal([])).toBeNull()
  })

  it('gives the farmers’ and the ЦПО’s courses a profession, and no other programme', () => {
    expect(hasProfession('vocational')).toBe(true)
    expect(hasProfession('farmers')).toBe(true)
    expect(hasProfession('languages')).toBe(false)
    expect(hasProfession(null)).toBe(false)
  })

  it('pairs each scope with its document and its sample', () => {
    expect(scopeDocuments.whole).toBe('Свидетелство за професионална квалификация')
    expect(scopeDocuments.part).toBe('Удостоверение за професионално обучение')
    expect(scopeSample).toEqual({ whole: 'qualification', part: 'training' })
  })

  it('seeds every profession with its own address and a sticker', () => {
    const slugs = professions.map((profession) => profession.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs).toContain('hotelierstvo-101103')
    expect(slugs).toContain('hotelierstvo-101303')
    expect(slugs).toContain('agroekologia-i-rastitelna-zashtita')
    expect(professions.every((profession) => profession.topic)).toBe(true)
  })
})

// Trello #49: the section's layout comes from what it holds, not from counting its children.
describe('aboutLayout', () => {
  it('names the pair, and either one alone', () => {
    expect(aboutLayout(true, true)).toBe('pair')
    expect(aboutLayout(true, false)).toBe('notebook')
    expect(aboutLayout(false, true)).toBe('brochure')
  })
})
