import type { Metadata } from 'next'
import { getImageProps } from 'next/image'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { DocumentPhoto } from '@/components/about/DocumentPhoto'
import { CardGrid } from '@/components/patterns/CardGrid'
import { IndexCard } from '@/components/patterns/IndexCard'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { AudienceTabs } from '@/components/programs/AudienceTabs'
import { ExamsTable } from '@/components/programs/ExamsTable'
import { BenefitsDiagram } from '@/components/professions/BenefitsDiagram'
import { Brochure } from '@/components/professions/Brochure'
import { FundingBand } from '@/components/professions/FundingBand'
import { Notebook } from '@/components/professions/Notebook'
import { ProfessionCourses } from '@/components/professions/ProfessionCourses'
import { ProfessionHero } from '@/components/professions/ProfessionHero'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { availabilityOf } from '@/lib/availability'
import { getAllCourses, getExams, getFundedProjects, getProfession, getSamples } from '@/lib/cms'
import { examsOf } from '@/lib/exams'
import { currentYear } from '@/lib/format'
import {
  courseDocument,
  degreeCourses,
  degreeOrShared,
  degreeParam,
  degreeSample,
  documentWord,
  freeness,
  fundingProject,
  selectedDegree,
  sharedFormNumber,
  sharedScope,
} from '@/lib/profession-page'
import { aboutLayout, professionDegrees } from '@/lib/professions'
import { anchors, queryParams, routes, topicValues } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'
import type { Media } from '@/payload-types'
import styles from './page.module.css'
import landing from '@/styles/landing.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// A profession's page (Trello #27; Figma 575:5568 / 576:5146) at
// /professional-education/professions-and-specialty/<slug>, one tab per degree (?stepen=ii; the
// first degree without one). Hero, the degree's courses this year, the profession's long text
// beside its brochure, what graduates get around the sample of the document, the band of the
// project the courses are funded by, how to join (the steps and who can take part), and the
// profession's exams (hidden without any: the card's design comment of 04.12). Everything a visitor reads as a count, a year, a document or a total is
// computed from the CMS (src/lib/profession-page.ts); a section without content isn't shown.
// A profession switched off with «Остави страницата с бележка» keeps its page with the notice and
// no courses, out of search engines; one hidden isn't found.

type Params = PageProps<'/professional-education/professions-and-specialty/[slug]'>

const coursesAnchor = 'kursove'

/** What the page and its metadata share: the profession, the degree shown, its courses, the lead. */
async function professionView(slug: string, query: Record<string, string | string[] | undefined>) {
  const found = await getProfession(slug)
  if (!found) return null
  const { profession } = found
  const [allCourses, t] = await Promise.all([getAllCourses(), getTranslations('profession')])
  const paused = availabilityOf(profession) === 'paused'
  const allDegrees = professionDegrees(profession.degrees)
  const row = selectedDegree(profession, degreeParam(query[queryParams.degree]))
  const degree = row?.degree
  const courses = paused ? [] : degreeCourses(allCourses, profession.id, degree)
  const year = currentYear()
  const scope = sharedScope(courses)
  const free = freeness(courses)
  const lead = [
    degree ? t(`degreeName.${degree}`) : null,
    paused
      ? t('paused')
      : courses.length
        ? t('leadCourses', {
            year,
            count: courses.length,
            scope: scope ?? 'mixed',
            free: free ?? 'no',
          })
        : null,
  ]
    .filter(Boolean)
    .join(' ')
  const first = degree === allDegrees[0]
  const path = routes.profession(profession.slug ?? slug, first ? undefined : degree)
  return {
    ...found,
    t,
    paused,
    allDegrees,
    row,
    degree,
    first,
    courses,
    year,
    scope,
    free,
    lead,
    path,
  }
}

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const view = await professionView(slug, query)
  if (!view) return {}
  const { profession, t, degree, first, lead, path, paused } = view
  // A tab other than the first is its own page: its degree in the title, its address canonical.
  const metadata = await pageMetadata({
    title: first || !degree ? profession.name : t('degreeTitle', { name: profession.name, degree }),
    description: t('description', { name: profession.name, code: profession.code, lead }),
    path,
    meta: profession.meta,
  })
  return paused ? { ...metadata, robots: { index: false, follow: true } } : metadata
}

const media = (value: unknown) =>
  typeof value === 'object' && value !== null ? (value as Media) : null

