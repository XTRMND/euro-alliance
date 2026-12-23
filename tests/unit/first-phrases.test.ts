import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { firstPhrases } from '@/migrations/20261222_153717_first_phrases'
import { englishPrograms } from '@/seed/programs'
import type { LanguagePageFixture } from '../../scripts/seed/fixtures'

// «Първи думи» (v0.100.0): Figma's three English phrases in each language. The staging seed's
// fixtures and the migration write the same words, and the Bulgarian beside them is the English
// pages'.
const pages = JSON.parse(
  readFileSync(new URL('../../seed/language-pages.json', import.meta.url), 'utf8'),
) as LanguagePageFixture[]
const english = englishPrograms[0].notebook

describe('«Първи думи» on the language pages from the old site', () => {
  it('fills every notebook with three phrases, the third underlined, as English', () => {
    expect(pages.length).toBeGreaterThan(0)
    for (const page of pages) {
      expect(page.hidden).not.toContain('notebook')
      expect(page.notebook).toMatchObject({ title: english.title, highlight: english.highlight })
      expect(page.notebook!.phrases.map((row) => row.translation)).toEqual(
        english.phrases.map((row) => row.translation),
      )
    }
  })

  it('writes the same words as the migration', () => {
    for (const page of pages)
      expect(page.notebook!.phrases.map((row) => row.phrase)).toEqual(firstPhrases[page.language])
    expect(Object.keys(firstPhrases).sort()).toEqual(
      [...new Set(pages.map((page) => page.language))].sort(),
    )
  })

  it('keeps French’s no-break space before «!» and «?»', () => {
    expect(firstPhrases.french.filter((phrase) => /[!?]$/.test(phrase))).toEqual([
      'Bonjour !',
      'Comment ça va ?',
    ])
  })
})
