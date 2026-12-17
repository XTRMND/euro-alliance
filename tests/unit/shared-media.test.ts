import { describe, expect, it } from 'vitest'
import { sharedFileMessage } from '@/hooks/shared-media'

describe('a shared file’s message (v0.88.0)', () => {
  it('names every place up to five', () => {
    expect(sharedFileMessage(['Проект «A»', 'Проект «B»'])).toMatch(
      /^Този файл се използва на 2 места: Проект «A», Проект «B»\. Нов файл тук/,
    )
  })

  it('names five and counts the rest', () => {
    const places = Array.from({ length: 12 }, (_, i) => `Новина «${i + 1}»`)
    expect(sharedFileMessage(places)).toContain(
      'на 12 места: Новина «1», Новина «2», Новина «3», Новина «4», Новина «5» и още 7.',
    )
  })
})
