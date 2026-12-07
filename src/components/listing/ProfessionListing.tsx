import { getTranslations } from 'next-intl/server'
import { CourseCard } from '@/components/cards/CourseCard'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { Sticker } from '@/components/visuals/Sticker'
import type { SiteCourse } from '@/lib/course-state'
import { startOfTodayInSofia } from '@/lib/format'
import {
  type ProfessionTab,
  listingPageSize,
  parseProfessionFilters,
  professionListing,
  professionQuery,
} from '@/lib/listings'
import { degrees } from '@/lib/professions'
import { courseFilterValues, queryParams, routes, topicValues } from '@/lib/routes'
import type { Profession } from '@/payload-types'
import styles from './Listing.module.css'
import { ListingBody, resultsId } from './ListingBody'
import { ListingHero } from './ListingHero'

// «Професии» (236:3667 / 249:3659, Trello #39): the listing of the professions' courses. The same
// template as «Езици»: tabs (free, a whole profession, a part of one) and a row of the directions
// that have courses, in the address. The degree is chosen on a profession's own page, which a
// course's page links. With fewer than four results the row ends with «Не намирате своята
// професия?». The page gives it the courses and the professions; `path` is where its views live.

type ProfessionListingProps = {
  courses: SiteCourse[]
  /** The published professions, in their list's order. */
  professions: Profession[]
  params: Record<string, string | string[] | undefined>
  /** The listing's address, without a query. */
  path?: string
}

export async function ProfessionListing({
  courses,
  professions,
  params,
  path = routes.professions(),
}: ProfessionListingProps) {
  const filters = parseProfessionFilters(params)
  const [t, tAll] = await Promise.all([getTranslations('listing'), getTranslations()])
  const today = startOfTodayInSofia()
  const listing = professionListing(courses, professions, filters, today)
  const everything = professionListing(
    courses,
    professions,
    { ...filters, tab: 'all', chip: undefined },
    today,
  )
  const href = (view: Partial<typeof filters>) =>
    `${path}${professionQuery({ sort: filters.sort, ...view })}`
  // The degrees the licence covers, across the professions: «I, II и III степен».
  const licensed = degrees.filter((degree) =>
    professions.some((profession) => profession.degrees?.some((row) => row.degree === degree)),
  )
  const inquiry = routes.contact(topicValues.course)
  // A direction's chip shows the sticker of one of its professions with courses.
  const listedProfession = (code: string) => {
    const withCourses = new Set(
      courses.map((course) =>
        course.profession && typeof course.profession === 'object'
          ? course.profession.id
          : course.profession,
      ),
    )
    const inDirection = professions.filter((profession) => profession.directionCode === code)
    return inDirection.find((profession) => withCourses.has(profession.id)) ?? inDirection[0]
  }

  return (
    <>
      <ListingHero
        breadcrumb={[{ label: t('professions.breadcrumb') }]}
        heading={t('professions.heading')}
        highlight={t('professions.highlight')}
        lead={
          licensed.length
            ? t('professions.lead', {
                degrees: new Intl.ListFormat('bg', { type: 'conjunction' }).format(licensed),
              })
            : t('professions.leadPlain')
        }
        art={{ sticker: 'professional' }}
        bubble={
          professions.length
            ? {
                number: String(professions.length),
                label: t('professions.bubble', { count: professions.length }),
              }
            : null
        }
        actions={
          <>
            <Button href={inquiry}>{t('professions.inquiry')}</Button>
            {everything.tabs.includes('free') && (
              <Button href={`${href({ tab: 'free' })}#${resultsId}`} variant="link">
                {t('professions.secondary')}
              </Button>
            )}
          </>
        }
      />
      <ListingBody
        tabs={listing.tabs.map((tab: ProfessionTab) => ({
          key: tab,
          label: t(`professions.tabs.${tab}`),
          href: href({ tab, chip: filters.chip }),
          current: tab === filters.tab,
        }))}
        chips={[
          {
            key: 'all',
            label: t('professions.allChips'),
            href: href({ tab: filters.tab }),
            current: !filters.chip,
          },
          ...listing.chips.map((code) => {
            const profession = listedProfession(code)
            return {
              key: code,
              label: profession?.directionName ?? code,
              href: href({ tab: filters.tab, chip: code }),
              current: code === filters.chip,
              icon: profession?.topic ? (
                <Sticker topic={profession.topic} sizes="22px" />
              ) : undefined,
            }
          }),
        ]}
        labels={{
          tabs: t('professions.tabsLabel'),
          chips: t('professions.chipsLabel'),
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
          params: [
            ...new URLSearchParams(professionQuery({ tab: filters.tab, chip: filters.chip })),
          ],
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
        note={
          listing.total < 4 ? (
            <div className={styles.note}>
              <p className={styles.noteKicker}>{t('professions.note.kicker')}</p>
              <h3 className={styles.noteTitle}>{t('professions.note.title')}</h3>
              <p className={styles.noteText}>
                {t('professions.note.text', { count: professions.length })}
              </p>
              <Button href={inquiry} variant="secondary">
                {t('professions.note.cta')}
              </Button>
            </div>
          ) : undefined
        }
      />
      <InquiryBand />
    </>
  )
}
