import { describe, expect, it } from 'vitest'
import { phraseInHeading } from '@/fields/highlight'
import * as seed from '@/seed/data'
import * as about from '@/seed/about'
import * as programs from '@/seed/programs'

// Every seeded «Подчертана фраза» is in its heading (v0.94.0): the rule mustn't refuse what the
// seed writes. A phrase's heading is its sibling `heading`, `title` or (a profession) `name`.
function pairs(value: unknown, path = ''): { path: string; phrase: unknown; heading: unknown }[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => pairs(item, `${path}[${i}]`))
  if (!value || typeof value !== 'object') return []
  const node = value as Record<string, unknown>
  // A heading made of «before», the phrase and «after» (About's «Кого обучаваме») isn't looked up.
  const own =
    typeof node.highlight === 'string' && !('before' in node)
      ? [{ path, phrase: node.highlight, heading: node.heading ?? node.title ?? node.name }]
      : []
  return [...own, ...Object.entries(node).flatMap(([key, child]) => pairs(child, `${path}.${key}`))]
}

describe('«Подчертана фраза»', () => {
  it('is underlined only where it is in its heading, as typed', () => {
    expect(phraseInHeading('', 'Заглавие')).toBe(true)
    expect(phraseInHeading(null, undefined)).toBe(true)
    expect(phraseInHeading('от 1999 г.', 'Обучение от 1999 г.')).toBe(true)
    expect(phraseInHeading('От 1999 г.', 'Обучение от 1999 г.')).toBe(false)
    expect(phraseInHeading('от 1999 г.', '')).toBe(false)
  })

  it('is in its heading wherever the seed writes one', () => {
    const found = [seed, about, programs].flatMap((module) => pairs(module))
    expect(found.length).toBeGreaterThan(5)
    expect(found.filter((pair) => !phraseInHeading(pair.phrase, pair.heading))).toEqual([])
  })
})
