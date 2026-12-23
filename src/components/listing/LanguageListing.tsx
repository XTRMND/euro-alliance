import { getTranslations } from 'next-intl/server'
import { CourseCard } from '@/components/cards/CourseCard'
import { ProfessionCard } from '@/components/cards/ProfessionCard'
import { LevelTestTicket } from '@/components/level-test/LevelTestTicket'
import { ProfessionRow } from '@/components/professions/ProfessionRow'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { Flag, type FlagLanguage } from '@/components/visuals/Flag'
import { Tape } from '@/components/visuals/Tape'
import type { LanguagePageInfo } from '@/lib/cms'
import type { SiteCourse } from '@/lib/course-state'
import { startOfTodayInSofia } from '@/lib/format'
import {
  type LanguageTab,
  chipLanguages,
  languageListing,
  languageOverview,
  languageQuery,
  listingPageSize,
  parseLanguageFilters,
} from '@/lib/listings'
import { upcomingId } from '@/lib/programs'
import {
  type Audience,
  type Language,
  courseFilterValues,
  languages,
  queryParams,
  routes,
  topicValues,
} from '@/lib/routes'
import type { Profession } from '@/payload-types'
import { ListingBody, ListingTabs } from './ListingBody'
import { ListingHero } from './ListingHero'
import overview from './ProfessionListing.module.css'

// «Езикови курсове» (/courses): since v0.99.0 the languages, as «Професионално обучение» lists the
// professions (the user, 22.12.2026: «it should work how the professions work»; no frame of its
// own, so the professions' Profession card, rows and sheet, 236:3667 / 249:3659). A card for each
// language with a course happening, opening its page, which lists those courses; the free tests'
// ticket (Languages=Two, 1080:280 / 1080:324) under the cards; and every language page in rows,
// by audience: a page with a course that has a start date says «Записване →» in sand and opens its
// courses, any other «Запитване →» to the wizard (the user, 23.12.2026). The audience tabs narrow
// the cards. «Изпити и сертификати» (only from its own link) is still the course listing of
// Trello #39 (80:880 / 116:557), with its language chips and sort. The page gives it the courses
// and the language pages; `path` is where its views live (the dev page shows it with fake
// courses).

/** The hero's three flags (621:6359 …), when those languages are taught; else the first taught. */
const heroFlags: FlagLanguage[] = ['english', 'german', 'spanish']

type LanguageListingProps = {
  courses: SiteCourse[]
  /** The language pages a visitor may open, with their free tests. */
  pages: LanguagePageInfo[]
  params: Record<string, string | string[] | undefined>
  /** The listing's address, without a query. */
  path?: string
  /** The professions for the cards, where the CMS isn't read (the dev page). */
  professions?: Profession[]
}

export async function LanguageListing({
  courses,
  pages,
  params,
  path = routes.courses(),
  professions,
}: LanguageListingProps) {
  const filters = parseLanguageFilters(params)
  const [t, tAll] = await Promise.all([getTranslations('listing'), getTranslations()])
  const today = startOfTodayInSofia()
  const taught = languages.filter((language) => pages.some((page) => page.language === language))
  const href = (view: Partial<typeof filters>) =>
    `${path}${languageQuery({ sort: filters.sort, ...view })}`
  const flags = [
    ...heroFlags.filter((language) => taught.includes(language)),
    ...taught.filter((language) => !heroFlags.includes(language)),
  ].slice(0, 3)
  // «Изпити и сертификати» is a tab only while it's the open view.
  const tabs = (
    filters.tab === 'exams' ? ['all', 'students', 'adults', 'exams'] : ['all', 'students', 'adults']
  ).map((tab) => ({
    key: tab,
    label: t(`languages.tabs.${tab as LanguageTab}`),
    href: href({ tab: tab as LanguageTab }),
    current: tab === filters.tab,
  }))

  return (
    <>
      <ListingHero
        breadcrumb={[{ label: t('languages.breadcrumb') }]}
        heading={t('languages.heading')}
        highlight={t('languages.highlight')}
        lead={t('languages.lead')}
        art={{ flags }}
        bubble={
          taught.length
            ? {
                number: String(taught.length),
                label: tAll('common.languagesCount', { count: taught.length }),
              }
            : null
        }
        actions={
          <>
            <Button href={routes.contact(topicValues.course)}>{t('languages.inquiry')}</Button>
            <Button href={routes.vouchers()} variant="link">
              {t('languages.secondary')}
            </Button>
          </>
        }
      />
      {filters.tab === 'exams' ? (
        <Exams
          courses={courses}
          filters={filters}
          tabs={tabs}
          href={href}
          path={path}
          professions={professions}
        />
      ) : (
        <Overview courses={courses} pages={pages} tab={filters.tab} tabs={tabs} today={today} />
      )}
      <InquiryBand />
    </>
  )
}

type Tabs = Parameters<typeof ListingTabs>[0]['tabs']

