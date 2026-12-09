import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The torn window's rim and mask are inlined in its stylesheet as data URIs (so the About hero's
// photo, the page's LCP, doesn't wait for two more requests). The SVG files stay the source: this
// fails when one is edited without the stylesheet.
const css = readFileSync('src/components/patterns/TornWindow.module.css', 'utf8')
const inlined = [...css.matchAll(/url\('data:image\/svg\+xml,([^']+)'\)/g)].map((match) =>
  decodeURIComponent(match[1] ?? ''),
)

describe("the torn window's inlined SVGs", () => {
  it.each([
    ['rim', 'src/assets/torn-window-rim.svg', 0],
    ['mask', 'src/assets/torn-window-mask.svg', 1],
  ])('the %s equals its file', (_name, file, index) => {
    expect(inlined[index]).toBe(readFileSync(file, 'utf8').trim())
  })

  it('has no other file to fetch', () => {
    expect(inlined).toHaveLength(2)
    expect(css).not.toMatch(/url\('\.\.\//)
  })
})
