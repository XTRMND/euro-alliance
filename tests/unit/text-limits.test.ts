import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'
import { Certificates } from '@/collections/Certificates'
import { Courses } from '@/collections/Courses'
import { Documents } from '@/collections/Documents'
import { Exams } from '@/collections/Exams'
import { Files } from '@/collections/Files'
import { FundedProjects } from '@/collections/FundedProjects'
import { Groups } from '@/collections/Groups'
import { Inquiries } from '@/collections/Inquiries'
import { InquiryFiles } from '@/collections/InquiryFiles'
import { LegalPages } from '@/collections/LegalPages'
import { Media } from '@/collections/Media'
import { MediaTints } from '@/collections/MediaTints'
import { News } from '@/collections/News'
import { Offices } from '@/collections/Offices'
import { Prices } from '@/collections/Prices'
import { Professions } from '@/collections/Professions'
import { Programs } from '@/collections/Programs'
import { Redirects } from '@/collections/Redirects'
import { TeacherProgrammes } from '@/collections/TeacherProgrammes'
import { Team } from '@/collections/Team'
import { TextbookSystems } from '@/collections/TextbookSystems'
import { Users } from '@/collections/Users'
import { byPath, limitedTexts, withTextLimits } from '@/fields/text-limits'
import { About } from '@/globals/About'
import { Contact } from '@/globals/Contact'
import { Home } from '@/globals/Home'
import { InquiryRouting } from '@/globals/InquiryRouting'
import { Navigation } from '@/globals/Navigation'
import { Site } from '@/globals/Site'
import { textFields } from '@/lib/text-fields'

// Trello #29: every text field of every form has a kind, so a length and a character class.

const configs = [
  Certificates,
  Courses,
  Documents,
  Exams,
  Files,
  FundedProjects,
  Groups,
  Inquiries,
  InquiryFiles,
  LegalPages,
  Media,
  MediaTints,
  News,
  Offices,
  Prices,
  Professions,
  Programs,
  Redirects,
  TeacherProgrammes,
  Team,
  TextbookSystems,
  Users,
  About,
  Contact,
  Home,
  InquiryRouting,
  Navigation,
  Site,
]

describe('text limits', () => {
  it('give every text field of every form a kind', () => {
    const missing: string[] = []
    for (const config of configs) withTextLimits(config.fields as Field[], config.slug, '', missing)
    expect(missing).toEqual([])
  })

  it('set a maximum length and a validator on each, keeping a field’s own', () => {
    for (const config of configs) {
      for (const { field, path } of textFields(limitedTexts(config).fields as Field[])) {
        expect(field.validate, `${config.slug}:${path}`).toBeTypeOf('function')
        if (field.type === 'text' || field.type === 'textarea')
          expect(field.maxLength, `${config.slug}:${path}`).toBeGreaterThan(0)
      }
    }
  })

  it('name only fields that exist in `byPath`', () => {
    const paths = new Set(
      configs.flatMap((config) =>
        textFields(config.fields as Field[]).map(({ path }) => `${config.slug}:${path}`),
      ),
    )
    expect(Object.keys(byPath).filter((path) => !paths.has(path))).toEqual([])
  })

  it('let a figure’s caption under «В цифри» run to 60 characters (the user, 11.12.2026)', () => {
    const caption = textFields(limitedTexts(About).fields as Field[]).find(
      ({ path }) => path === 'figures.items.label',
    )?.field
    expect(caption && 'maxLength' in caption && caption.maxLength).toBe(60)
  })
})
