import { getTranslations } from 'next-intl/server'
import { CourseCard } from '@/components/cards/CourseCard'
import { VoucherIsland } from '@/components/programs/VoucherIsland'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { Flag, type FlagLanguage } from '@/components/visuals/Flag'
import type { SiteCourse } from '@/lib/course-state'
import { startOfTodayInSofia } from '@/lib/format'
import {
  type LanguageTab,
  languageListing,
  languageQuery,
  listingPageSize,
  parseLanguageFilters,
} from '@/lib/listings'
import { type Language, courseFilterValues, queryParams, routes, topicValues } from '@/lib/routes'
import type { Profession } from '@/payload-types'
import { ListingBody, resultsId } from './ListingBody'
import { ListingHero } from './ListingHero'

// «Езици» (80:880 / 116:557, Trello #39): the language courses' listing. Tabs (one at a time: the
// audience, vouchers, online) and a row of languages, in the address with the old listing's
// parameters, so its links keep their meaning. The page gives it the courses and the taught
// languages; `path` is where its views live (the dev page shows it with fake courses). While the
// view is «С ваучер» the voucher island of «Обучение с ваучери» follows the results.

/** The hero's three flags (621:6359 …), when those languages are taught; else the first taught. */
const heroFlags: FlagLanguage[] = ['english', 'german', 'spanish']

type LanguageListingProps = {
  courses: SiteCourse[]
  /** The languages with a published page, in the site's order. */
  taught: Language[]
  params: Record<string, string | string[] | undefined>
  /** The listing's address, without a query. */
  path?: string
  /** The professions for the cards, where the CMS isn't read (the dev page). */
  professions?: Profession[]
}

export async function LanguageListing({
  courses,
  taught,
  params,
  path = routes.courses(),
  professions,
}: LanguageListingProps) {
  const filters = parseLanguageFilters(params)
  const [t, tAll] = await Promise.all([getTranslations('listing'), getTranslations()])
  const today = startOfTodayInSofia()
  const listing = languageListing(courses, filters, today)
  const everything = languageListing(courses, { ...filters, tab: 'all', chip: undefined }, today)
  const href = (view: Partial<typeof filters>) =>
    `${path}${languageQuery({ sort: filters.sort, ...view })}`
  const flags = [
    ...heroFlags.filter((language) => taught.includes(language)),
    ...taught.filter((language) => !heroFlags.includes(language)),
  ].slice(0, 3)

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
            <Button
              href={
                everything.tabs.includes('voucher')
                  ? `${href({ tab: 'voucher' })}#${resultsId}`
                  : routes.vouchers()
              }
              variant="link"
            >
              {t('languages.secondary')}
            </Button>
          </>
        }
      />
      <ListingBody
        tabs={listing.tabs.map((tab: LanguageTab) => ({
          key: tab,
          label: t(`languages.tabs.${tab}`),
          href: href({ tab, chip: filters.chip }),
          current: tab === filters.tab,
        }))}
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
      {/* Under the results while «С ваучер» is the view, with or without courses (Trello #65). */}
      {filters.tab === 'voucher' && <VoucherIsland id="voucher-island" />}
      <InquiryBand />
    </>
  )
}