/** The languages: their cards, the free tests' ticket and every language page in rows. */
async function Overview({
  courses,
  pages,
  tab,
  tabs,
  today,
}: {
  courses: SiteCourse[]
  pages: LanguagePageInfo[]
  tab: Exclude<LanguageTab, 'exams'>
  tabs: Tabs
  today: string
}) {
  const [t, tAll] = await Promise.all([getTranslations('listing.languages'), getTranslations()])
  const { cards, columns } = languageOverview(courses, pages, tab, today)
  const name = (language: Language) =>
    t('language', { language: tAll(`languages.${language}` as 'languages.english') })
  const audienceLabel = (language: Language, audience: Audience) =>
    tAll(
      language === 'bulgarian' ? `program.bulgarian.${audience}` : `program.audience.${audience}`,
    )
  // The adults' forms, in the languages' order; not on «За ученици» (theirs are PDFs).
  const tests =
    tab === 'students'
      ? []
      : chipLanguages.flatMap((language) => {
          const test = pages.find(
            (page) => page.language === language && page.audience === 'adults',
          )?.levelTest
          return test ? [{ test, language }] : []
        })

  return (
    <div className={overview.body}>
      <ListingTabs label={t('tabsLabel')} tabs={tabs} />
      {cards.length > 0 && (
        <section className={overview.section} aria-labelledby="with-courses">
          <h2 id="with-courses" className={overview.heading}>
            {t('withCourses')}
          </h2>
          <ul className={overview.cards}>
            {cards.map((card) => (
              <li key={card.language}>
                <ProfessionCard
                  href={routes.languageProgram(
                    card.page.language,
                    card.page.audience as 'students',
                  )}
                  sticker={card.language}
                  kicker={card.audiences
                    .map((audience) => audienceLabel(card.language, audience))
                    .join(' · ')}
                  title={name(card.language)}
                  count={t('courses', { count: card.courses })}
                  open={t('open')}
                />
              </li>
            ))}
          </ul>
          <LevelTestTicket tests={tests} source="listing" />
        </section>
      )}
      {cards.length === 0 && <LevelTestTicket tests={tests} source="listing" headingLevel="h2" />}
      {columns.length > 0 && (
        <section className={overview.licensed} aria-labelledby="all-languages">
          <div className={overview.intro}>
            <h2 id="all-languages" className={overview.heading}>
              {t('allLanguages')}
            </h2>
          </div>
          <div className={overview.sheet}>
            <Tape className={overview.tape} />
            {columns.map((column) => (
              <div key={column.audience} className={overview.column}>
                <div className={overview.direction}>
                  <h3 className={overview.directionHead}>
                    {tAll(`program.audience.${column.audience}`)}
                  </h3>
                  <ul className={overview.rows}>
                    {column.pages.map((page) => (
                      <ProfessionRow
                        key={page.language}
                        sticker={page.language}
                        name={name(page.language)}
                        pageHref={routes.languageProgram(
                          page.language,
                          page.audience as 'students',
                        )}
                        degrees={
                          page.language === 'bulgarian'
                            ? audienceLabel(page.language, page.audience)
                            : undefined
                        }
                        href={
                          page.courses > 0
                            ? `${routes.languageProgram(page.language, page.audience as 'students')}#${upcomingId}`
                            : routes.contact(topicValues.course)
                        }
                        labels={{
                          code: '',
                          inquire: page.courses > 0 ? t('enrol') : t('inquire'),
                          inquireAbout: t('rowAbout', {
                            name: name(page.language),
                            audience: audienceLabel(page.language, page.audience),
                          }),
                        }}
                        enrol={page.courses > 0}
                      />
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/** «Изпити и сертификати»: the exam courses, with the language chips and the sort (Trello #39). */
async function Exams({
  courses,
  filters,
  tabs,
  href,
  path,
  professions,
}: {
  courses: SiteCourse[]
  filters: ReturnType<typeof parseLanguageFilters>
  tabs: Tabs
  href: (view: Partial<ReturnType<typeof parseLanguageFilters>>) => string
  path: string
  professions?: Profession[]
}) {
  const [t, tAll] = await Promise.all([getTranslations('listing'), getTranslations()])
  const listing = languageListing(courses, filters, startOfTodayInSofia())
  return (
    <ListingBody
      tabs={tabs}
      chips={[
        {
          key: 'all',
          label: t('languages.allChips'),
          href: href({ tab: filters.tab }),
          current: !filters.chip,
        },
        ...listing.chips.map((language: Language) => ({
          key: language,
          label: tAll(`languages.${language}`),
          href: href({ tab: filters.tab, chip: language }),
          current: language === filters.chip,
          icon: <Flag language={language} />,
        })),
      ]}
      labels={{
        tabs: t('languages.tabsLabel'),
        chips: t('languages.chipsLabel'),
        count: tAll('courses.count', { count: listing.total }),
        showMore: t('showMore'),
        shown: t('shown', { shown: listing.docs.length, total: listing.total }),
        empty: t('empty'),
        reset: t('reset'),
      }}
      sort={{
        label: t('sort.label'),
        submit: t('sort.submit'),
        name: queryParams.sort,
        value: filters.sort === 'price' ? courseFilterValues.sortPrice : '',
        options: [
          { value: '', label: t('sort.soonest') },
          { value: courseFilterValues.sortPrice, label: t('sort.price') },
        ],
        params: [...new URLSearchParams(languageQuery({ tab: filters.tab, chip: filters.chip }))],
        action: path,
      }}
      cards={listing.docs.map((course) => (
        <CourseCard key={course.id} course={course} headingLevel="h3" professions={professions} />
      ))}
      total={listing.total}
      moreHref={href({
        tab: filters.tab,
        chip: filters.chip,
        shown: filters.shown + listingPageSize,
      })}
      resetHref={href({})}
    />
  )
}
