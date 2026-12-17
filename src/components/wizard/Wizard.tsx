import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { Sticker } from '@/components/visuals/Sticker'
import { officeHoursSummary } from '@/components/contact/OfficeHours'
import { getListedCourses, getOffices, getTranslationLanguages } from '@/lib/cms'
import { emptyCourseFilters } from '@/lib/course-filters'
import { currentGroups } from '@/lib/course-state'
import { cardTagWords } from '@/lib/card-tag-words'
import { courseTags, listingCategory } from '@/lib/courses'
import { startOfTodayInSofia } from '@/lib/format'
import type { InquiryTopic } from '@/lib/inquiries'
import { languages, routes } from '@/lib/routes'
import type { SiteCourse } from '@/lib/course-state'
import { ContactWizard, type WizardCourse, type WizardProfession } from './ContactWizard'
import { scheduleText } from '@/lib/group-schedule'
import { scheduleWords } from '@/lib/schedule-words'

// The contact wizard with its data: the listed courses, the translation languages and the
// stickers of Step 1 (as in 100:260). Only the wizard's own strings go to the browser.

const stickerOf: Record<InquiryTopic | 'done', Parameters<typeof Sticker>[0]['topic']> = {
  course: 'student',
  voucher: 'corporate',
  translation: 'translation',
  levelTest: 'exams',
  corporate: 'professional',
  other: 'contact',
  done: 'student',
}

type WizardProps = {
  initialTopic?: InquiryTopic
  /** A course to preselect, even if it isn't listed any more (its own page). */
  initialCourse?: SiteCourse
  initialPair?: { from?: string; to?: string }
  /** A licensed profession's «Запитване →»: «Курс» offers it, chosen (ContactWizard). */
  initialProfession?: WizardProfession
  /** «Друго»'s subject, which the visitor may change (a teachers' programme, Trello #68). */
  initialSubject?: string
  sourcePage: string
  headingLevel?: 'h2' | 'h3'
  className?: string
}

export async function Wizard({
  initialTopic,
  initialCourse,
  initialPair,
  initialProfession,
  initialSubject,
  sourcePage,
  headingLevel,
  className,
}: WizardProps) {
  const [{ docs }, translationLanguages, messages, t] = await Promise.all([
    getListedCourses({ ...emptyCourseFilters, shown: 180 }),
    getTranslationLanguages(),
    getMessages(),
    getTranslations(),
  ])
  const listed =
    initialCourse && !docs.some((c) => c.id === initialCourse.id) ? [initialCourse, ...docs] : docs
  const [cardTag, words] = await Promise.all([cardTagWords(listed), scheduleWords()])

  const lower = (text: string) => text.charAt(0).toLocaleLowerCase('bg') + text.slice(1)
  const courses: WizardCourse[] = listed.flatMap((course) =>
    course.slug
      ? [
          {
            slug: course.slug,
            label: [
              course.title,
              ...courseTags(course, {
                audience: {
                  students: t('courses.audience.students'),
                  adults: t('courses.audience.adults'),
                  companies: t('courses.audience.companies'),
                },
                format: {
                  'in-person': t('courses.format.inPerson'),
                  online: t('courses.format.online'),
                },
                voucher: t('courses.voucher'),
                foreigners: t('program.bulgarian.adults'),
                cardTag,
              }).map(lower),
            ].join(', '),
            // «Удобен график»: the course's upcoming and running groups.
            schedules: currentGroups(course, startOfTodayInSofia())
              .map(({ group }) =>
                [group.name, scheduleText(group.schedule, words)].filter(Boolean).join(': '),
              )
              .filter(Boolean),
            // «Според входния тест» names no level: «Да», as with none (v0.89.0).
            entryLevel: course.entryLevel === 'placementTest' ? null : course.entryLevel,
            // Language courses and exam preparation, as listed on the site (not voucher courses).
            askLevel: ['languages', 'exams'].includes(listingCategory(course)),
            voucher: Boolean(course.voucherEligible),
          },
        ]
      : [],
  )

  // The translators' working hours today, under each office of the translation step.
  const offices = await getOffices()
  const hoursOf = (role: string) =>
    officeHoursSummary(offices.find((office) => office.role === role)?.hours)
  const officeHours = {
    plovdiv: await hoursOf('translations-plovdiv'),
    sofia: await hoursOf('translations-sofia'),
  }

  return (
    <NextIntlClientProvider
      messages={{ wizard: messages.wizard, sendDocument: messages.sendDocument }}
    >
      <ContactWizard
        initialTopic={initialTopic}
        initialCourse={initialCourse?.slug ?? undefined}
        initialPair={initialPair}
        initialProfession={initialProfession}
        initialSubject={initialSubject}
        courses={courses}
        translationLanguages={translationLanguages}
        officeHours={officeHours}
        testLanguages={languages.map((language) => t(`languages.${language}`))}
        stickers={
          Object.fromEntries(
            Object.entries(stickerOf).map(([key, topic]) => [
              key,
              <Sticker key={key} topic={topic} sizes="120px" />,
            ]),
          ) as Record<InquiryTopic | 'done', React.ReactNode>
        }
        privacyHref={routes.privacy()}
        doneHref={{ courses: routes.courses(), home: routes.home() }}
        sourcePage={sourcePage}
        headingLevel={headingLevel}
        className={className}
      />
    </NextIntlClientProvider>
  )
}
