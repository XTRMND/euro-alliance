import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { cleanImage, maxImageSide, oneAtATime } from '@/lib/inquiry-submit'

// Security audit M5 (17.12.2026): a visitor's photo is decoded one at a time, and kept to a size.

describe('a visitor’s photo', () => {
  it('is decoded one at a time, also when a decode fails', async () => {
    const order: string[] = []
    const task =
      (name: string, fail = false) =>
      () =>
        new Promise<string>((resolve, reject) => {
          order.push(`${name} start`)
          setTimeout(() => {
            order.push(`${name} end`)
            if (fail) reject(new Error('test'))
            else resolve(name)
          }, 10)
        })
    const results = await Promise.allSettled([
      oneAtATime(task('a')),
      oneAtATime(task('b', true)),
      oneAtATime(task('c')),
    ])
    expect(order).toEqual(['a start', 'a end', 'b start', 'b end', 'c start', 'c end'])
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected', 'fulfilled'])
  })

  it('keeps its longest side to the limit and loses its EXIF', async () => {
    const wide = await sharp({
      create: { width: maxImageSide + 1000, height: 50, channels: 3, background: '#0c427e' },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: 'Test' } } })
      .toBuffer()
    const clean = await cleanImage({ name: 'test.jpg', type: 'image/jpeg', data: wide })
    const meta = await sharp(clean!.data).metadata()
    expect(meta.width).toBe(maxImageSide)
    expect(meta.exif).toBeUndefined()
  })
})
