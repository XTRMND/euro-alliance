import { describe, expect, it } from 'vitest'
import { napooDirections, napooProfessions } from '@/lib/napoo-list'
import {
  isProfessionCode,
  napooName,
  professionCodeOptions,
  professionDirection,
  unlistedProfessions,
} from '@/lib/napoo'
import { professions } from '@/seed/programs'

describe('НАПОО’s list', () => {
  it('has 193 professions, each with six digits, a name and a direction of the list', () => {
    expect(napooProfessions).toHaveLength(193)
    expect(Object.keys(napooDirections)).toHaveLength(18)
    for (const { code, name } of napooProfessions) {
      expect(code).toMatch(/^\d{6}$/)
      expect(name.trim()).toBe(name)
      expect(name).not.toMatch(/\*|\s{2}/)
      expect(napooDirections[code.slice(0, 3)]).toBeTruthy()
    }
    expect(new Set(napooProfessions.map((p) => p.code)).size).toBe(193)
  })

  it('reads as the orders write it', () => {
    expect(napooName('101303')).toBe('Хотелиерство')
    expect(napooName('101302')).toBe('Ресторантьорство и кетъринг')
    // Corrected by order № РД09-30/08.01.2026.
    expect(napooName('103201')).toBe(
      'Охранител – гражданска, корпоративна сигурност и опазване на обществения ред',
    )
    expect(professionDirection('041101')).toEqual({ code: '041', name: 'Бизнес администрация' })
  })

  it('takes the client’s unlisted codes as choices, said so, and nothing else', () => {
    expect(isProfessionCode('101103')).toBe(true)
    expect(napooName('101103')).toBeNull()
    expect(professionCodeOptions.find((o) => o.value === '101103')?.label).toBe(
      '101103 Хотелиерство (не е в списъка на НАПОО)',
    )
    expect(isProfessionCode('999999')).toBe(false)
    expect(professionDirection('999999')).toBeNull()
    expect(unlistedProfessions.every((p) => !napooName(p.code))).toBe(true)
  })

  it('has every seeded profession, in its own direction', () => {
    for (const profession of professions) {
      expect(isProfessionCode(profession.code)).toBe(true)
      expect(professionDirection(profession.code)).toEqual({
        code: profession.directionCode,
        name: profession.directionName,
      })
    }
  })
})