export default async function ProfessionPage({ params, searchParams }: Params) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const view = await professionView(slug, query)
  if (!view) notFound()
  const { profession, brochure, t, allDegrees, row, degree, courses, year, free, lead } = view

  const [projects, samples, exams, tAbout] = await Promise.all([
    getFundedProjects(),
    getSamples(),
    getExams(),
    getTranslations('about'),
  ])
  const project = fundingProject(courses, projects)
  const sample = degreeSample(courses, samples)
  const form = sharedFormNumber(courses)
  const steps = degreeOrShared(profession, row, 'steps')
  const benefits = degreeOrShared(profession, row, 'benefits')
  const conditions = row?.entryRequirements ?? []
  const topic = profession.topic ?? null

  const kicker = t('kicker', {
    direction: `${profession.directionCode} ${profession.directionName}`,
    code: profession.code,
    degrees: allDegrees.join(` ${t('and')} `),
  })

  const tabs =
    allDegrees.length > 1 ? (
      <AudienceTabs
        label={t('degreeTabs')}
        scroll={false}
        tabs={allDegrees.map((value, i) => ({
          label: t('degreeTab', { degree: value }),
          href: routes.profession(profession.slug ?? slug, i === 0 ? undefined : value),
          current: value === degree,
        }))}
      />
    ) : null

  const scan = sample ? media(sample.scan) : null
  const document = courses[0] ? courseDocument(courses[0]) : null
  const samplePhoto =
    sample && scan?.url
      ? (() => {
          const caption = t('benefits.caption', {
            document: document ? documentWord(document) : sample.title,
            form: form ?? 'none',
            degree: degree ?? '',
          })
          const { props } = getImageProps({
            src: scan.url,
            width: scan.width ?? 264,
            height: scan.height ?? 360,
            sizes: '264px',
            alt: '',
          })
          return (
            <DocumentPhoto
              title={caption}
              image={{ src: props.src, srcSet: props.srcSet, sizes: props.sizes }}
              full={scan.url}
              alt={scan.alt}
              labels={{
                open: tAbout('document.open', { title: sample.title }),
                close: tAbout('document.close'),
              }}
            />
          )
        })()
      : null

  return (
    <>
      <ProfessionHero
        breadcrumb={[
          { label: t('breadcrumb'), href: routes.professions() },
          { label: profession.name },
        ]}
        kicker={kicker}
        name={profession.name}
        highlight={profession.highlight}
        tabs={tabs}
        lead={lead}
        topic={topic}
        bubble={
          courses.length
            ? { number: String(courses.length), label: t('bubble', { count: courses.length }) }
            : null
        }
        actions={
          <>
            <Button href={routes.contact(topicValues.course)}>{t('inquire')}</Button>
            {courses.length > 0 && (
              <Button href={`#${coursesAnchor}`} variant="link">
                {t('coursesLink', { year })}
              </Button>
            )}
          </>
        }
      />

      {/* Without courses in this degree the section stays, with the empty state (Trello #50). */}
      {degree && (
        <ProfessionCourses
          id={coursesAnchor}
          title={t('courses.title', { degree, year })}
          courses={courses}
          fullHours={row?.fullHours}
        />
      )}

      {(profession.longText || brochure?.url) && (
        <section
          className={[styles.about, landing.revealItems].join(' ')}
          aria-label={profession.name}
          // The layout is told, not counted: the reveal's hidden marker is a child too, so
          // `:only-child` never matched a lone brochure (Trello #49).
          data-layout={aboutLayout(Boolean(profession.longText), Boolean(brochure?.url))}
        >
          <RevealOnScroll />
          {profession.longText && <Notebook text={profession.longText} topic={topic} />}
          {brochure?.url && (
            <Brochure
              file={brochure}
              name={profession.name}
              topic={topic}
              alone={!profession.longText}
            />
          )}
        </section>
      )}

      {benefits.length > 0 && <BenefitsDiagram benefits={benefits} document={samplePhoto} />}

      {project && <FundingBand project={project} free={free !== null} />}

      {(steps.length > 0 || conditions.length > 0) && (
        <section
          id={anchors.professionJoin}
          className={[styles.section, landing.revealItems].join(' ')}
          aria-labelledby="join-title"
        >
          <RevealOnScroll />
          <SectionHeading title={t('join.title')} id="join-title" />
          <CardGrid columns={2} className={styles.cards}>
            {steps.length > 0 && (
              <IndexCard
                title={t('join.steps')}
                marker="number"
                items={steps.map((step) => ({ text: step.text }))}
                count={String(steps.length)}
                countLabel={t('join.stepsLabel', { count: steps.length })}
              />
            )}
            {conditions.length > 0 && (
              <IndexCard
                title={t('join.conditions')}
                marker="check"
                items={conditions.map((condition) => ({ text: condition.text }))}
                count={String(conditions.length)}
                countLabel={t('join.conditionsLabel', { count: conditions.length })}
              />
            )}
          </CardGrid>
        </section>
      )}

      {examsOf(exams, profession.id).length > 0 && (
        <section className={styles.section} aria-labelledby="exams-title">
          <SectionHeading title={t('exams.title')} lead={t('exams.lead')} id="exams-title" />
          <ExamsTable caption={t('exams.title')} profession={profession.id} />
        </section>
      )}

      <InquiryBand />
    </>
  )
}
