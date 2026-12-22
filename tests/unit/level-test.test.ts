import { describe, expect, it } from 'vitest'
import {
  checkLevelTestRange,
  isLevelTestUrl,
  levelTestLanguage,
  levelTestOf,
  levelTestTicketOf,
} from '@/lib/level-test'
import { levelTests } from '@/seed/level-tests'

const form = 'https://docs.google.com/forms/d/e/test-form-a/viewform'

describe('isLevelTestUrl', () => {
  it('takes a Google Form and a forms.gle short link', () => {
    expect(isLevelTestUrl(form)).toBe(true)
    expect(isLevelTestUrl('https://forms.gle/abc123')).toBe(true)
    expect(isLevelTestUrl(levelTests.english.formUrl)).toBe(true)
    expect(isLevelTestUrl(levelTests.german.formUrl)).toBe(true)
  })

  it('refuses other schemes', () => {
    expect(isLevelTestUrl('http://docs.google.com/forms/d/e/x/viewform')).toBe(false)
    expect(isLevelTestUrl('javascript:alert(1)')).toBe(false)
    expect(isLevelTestUrl('JavaScript:alert(1)//https://forms.gle/x')).toBe(false)
    expect(isLevelTestUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isLevelTestUrl('//forms.gle/x')).toBe(false)
    expect(isLevelTestUrl('/contact-us')).toBe(false)
  })

  it('refuses other hosts, look-alikes and Google pages that are not forms', () => {
    expect(isLevelTestUrl('https://example.com/forms/x')).toBe(false)
    expect(isLevelTestUrl('https://docs.google.com.example.com/forms/x')).toBe(false)
    expect(isLevelTestUrl('https://evil-forms.gle/x')).toBe(false)
    expect(isLevelTestUrl('https://forms.gle.example.com/x')).toBe(false)
    expect(isLevelTestUrl('https://docs.google.com/document/d/x/edit')).toBe(false)
    expect(isLevelTestUrl('https://sites.google.com/forms/x')).toBe(false)
  })

  it('refuses credentials, ports, spaces and nothing', () => {
    expect(isLevelTestUrl('https://forms.gle@example.com/x')).toBe(false)
    expect(isLevelTestUrl('https://user:pass@forms.gle/x')).toBe(false)
    expect(isLevelTestUrl('https://forms.gle:8443/x')).toBe(false)
    expect(isLevelTestUrl(` ${form}`)).toBe(false)
    expect(isLevelTestUrl('')).toBe(false)
    expect(isLevelTestUrl(null)).toBe(false)
    expect(isLevelTestUrl(undefined)).toBe(false)
  })
})

describe('checkLevelTestRange', () => {
  it('wants «от» before «до», and «до» no lower', () => {
    expect(checkLevelTestRange('A1', 'B2')).toBe(true)
    expect(checkLevelTestRange('B1', 'B1')).toBe(true)
    expect(checkLevelTestRange('A1', null)).toBe(true)
    expect(checkLevelTestRange(null, null)).toBe(true)
    expect(checkLevelTestRange(null, 'B2')).toBeTypeOf('string')
    expect(checkLevelTestRange('B2', 'A1')).toBeTypeOf('string')
  })
})

describe('levelTestOf', () => {
  const adults = { type: 'language', audience: 'adults' }

  it('shows an adults’ language programme’s test', () => {
    expect(
      levelTestOf({
        ...adults,
        levelTest: { formUrl: form, levelFrom: 'A1', levelTo: 'B2', questions: 100 },
      }),
    ).toEqual({ formUrl: form, levelFrom: 'A1', levelTo: 'B2', questions: 100 })
  })

  it('shows nothing without an address, for students or for another programme', () => {
    expect(levelTestOf({ ...adults, levelTest: { formUrl: null, questions: 100 } })).toBeNull()
    expect(levelTestOf({ ...adults, levelTest: null })).toBeNull()
    expect(
      levelTestOf({ type: 'language', audience: 'students', levelTest: { formUrl: form } }),
    ).toBeNull()
    expect(levelTestOf({ type: 'vouchers', levelTest: { formUrl: form } })).toBeNull()
    expect(levelTestOf(null)).toBeNull()
  })

  it('checks a stored address again, and drops values it does not know', () => {
    expect(levelTestOf({ ...adults, levelTest: { formUrl: 'javascript:alert(1)' } })).toBeNull()
    expect(
      levelTestOf({
        ...adults,
        levelTest: { formUrl: form, levelFrom: 'X9', levelTo: 'B1', questions: 0 },
      }),
    ).toEqual({ formUrl: form, levelFrom: null, levelTo: 'B1', questions: null })
  })
})

describe('levelTestLanguage', () => {
  it('is the language of an adults’ language course', () => {
    expect(levelTestLanguage({ audience: 'adults', language: 'english' })).toBe('english')
    expect(levelTestLanguage({ audience: 'adults', language: 'german', cardTag: null })).toBe(
      'german',
    )
  })

  it('is nothing for students, companies, «Валидиране на знания» or a course without a language', () => {
    expect(levelTestLanguage({ audience: 'students', language: 'english' })).toBeNull()
    expect(levelTestLanguage({ audience: 'companies', language: 'english' })).toBeNull()
    expect(
      levelTestLanguage({ audience: 'adults', language: 'english', cardTag: 'validation' }),
    ).toBeNull()
    expect(levelTestLanguage({ audience: 'adults', language: null })).toBeNull()
  })
})

describe('levelTestTicketOf', () => {
  const adults = {
    type: 'language',
    audience: 'adults',
    levelTest: { formUrl: levelTests.english.formUrl },
  }

  it('is the test when the page has systems to put the ticket under', () => {
    expect(
      levelTestTicketOf({ ...adults, sections: [{ blockType: 'textbookSystems' }] })?.formUrl,
    ).toBe(levelTests.english.formUrl)
  })

  it('is nothing without a systems section, or without a test', () => {
    expect(levelTestTicketOf({ ...adults, sections: [{ blockType: 'faq' }] })).toBeNull()
    expect(levelTestTicketOf({ ...adults, sections: null })).toBeNull()
    expect(
      levelTestTicketOf({
        ...adults,
        audience: 'students',
        sections: [{ blockType: 'textbookSystems' }],
      }),
    ).toBeNull()
  })
})
