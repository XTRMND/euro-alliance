import type { Metadata } from 'next'
import { getImageProps } from 'next/image'
import { getTranslations } from 'next-intl/server'
import { AboutHero } from '@/components/about/AboutHero'
import { AboutSubnav } from '@/components/about/AboutSubnav'
import { DocumentPhoto } from '@/components/about/DocumentPhoto'
import { HistoryTabs } from '@/components/about/HistoryTabs'
import { MilestonePicture } from '@/components/about/MilestonePicture'
import { StandardsBento } from '@/components/about/StandardsBento'
import { FigureCard } from '@/components/patterns/FigureCard'
import { FigureGrid } from '@/components/patterns/FigureGrid'
import { withHighlight } from '@/components/patterns/Highlight'
import { List } from '@/components/patterns/List'
import { Polaroid } from '@/components/patterns/Polaroid'
import { ProjectCard } from '@/components/patterns/ProjectCard'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { Tape } from '@/components/visuals/Tape'
import { aboutShown, historyYears, subnavSections } from '@/lib/about'
import { getAbout, getFundedProjects, getProgramLanguages } from '@/lib/cms'
import { projectFactsById } from '@/lib/project-facts'
import { hrefOf } from '@/lib/destinations'
import { aboutSections, routes } from '@/lib/routes'
import type { Document, Media } from '@/payload-types'
import styles from './page.module.css'
import { pageMetadata } from '@/lib/seo'

// About (190:2677 / 210:2395), from the `about` global: the hero, the subnav, then History, the
// figures, who we train, Standards, the licences, the documents after a course and Projects. An
// empty section isn't shown, nor its subnav item. Projects shows the first two published funded
// projects (current ones first, then the list's order; Trello #36, #37), each linking to itself on
// the Projects page, and «Виж всички проекти». «Екип» and e-learning are off the page (Trello
// #35); the global keeps the team's content for later. History is year tabs and Standards a
// bento grid (Trello #40).

export async function generateMetadata(): Promise<Metadata> {
  const about = await getAbout()
  return pageMetadata({
    title: about.hero?.title ?? '',
    description: about.hero?.lead,
    path: routes.about(),
    image: about.hero?.photo,
    meta: about.meta,
  })
}

const objects = <T,>(values: (number | T)[] | null | undefined) =>
  (values ?? []).filter((value): value is T => typeof value === 'object' && value !== null)

