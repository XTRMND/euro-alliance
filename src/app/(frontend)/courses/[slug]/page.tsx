import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CourseCard } from '@/components/cards/CourseCard'
import { CourseCarousel } from '@/components/courses/CourseCarousel'
import { CourseDetails } from '@/components/courses/CourseDetails'
import { CourseHero } from '@/components/courses/CourseHero'
import { EnrolBar } from '@/components/courses/EnrolBar'
import { EnrolButton } from '@/components/courses/EnrolButton'
import { CourseNotice } from '@/components/courses/CourseNotice'
import { EnrolSection, enrolAnchor } from '@/components/courses/EnrolSection'
import { NotifyMe, notifyAnchor } from '@/components/notify/NotifyMe'
import { TrackCourseView } from '@/components/courses/TrackCourseView'
import { ProfessionLink } from '@/components/courses/ProfessionLink'
import { SubjectsTable } from '@/components/courses/SubjectsTable'
import { Brochure } from '@/components/professions/Brochure'
import { Notebook } from '@/components/professions/Notebook'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import {
  getAllCourses,
  getCourse,
  getLanguageProgram,
  getOffices,
  getProfession,
  getProgram,
  getRelatedCourses,
  getSite,
} from '@/lib/cms'
import {
  awaitsGroup,
  degreeConditions,
  documentParts,
  hoursSplit,
  isFirstDegree,
  otherCourseFacts,
  otherProfessionCourses,
  partOfHours,
  professionOf,
  projectOf,
  sharedSubjects,
} from '@/lib/course-profession'
import { aboutLayout, hasProfession, professionDegrees, subjectsTotal } from '@/lib/professions'
import { CourseGroups } from '@/components/courses/CourseGroups'
import { availabilityOf } from '@/lib/availability'
import { courseState, currentGroups } from '@/lib/course-state'
import { courseTags } from '@/lib/courses'
import { formatDateLong, formatPrice, startOfTodayInSofia } from '@/lib/format'
import { resolvePrice } from '@/lib/price'
import { anchors, routes } from '@/lib/routes'
import type { Price } from '@/payload-types'
import styles from './page.module.css'
import { pageMetadata } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { courseLd } from '@/lib/structured-data'
import landing from '@/styles/landing.module.css'
import { cardTagWords } from '@/lib/card-tag-words'
import { levelText } from '@/lib/course-levels'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { scheduleText } from '@/lib/group-schedule'
import { scheduleWords } from '@/lib/schedule-words'
import { WithLevelTest } from '@/components/level-test/LevelTestLink'
import { levelTestLanguage, levelTestOf } from '@/lib/level-test'
import { hasLanguagePage } from '@/lib/programs'

// Course (81:1226 / 117:895), in the states of board 126:1940 (src/lib/course-state.ts), with
// «Запишете се» (91:1462): the contact wizard at Step 2 with the course chosen; «Попитайте за
// записване» when the course is running or has no date. The enrol buttons scroll to it. A course
// with more than one upcoming or running group lists them under the ticket (not in Figma).
//
// A profession's course (Trello #27, 577:5834 / 579:5406) is the same page with its profession in
// it: the breadcrumb goes through the profession, the bubble has the hours, the ticket the
// horarium, the document with its degree and the profession, then «За курса» (the notebook and the
// profession's brochure), «Учебна програма» (the subjects) and, in place of «Подобни курсове»,
// «Още по професията». The enrol section stays (not in those frames).

export async function generateMetadata({
  params,
}: PageProps<'/courses/[slug]'>): Promise<Metadata> {
  const course = await getCourse((await params).slug)
  if (!course) return {}
  const metadata = await pageMetadata({
    title: course.title,
    description: course.description,
    path: routes.course(course.slug ?? (await params).slug),
    meta: course.meta,
  })
  // A course that isn't running keeps its page, out of search engines (Trello #28).
  return availabilityOf(course) === 'paused'
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata
}

