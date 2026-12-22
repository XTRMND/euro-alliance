import type { LanguagePageInfo } from '@/lib/cms'
import type { CourseGroup, SiteCourse } from '@/lib/course-state'
import { audiences, hasLanguagePage } from '@/lib/routes'
import type { Price, Profession } from '@/payload-types'

// Obviously fake courses and professions (year 2099) for the two listings' dev pages (Trello #39):
// CI's database has no courses, and these never reach the CMS.

const stamp = { updatedAt: '', createdAt: '' }

const group = (course: number, start: string, format: 'online' | 'in-person'): CourseGroup => ({
  id: course * 10,
  course,
  start,
  format,
  ...stamp,
})

const price = (course: number, amount: number): Price => ({
  id: course * 10,
  course,
  price: amount,
  currency: 'EUR',
  ...stamp,
})

const course = (id: number, data: Partial<SiteCourse>): SiteCourse =>
  ({
    id,
    slug: `testov-kurs-${id}`,
    category: 'languages',
    topic: 'english',
    groups: [],
    prices: [],
    ...stamp,
    ...data,
  }) as SiteCourse

export const devLanguageCourses: SiteCourse[] = [
  course(1, {
    title: 'Тестов английски B2',
    language: 'english',
    audience: 'adults',
    format: 'online',
    levelFrom: 'B2',
    groups: [group(1, '2099-03-01T12:00:00.000Z', 'online')],
    prices: [price(1, 100)],
  }),
  course(2, {
    title: 'Тестов английски за ученици',
    language: 'english',
    audience: 'students',
    format: 'in-person',
    groups: [group(2, '2099-02-01T12:00:00.000Z', 'in-person')],
    prices: [price(2, 80)],
  }),
  course(3, {
    title: 'Тестов немски A1',
    language: 'german',
    topic: 'german',
    audience: 'adults',
    format: 'in-person',
    levelFrom: 'A1',
    voucherEligible: true,
    groups: [group(3, '2099-05-01T12:00:00.000Z', 'in-person')],
    prices: [price(3, 60)],
  }),
  course(4, {
    title: 'Тестова подготовка за изпит',
    language: 'bulgarian',
    topic: 'exam-prep',
    audience: 'students',
    format: 'in-person',
    levelFrom: '11',
    levelTo: '12',
    levelUnit: 'grade',
    examPrep: true,
    groups: [group(4, '2099-06-01T12:00:00.000Z', 'in-person')],
  }),
  // Without a group: it isn't happening, so the listing leaves it out.
  course(5, {
    title: 'Тестов френски без дата',
    language: 'french',
    topic: 'french',
    audience: 'adults',
    format: 'in-person',
  }),
]

export const devLanguages = ['english', 'german', 'bulgarian'] as const

/** Their pages, each audience's, with fake forms for the adults' English and German tests. */
export const devLanguagePages: LanguagePageInfo[] = devLanguages.flatMap((language) =>
  audiences
    .filter((audience) => hasLanguagePage(language, audience))
    .map((audience) => ({
      language,
      audience,
      levelTest:
        audience === 'adults' && language !== 'bulgarian'
          ? {
              formUrl: `https://forms.gle/dev-test-${language}`,
              levelFrom: 'A1' as const,
              levelTo: language === 'english' ? ('B2' as const) : ('B1' as const),
              questions: 100,
            }
          : null,
    })),
)

export const devProfessions = [
  {
    id: 1,
    name: 'Тестова професия А',
    slug: 'testova-profesia-a',
    code: '991001',
    directionCode: '991',
    directionName: 'Тестово направление А',
    topic: 'professional',
    degrees: [{ degree: 'II' }],
    ...stamp,
  },
  {
    id: 2,
    name: 'Тестова професия Б',
    slug: 'testova-profesia-b',
    code: '992001',
    directionCode: '992',
    directionName: 'Тестово направление Б',
    topic: 'farming',
    degrees: [{ degree: 'III' }],
    ...stamp,
  },
  {
    id: 3,
    name: 'Тестова професия В',
    slug: 'testova-profesia-v',
    code: '991002',
    directionCode: '991',
    directionName: 'Тестово направление А',
    topic: 'accounting',
    degrees: [{ degree: 'II' }, { degree: 'III' }],
    ...stamp,
  },
] as Profession[]

export const devProfessionCourses: SiteCourse[] = [
  course(11, {
    title: 'Тестов курс по част от професия А',
    category: 'vocational',
    topic: 'professional',
    format: 'in-person',
    profession: 1,
    degree: 'II',
    scope: 'part',
    free: true,
    fundedProject: 1,
    hours: { total: 150 },
  }),
  course(12, {
    title: 'Тестов курс по цялата професия Б',
    category: 'vocational',
    topic: 'farming',
    format: 'in-person',
    profession: 2,
    degree: 'III',
    scope: 'whole',
    hours: { total: 300 },
    groups: [group(12, '2099-04-01T12:00:00.000Z', 'in-person')],
    prices: [price(12, 200)],
  }),
]
