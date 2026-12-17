import { napooDirections, napooProfessions } from './napoo-list'

// A profession's code is picked from НАПОО's list (src/lib/napoo-list.ts), and its direction
// follows from the code's first three digits (v0.93.0, the admin audit: «Код» and «Направление»
// were three texts to type).

/**
 * Codes the client publishes that aren't in НАПОО's list: still selectable, and labelled so,
 * until the client settles them (CLAUDE.md § 12). «Хотелиерство» 101103 (I степен) is in Figma's
 * list and on the old site; the 2024 list has «Хотелиерство» only as 101303, with degrees I–IV.
 */
export const unlistedProfessions: { code: string; name: string }[] = [
  { code: '101103', name: 'Хотелиерство' },
]

const unlisted = new Set(unlistedProfessions.map((profession) => profession.code))

export const professionCodeOptions = [...napooProfessions, ...unlistedProfessions]
  .sort((a, b) => a.code.localeCompare(b.code))
  .map(({ code, name }) => ({
    value: code,
    label: unlisted.has(code) ? `${code} ${name} (не е в списъка на НАПОО)` : `${code} ${name}`,
  }))

const codes = new Set(professionCodeOptions.map((option) => option.value))

/** Whether a code can be stored: in НАПОО's list, or one of the client's unlisted ones. */
export const isProfessionCode = (code: string | null | undefined): code is string =>
  !!code && codes.has(code)

/** The professional direction a profession's code belongs to, or null. */
export function professionDirection(code: string | null | undefined) {
  if (!isProfessionCode(code)) return null
  const directionCode = code.slice(0, 3)
  const name = napooDirections[directionCode]
  return name ? { code: directionCode, name } : null
}

/** НАПОО's name for a code (for the admin's hint and the seed's checks), or null. */
export const napooName = (code: string | null | undefined) =>
  napooProfessions.find((profession) => profession.code === code)?.name ?? null