export default async function CoursePage({ params }: PageProps<'/courses/[slug]'>) {
  const { slug } = await params
  const found = await getCourse(slug)
  if (!found) {
    // The old ЦПО «courses» were one per profession, at the profession's slug (Trello #27): their
    // address goes to the profession's page now. A course of that slug, created later, wins.
    const profession = await getProfession(slug)
    if (profession) permanentRedirect(routes.profession(profession.profession.slug ?? slug))
    notFound()
  }
  // Switched off with «Остави страницата с бележка» (Trello #28): «В момента не се провежда», no
  // groups or prices (the site doesn't read them; the live preview does), an inquiry or «Уведоми
  // ме за следващия курс». A course hidden altogether isn't found at all.
  const paused = availabilityOf(found) === 'paused'
  const course = paused ? { ...found, groups: [], prices: [] } : found

  // A profession's course (Trello #27, 577:5834 / 579:5406): its profession and project come with
  // it (depth 1); the brochure and the profession's other courses are read beside it.
  const profession = hasProfession(course.category) ? professionOf(course) : null
  const project = profession ? projectOf(course) : null
  // A computer or a teachers' course belongs to its programme's page as a profession's course
  // belongs to its profession (the user, 10.12.2026, Trello #62): the same path in the breadcrumb
  // and the same «Още по професията» card at the foot, in place of «Подобни курсове».
  const parentType =
    course.category === 'computer' || course.category === 'teachers' ? course.category : null
  // An adults' language course links to its programme's free test (Trello #81), unless it's
  // «Валидиране на знания», whose test is the exam.
  const adultsLanguage = levelTestLanguage(course)
  const testLanguage =
    adultsLanguage && hasLanguagePage(adultsLanguage, 'adults') ? adultsLanguage : null
  const [related, offices, t, tp, professionPage, allCourses, parentProgram, languageProgram] =
    await Promise.all([
      profession ? [] : getRelatedCourses(course),
      getOffices(),
      getTranslations(),
      getTranslations('course.profession'),
      profession?.slug ? getProfession(profession.slug) : null,
      profession ? getAllCourses() : [],
      parentType ? getProgram(parentType) : null,
      testLanguage ? getLanguageProgram(testLanguage, 'adults') : null,
    ])
  const levelTest = levelTestOf(languageProgram)
  const today = startOfTodayInSofia()
  const state = courseState(course, today)
  // A profession's course without a group still takes enrolments (577:5851, 577:6263: «Следваща
  // група: обявява се тук; запишете се, за да ви уведомим»), so its button is «Запиши се».
  const awaitingGroup = awaitsGroup(course, state.status) && !paused
  const closed = state.enrolment === 'inquiry' && !awaitingGroup
  const voucher = state.pricing === 'voucher'
  const groups = currentGroups(course, today)
  // «495 € промоция», in the list of groups.
  const priceLine = (price?: Price) =>
    price
      ? [formatPrice(price.price, price.currency), price.label].filter(Boolean).join(' ')
      : undefined
  const formatLabel = (value?: string | null) =>
    value ? t(value === 'online' ? 'courses.format.online' : 'courses.format.inPerson') : undefined

  const audience = course.audience ? t(`courses.audience.${course.audience}`) : undefined
  const format = formatLabel(state.group?.format ?? course.format)
  // Where the course's kind is listed (Trello #39): «Езици», or its programme's page.
  const home =
    course.category === 'languages'
      ? { label: t('listing.languages.breadcrumb'), href: routes.courses() }
      : course.category === 'computer'
        ? { label: t('program.pages.computer'), href: routes.computerCourses() }
        : course.category === 'teachers'
          ? { label: t('program.pages.teachers'), href: routes.teachers() }
          : { label: t('listing.professions.breadcrumb'), href: routes.professions() }
  // «Професионално обучение», the parent of every profession and of the programme pages with
  // courses of their own: its page is the «Професии» listing.
  const vocational = { label: t('program.vocational'), href: routes.professions() }
  const words = await scheduleWords()
  const tags = courseTags(course, {
    audience: {
      students: t('courses.audience.students'),
      adults: t('courses.audience.adults'),
      companies: t('courses.audience.companies'),
    },
    format: { 'in-person': t('courses.format.inPerson'), online: t('courses.format.online') },
    voucher: t('courses.voucher'),
    foreigners: t('program.bulgarian.adults'),
    cardTag: await cardTagWords([course]),
  })
  const hours = course.hours?.total ?? subjectsTotal(course.subjects)
  const split = profession ? hoursSplit(course.hours) : null
  const fullHours = profession ? partOfHours(course, profession) : null
  const others = profession ? otherProfessionCourses(allCourses, course) : []
  const professionHref = profession?.slug
    ? routes.profession(
        profession.slug,
        isFirstDegree(profession, course.degree) ? undefined : (course.degree ?? undefined),
      )
    : null
  // The course's own sticker on its hero, its notice and its notebook, as on its card; the
  // profession's link and its brochure keep the profession's (one sticker, one meaning; the user,
  // 11.12.2026: the farmers' courses are the wheat, their profession the leaf).
  const topic = course.topic
  const professionRoot = profession?.slug ? routes.profession(profession.slug) : null
  const conditions = degreeConditions(profession, course.degree)
  const conditionsHref = professionHref && `${professionHref}#${anchors.professionJoin}`
  const documentLine = (() => {
    const parts = profession && documentParts(course)
    if (!parts) return null
    const withDegree = parts.degree
      ? tp('documentDegree', { document: parts.document, degree: parts.degree })
      : parts.document
    return parts.form ? tp('documentForm', { document: withDegree, form: parts.form }) : withDegree
  })()
  const professionFacts = profession && {
    // «50 от 100 учебни часа» for a part, when the degree's full hours are written.
    hours: hours
      ? fullHours
        ? course.hours?.days
          ? tp('hoursOfDays', { hours, full: fullHours, days: course.hours.days })
          : tp('hoursOf', { hours, full: fullHours })
        : course.hours?.days
          ? tp('hoursDays', { hours, days: course.hours.days })
          : tp('hoursOnly', { hours })
      : null,
    theoryPractice: split && tp('theoryPractice', split),
    conditions:
      conditions.length && conditionsHref
        ? { label: tp('conditions', { count: conditions.length }), href: conditionsHref }
        : null,
    document: documentLine,
    profession: professionHref
      ? {
          label: tp('professionName', { name: profession.name, code: profession.code }),
          href: professionHref,
        }
      : null,
    priceChip: course.free && project ? tp('projectChip') : null,
    priceNote: course.free ? project?.professionPage?.priceNote : null,
  }
  const professionTags = [
    course.scope ? tp(`scope.${course.scope}`) : undefined,
    format,
    course.free ? t('course.free') : undefined,
  ].filter((tag): tag is string => Boolean(tag))
  const sharedCount = profession ? sharedSubjects(course, others) : null
  const otherFacts = others.map(otherCourseFacts)
  const alsoText = otherFacts.length
    ? tp('more.also', {
        courses: otherFacts
          .map((other) =>
            [
              tp('more.course', { title: other.title }),
              other.hours ? tp('more.hours', { hours: other.hours }) : null,
              other.document,
            ]
              .filter(Boolean)
              .join(', '),
          )
          .join('; '),
      })
    : null

  // «Провери нивото си»: the certificates section of the course's language page, where one exists.
  const levelCheckHref =
    course.language &&
    (course.audience === 'students' ||
      (course.audience === 'adults' && course.language !== 'russian'))
      ? `${routes.languageProgram(course.language, course.audience as 'students')}#${anchors.certificates}`
      : undefined

  // «Уведоми ме» (Trello #55): a course whose enrolment has closed has the form in its ticket's
  // stub; one switched off with a note has it in the notice under the ticket. Buttons elsewhere
  // on the page (the phone's bar, the paused ticket) scroll to it.
  const full = closed && !paused && state.status === 'upcoming' && state.seats === 0
  const enrol = (className?: string, inTicket = false) =>
    full && inTicket ? (
      <NotifyMe target={{ kind: 'course', slug }} layout="stack" id={notifyAnchor} />
    ) : closed ? (
      <EnrolButton
        href={`#${paused || full ? notifyAnchor : enrolAnchor}`}
        label={paused || full ? t('course.notify') : t('course.inquire')}
        event={null}
        variant="secondary"
        className={className}
      />
    ) : (
      <EnrolButton
        href={`#${enrolAnchor}`}
        label={voucher ? t('course.enrolVoucher') : t('course.enrol')}
        event={{
          course: slug,
          language: course.language ?? undefined,
          audience: course.audience ?? undefined,
          level: levelText(course.levelFrom, course.levelTo) ?? undefined,
        }}
        className={className}
      />
    )

  const details = (
    <CourseDetails
      course={course}
      state={state}
      paused={paused}
      participants={[audience, course.audienceNote].filter(Boolean).join(' ') || undefined}
      format={format || undefined}
      levelCheckHref={levelCheckHref}
      action={enrol(undefined, true)}
      profession={professionFacts || undefined}
    />
  )

  return (
    <>
      {!paused && <JsonLd data={courseLd(course, today, await getSite())} />}
      <TrackCourseView
        course={slug}
        language={course.language ?? undefined}
        audience={course.audience ?? undefined}
        level={levelText(course.levelFrom, course.levelTo) ?? undefined}
      />
      <CourseHero
        breadcrumb={
          profession && professionHref
            ? [
                vocational,
                { label: profession.name, href: professionHref },
                {
                  label: course.title,
                  short: hours ? tp('crumb', { hours }) : undefined,
                },
              ]
            : parentType
              ? [vocational, home, { label: course.title }]
              : [home, { label: course.title }]
        }
        tags={
          paused
            ? [t('course.status.paused'), ...(profession ? professionTags : tags)]
            : profession
              ? professionTags
              : tags
        }
        title={course.title}
        level={levelText(course.levelFrom, course.levelTo)}
        levelLabel={t(course.levelUnit === 'grade' ? 'common.grade' : 'common.level')}
        highlight={profession ? course.highlight : undefined}
        longTitle={Boolean(profession)}
        bubble={profession && hours ? { number: String(hours), label: tp('hours') } : undefined}
        description={course.description}
        topic={topic}
        enrol={closed ? null : enrol()}
        ask={
          professionFacts?.conditions && conditionsHref ? (
            <Button href={conditionsHref} variant="link">
              {tp('who')}
            </Button>
          ) : (
            <Button href={`#${enrolAnchor}`} variant="link">
              {t('course.ask')}
            </Button>
          )
        }
      />
      <div className={styles.content}>
        {levelTest && testLanguage ? (
          <WithLevelTest href={levelTest.formUrl} language={testLanguage}>
            {details}
          </WithLevelTest>
        ) : (
          details
        )}
        {paused && (
          <CourseNotice
            id={notifyAnchor}
            title={t('notify.pausedTitle')}
            text={t('notify.pausedText')}
            topic={topic}
            form={<NotifyMe target={{ kind: 'course', slug }} />}
            inquiry={
              <Button href={`#${enrolAnchor}`} variant="link">
                {t('noUpcoming.inquiry')}
              </Button>
            }
          />
        )}
        {profession && (course.longText || professionPage?.brochure?.url) && (
          <section
            className={[styles.about, landing.revealItems].join(' ')}
            aria-label={tp('about')}
            data-layout={aboutLayout(
              Boolean(course.longText),
              Boolean(professionPage?.brochure?.url),
            )}
          >
            <RevealOnScroll />
            {course.longText && <Notebook text={course.longText} topic={topic} />}
            {professionPage?.brochure?.url && (
              <Brochure
                file={professionPage.brochure}
                name={profession.name}
                topic={profession.topic}
                alone={!course.longText}
              />
            )}
          </section>
        )}
        {profession && (course.subjects?.length ?? 0) > 0 && (
          <SubjectsTable
            id="subjects-title"
            title={tp('subjects.title')}
            lead={sharedCount ? tp('subjects.shared', { count: sharedCount }) : null}
            subjects={course.subjects ?? []}
            total={hours ? tp('hoursOnly', { hours }) : null}
            split={
              split && {
                theory: {
                  hours: split.theory,
                  label: tp('subjects.theory', { hours: split.theory }),
                },
                practice: {
                  hours: split.practice,
                  label: tp('subjects.practice', { hours: split.practice }),
                },
              }
            }
            labels={{
              number: tp('subjects.number'),
              subject: tp('subjects.subject'),
              hours: tp('subjects.hours'),
              total: tp('subjects.total'),
              none: tp('subjects.none'),
            }}
          />
        )}
        {groups.length > 1 && (
          <CourseGroups
            title={t('course.groups')}
            groups={groups.map(({ group, status }) => ({
              id: String(group.id),
              label: group.name,
              start:
                status === 'running'
                  ? t('course.status.runningSince', { date: formatDateLong(group.start) })
                  : t('course.startsOn', { date: formatDateLong(group.start) }),
              details: [
                scheduleText(group.schedule, words),
                formatLabel(group.format),
                typeof group.office === 'object' ? group.office?.name : undefined,
                priceLine(resolvePrice(course.prices, group)),
              ].filter((detail): detail is string => Boolean(detail)),
            }))}
          />
        )}
        <EnrolSection
          title={closed ? t('course.inquireTitle') : undefined}
          course={course}
          office={offices.find((office) => office.role === 'courses')}
          path={routes.course(slug)}
        />
      </div>
      {profession && professionRoot && (
        <ProfessionLink
          title={tp('more.title')}
          kicker={tp('more.kicker', {
            code: profession.code,
            degrees: professionDegrees(profession.degrees).join(` ${tp('more.and')} `),
          })}
          name={profession.name}
          href={professionRoot}
          text={alsoText}
          cta={tp('more.cta')}
          topic={profession.topic}
        />
      )}
      {parentType && parentProgram && (
        <ProfessionLink
          title={tp('more.title')}
          kicker={t('program.vocational')}
          name={home.label}
          href={home.href}
          text={
            related.length
              ? tp('more.also', {
                  courses: related
                    .map((item) => tp('more.course', { title: item.title }))
                    .join('; '),
                })
              : null
          }
          cta={tp('more.cta')}
          topic={parentProgram.hero.sticker}
        />
      )}
      {!parentType && related.length > 0 && (
        <CourseCarousel
          title={t('course.related')}
          all={{ href: home.href, label: t('course.allCourses') }}
          labels={{ previous: t('course.previous'), next: t('course.next') }}
          cards={related.map((item) => (
            <CourseCard key={item.id} course={item} />
          ))}
        />
      )}
      <InquiryBand />
      <EnrolBar
        price={
          state.pricing === 'free'
            ? t('course.free')
            : state.price
              ? formatPrice(state.price.price, state.price.currency)
              : state.status === 'none'
                ? t('course.askPrice')
                : undefined
        }
        note={
          paused
            ? t('course.status.paused')
            : professionFacts?.priceChip
              ? professionFacts.priceChip
              : state.status === 'upcoming' && state.seats === 0
                ? t('course.closedNote')
                : state.status === 'running'
                  ? t('course.status.running')
                  : state.price?.label
        }
        action={enrol()}
      />
    </>
  )
}