export default async function AboutPage() {
  const [about, projectCards, taught, t, tProjects] = await Promise.all([
    getAbout(),
    getFundedProjects(),
    getProgramLanguages(),
    getTranslations('about'),
    getTranslations('projects'),
  ])
  const { hero, history, figures, statement, standards, licences, documents, projects } = about
  const media = (value: unknown) => (typeof value === 'object' ? (value as Media | null) : null)

  const licenceDocs = objects<Document>(licences?.documents)
  // The licence and the first certificate (ISO) from «Лицензи», for the Standards tile.
  const tileScans = (['licence', 'certificate'] as const).flatMap((type) => {
    const scan = media(licenceDocs.find((doc) => doc.type === type)?.scan)
    return scan?.url ? [scan] : []
  })
  const years = historyYears(history?.items)
  const samples = objects<Document>(documents?.samples)
  const photos = (statement?.photos ?? []).flatMap((item) => {
    const photo = media(item.photo)
    return photo ? [{ photo, caption: item.caption }] : []
  })

  const shown = aboutShown(about, projectCards.length)
  // «Обучения» on a project's card is computed from its courses (Trello #27).
  const projectFacts = await projectFactsById(projectCards.slice(0, 2))
  const subnav = subnavSections
    .filter((key) => shown[key])
    .map((key) => ({ id: aboutSections[key], label: t(`subnav.${key}`) }))

  const document = (doc: Document, className?: string) => {
    const scan = media(doc.scan)
    if (!scan?.url) return null
    const { props } = getImageProps({
      src: scan.url,
      width: scan.width ?? 220,
      height: scan.height ?? 300,
      sizes: '220px',
      alt: '',
    })
    return (
      <DocumentPhoto
        key={doc.id}
        title={doc.title}
        image={{
          src: props.src,
          srcSet: props.srcSet,
          sizes: props.sizes,
          width: 220,
          height: 300,
        }}
        full={scan.url}
        alt={scan.alt}
        labels={{ open: t('document.open', { title: doc.title }), close: t('document.close') }}
        className={className}
      />
    )
  }

  const link = (value?: { label?: string | null; destination?: string | null } | null) => {
    const href = hrefOf(value?.destination)
    return href && value?.label ? { label: value.label, href } : null
  }
  const primary = link(hero?.primary)
  const secondary = link(hero?.secondary)

  return (
    <>
      <AboutHero
        breadcrumb={[{ label: t('breadcrumb') }]}
        kicker={hero?.kicker}
        title={hero?.title ?? t('breadcrumb')}
        highlight={hero?.highlight}
        lead={hero?.lead}
        photo={media(hero?.photo)}
        actions={
          <>
            {primary && <Button href={primary.href}>{primary.label}</Button>}
            {secondary && (
              <Button href={secondary.href} variant="link">
                {secondary.label}
              </Button>
            )}
          </>
        }
      />
      {subnav.length > 0 && <AboutSubnav label={t('subnav.label')} items={subnav} />}

      {shown.history && (
        <section
          id={aboutSections.history}
          className={[styles.section, styles.feature].join(' ')}
          aria-labelledby="about-history"
        >
          <SectionHeading
            id="about-history"
            kicker={history!.kicker}
            title={history!.heading!}
            highlight={history!.highlight}
            lead={history!.lead}
          />
          <HistoryTabs
            years={years.map(({ image, ...year }, i) => ({
              ...year,
              picture: image ? <MilestonePicture media={image} /> : undefined,
              position: t('history.position', { index: i + 1, count: years.length }),
            }))}
            labels={{
              tablist: t('history.tablist'),
              previous: t('history.previous'),
              next: t('history.next'),
            }}
          />
          {history!.closing && <p className={styles.closing}>{history!.closing}</p>}
        </section>
      )}

      {figures?.heading && (figures.items ?? []).length > 0 && (
        <section className={styles.section} aria-labelledby="about-figures">
          <SectionHeading id="about-figures" title={figures.heading} />
          <FigureGrid count={figures.items!.length}>
            {figures.items!.map((item, i) => (
              <FigureCard key={item.id ?? i} figure={item.figure} label={item.label} />
            ))}
          </FigureGrid>
        </section>
      )}

      {statement?.before && (
        <section className={[styles.section, styles.statement].join(' ')}>
          <div className={styles.statementText}>
            <h2 className={styles.statementTitle}>
              {withHighlight(
                [statement.before, statement.highlight, statement.after].filter(Boolean).join(' '),
                statement.highlight,
              )}
            </h2>
            {(statement.audiences ?? []).length > 0 && (
              <p className={styles.audiences}>
                {statement.audiences!.map((item) => item.text).join('  ·  ')}
              </p>
            )}
            {statement.note && <p className={styles.note}>{statement.note}</p>}
          </div>
          {photos.length > 0 && (
            <div className={styles.collage}>
              {photos.map((item, i) => (
                <Polaroid
                  key={i}
                  photo={item.photo}
                  caption={item.caption}
                  className={styles.polaroid}
                />
              ))}
              <Tape className={styles.collageTape} />
            </div>
          )}
        </section>
      )}

      {shown.standards && (
        <section
          id={aboutSections.standards}
          className={[styles.section, styles.feature].join(' ')}
          aria-labelledby="about-standards"
        >
          <SectionHeading
            id="about-standards"
            kicker={standards!.kicker}
            title={standards!.heading!}
            highlight={standards!.highlight}
            lead={standards!.lead}
          />
          <StandardsBento
            tiles={{
              ...standards!,
              programmes: {
                ...standards!.programmes,
                tags: (standards!.programmes?.tags ?? []).map((tag) => tag.text),
              },
            }}
            languages={taught}
            scans={tileScans}
            labels={{
              seats: (min, max) => t('standards.seats', { min, max }),
              yourLevel: t('standards.yourLevel'),
              discounts: t('standards.discounts'),
              instalments: [
                t('standards.instalments.first'),
                t('standards.instalments.second'),
                t('standards.instalments.third'),
              ],
            }}
          />
        </section>
      )}

      {shown.licences && (
        <section
          id={aboutSections.licences}
          className={styles.section}
          aria-labelledby="about-licences"
        >
          <SectionHeading
            id="about-licences"
            kicker={licences!.kicker}
            title={licences!.heading!}
            lead={licences!.lead}
          />
          <div className={styles.wall}>{licenceDocs.map((doc) => document(doc))}</div>
          {(licences!.links ?? []).length > 0 && (
            <div className={styles.links}>
              {licences!.links!.map((item, i) => {
                const target = link(item)
                return target ? (
                  <Button key={item.id ?? i} href={target.href} variant="link">
                    {target.label}
                  </Button>
                ) : null
              })}
            </div>
          )}
        </section>
      )}

      {shown.documents && (
        <section
          id={aboutSections.documents}
          className={[styles.section, styles.split].join(' ')}
          aria-labelledby="about-documents"
        >
          <div className={styles.splitText}>
            <SectionHeading
              id="about-documents"
              kicker={documents!.kicker}
              title={documents!.heading!}
            />
            <div>
              <List
                marker="number"
                items={documents!.items!.map((item) => ({ text: item.text }))}
              />
              {(documents!.fees?.text || documents!.fees?.duplicate || documents!.fees?.note) && (
                <div className={styles.fees}>
                  {documents!.fees.text && (
                    <p className={styles.feesText}>{documents!.fees.text}</p>
                  )}
                  {documents!.fees.duplicate && <p>{documents!.fees.duplicate}</p>}
                  {documents!.fees.note && (
                    <p className={styles.feesNote}>{documents!.fees.note}</p>
                  )}
                </div>
              )}
            </div>
          </div>
          {samples.length > 0 && (
            <div className={styles.fan}>{samples.map((doc) => document(doc, styles.fanItem))}</div>
          )}
        </section>
      )}

      {shown.projects && (
        <section
          id={aboutSections.projects}
          className={styles.section}
          aria-labelledby="about-projects"
        >
          <SectionHeading
            id="about-projects"
            kicker={projects!.kicker}
            title={projects!.heading!}
          />
          <div className={styles.projects}>
            {projectCards.slice(0, 2).map((project) => (
              <ProjectCard
                key={project.id}
                title={project.title}
                stage={project.stage}
                facts={projectFacts.get(project.id) ?? []}
                goals={(project.goals ?? []).map(({ goal }) => goal)}
                logoStrip={media(project.logoStrip)}
                more={
                  project.slug
                    ? { href: routes.projects(project.slug), project: project.slug }
                    : undefined
                }
              />
            ))}
          </div>
          <div className={styles.allProjects}>
            <Button href={routes.projects()} variant="secondary">
              {tProjects('all')}
            </Button>
          </div>
        </section>
      )}

      <InquiryBand />
    </>
  )
}
