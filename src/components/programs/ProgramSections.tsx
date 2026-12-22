import { RichText } from '@/components/richtext/RichText'
import { getTranslations } from 'next-intl/server'
import { projectFactsById } from '@/lib/project-facts'
import { LocationGrid } from '@/components/contact/LocationGrid'
import { CalloutBand } from '@/components/patterns/CalloutBand'
import { CardGrid } from '@/components/patterns/CardGrid'
import { FigureCard } from '@/components/patterns/FigureCard'
import { IndexCard } from '@/components/patterns/IndexCard'
import { ProjectCard } from '@/components/patterns/ProjectCard'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { SwipeRow } from '@/components/patterns/SwipeRow'
import { SendDocument } from '@/components/sections/SendDocument'
import { Button } from '@/components/ui/Button'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import {
  getContact,
  getProfessions,
  getTeacherProgrammes,
  getTranslationLanguages,
} from '@/lib/cms'
import { hrefOf } from '@/lib/destinations'
import { groupByDirection } from '@/lib/programs'
import { anchors } from '@/lib/routes'
import type { Certificate, FundedProject, Program, TextbookSystem } from '@/payload-types'
import { CertificateCard } from './CertificateCard'
import { ChecklistPanel } from './ChecklistPanel'
import { ExamsTable } from './ExamsTable'
import { FaqList } from './FaqList'
import { FeatureCard } from './FeatureCard'
import { IndexCardsGrid } from './IndexCardsGrid'
import { ProfessionsList } from './ProfessionsList'
import styles from './ProgramSections.module.css'
import { SystemCard, type SystemCardData } from './SystemCard'
import { TeacherProgrammesList } from './TeacherProgrammesList'
import { VoucherApplyButton } from './VoucherApplyButton'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import landing from '@/styles/landing.module.css'
import { PriceBand } from './PriceBand'
import { AboutSection } from '@/components/professions/AboutSection'
import { Notebook } from '@/components/professions/Notebook'
import { FormatsBoard } from './FormatsBoard'
import { StepsWindow } from './VoucherIsland'
import { LevelTestTicket, type LevelTestSlot } from '@/components/level-test/LevelTestTicket'
import { destinations } from '@/lib/destinations'
import { retargetLinks } from '@/lib/rich-text-links'

// A program page's sections, from its blocks (docs/cms-schema.md, Programs). Each is a paper
// section with its heading; a section with nothing to show isn't rendered. A section with an
// anchor takes it as its id (the hero's «Как да кандидатствате» links there); the certificates
// section is always `#sertifikati`, where the homepage's «Изпити и сертификати» card links.

type Section = NonNullable<Program['sections']>[number]

const tilts = [1.2, -0.8, 0.6, -1]
const objects = <T,>(values: (number | T)[] | null | undefined) =>
  (values ?? []).filter((value): value is T => typeof value === 'object' && value !== null)

function Head({
  section,
  id,
  className,
}: {
  section: { heading?: string | null; highlight?: string | null; lead?: string | null }
  id: string
  className?: string
}) {
  if (!section.heading) return null
  return (
    <SectionHeading
      id={id}
      title={section.heading}
      highlight={section.highlight}
      lead={section.lead}
      className={className}
    />
  )
}

/** The ЦПО professions; without any, no section. */
async function ProfessionsSection({ section, id }: { section: Section; id: string }) {
  const directions = groupByDirection(await getProfessions())
  if (directions.length === 0) return null
  return (
    <Wrap section={section} id={id}>
      {'heading' in section && <Head section={section} id={id} />}
      <ProfessionsList directions={directions} />
    </Wrap>
  )
}

/** The section's funded projects; «Обучения» on each card is computed from its courses (Trello #27). */
async function ProjectsSection({
  section,
  id,
}: {
  section: Extract<Section, { blockType: 'projects' }>
  id: string
}) {
  const projects = objects<FundedProject>(section.projects)
  if (projects.length === 0) return null
  const facts = await projectFactsById(projects)
  return (
    <Wrap section={section} id={id} className={styles.beside}>
      <Head section={section} id={id} />
      <div className={styles.projects}>
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            title={project.title}
            facts={facts.get(project.id) ?? []}
            goals={(project.goals ?? []).map(({ goal }) => goal)}
            logoStrip={typeof project.logoStrip === 'object' ? project.logoStrip : null}
          />
        ))}
      </div>
    </Wrap>
  )
}

/**
 * The programmes for pedagogical specialists on one sheet, under a centred heading (828:6361);
 * without any, no section.
 */
async function TeacherProgrammesSection({ section, id }: { section: Section; id: string }) {
  const programmes = await getTeacherProgrammes()
  if (programmes.length === 0) return null
  const heading = 'heading' in section ? section.heading : null
  return (
    <Wrap section={section} id={id} className={styles.centred}>
      {'heading' in section && <Head section={section} id={id} className={styles.centredHead} />}
      <TeacherProgrammesList programmes={programmes} labelledBy={heading ? id : undefined} />
    </Wrap>
  )
}

/** «Изпратете документ» on paper, with the languages of the Translation global. */
async function SendDocumentSection({ section, id }: { section: Section; id: string }) {
  if (section.blockType !== 'sendDocument') return null
  const languages = await getTranslationLanguages()
  return (
    <SendDocument
      id={id}
      anchor={section.anchor ?? undefined}
      tone="paper"
      artOnMobileOnly={section.dropzoneArt === 'mobile'}
      title={section.heading}
      lead={section.lead}
      steps={(section.steps ?? []).map((step) => step.text)}
      languages={languages}
      cta={section.buttonLabel ? { label: section.buttonLabel } : undefined}
    />
  )
}

/** The offices' Location cards from the Contact global; without any, no section. */
async function LocationsSection({ section, id }: { section: Section; id: string }) {
  const locations = (await getContact()).locations ?? []
  if (locations.length === 0) return null
  return (
    <Wrap section={section} id={id}>
      {'heading' in section && <Head section={section} id={id} />}
      <LocationGrid locations={locations} />
    </Wrap>
  )
}

/** A callout's button; one into the voucher inquiry reports its click. */
function calloutButton(
  cta: { label?: string | null; destination?: string | null } | null | undefined,
) {
  const href = hrefOf(cta?.destination)
  if (!href || !cta?.label) return { cta: null }
  return cta.destination === 'voucherInquiry'
    ? { action: <VoucherApplyButton href={href} label={cta.label} variant="accent" /> }
    : { cta: { label: cta.label, href } }
}

/** The section element: its anchor as the id, named by its heading. */
const stillBlocks: Section['blockType'][] = [
  'sendDocument',
  'teacherProgrammes',
  'exams',
  'richText',
]

/**
 * «Какво включва всяка тематика» and «Видове устни преводи» on Translations (800:584, Trello #48):
 * two Index cards of equal height, every row open (they were two accordions). The bubble counts
 * the rows; its label is known for the page's two lists, by their anchor, and a list without
 * one gets the count as a chip. The note sits at the card's foot, with the Translation sticker
 * when the card has the height for it.
 */
async function DescribedCards({
  columns,
}: {
  columns: NonNullable<Extract<Section, { blockType: 'faqColumns' }>['columns']>
}) {
  const t = await getTranslations('translationLists')
  const labels: Record<string, 'topics' | 'kinds'> = {
    [anchors.writtenTranslations]: 'topics',
    [anchors.interpreting]: 'kinds',
  }
  return (
    <section className={[styles.section, styles.describedCards, landing.revealItems].join(' ')}>
      <RevealOnScroll />
      {columns.map((column, i) => {
        const count = column.items?.length ?? 0
        const label = column.anchor ? labels[column.anchor] : undefined
        return (
          <IndexCard
            key={column.id ?? i}
            id={column.anchor ?? undefined}
            className={column.anchor ? styles.anchor : undefined}
            title={column.heading}
            headingLevel="h2"
            marker="number"
            count={String(count)}
            countLabel={label ? t(`count.${label}`, { count }) : undefined}
            rows={(column.items ?? []).map((item) => ({
              title: item.question,
              description: <RichText data={item.answer} disableContainer />,
            }))}
            note={column.note}
            sticker={<Sticker topic="translation" sizes="132px" />}
          />
        )
      })}
    </section>
  )
}

function Wrap({
  section,
  id,
  anchor,
  className,
  children,
}: {
  section: Section
  id: string
  anchor?: string
  className?: string
  children: React.ReactNode
}) {
  const target = anchor ?? ('anchor' in section ? section.anchor : null) ?? undefined
  const heading = 'heading' in section ? section.heading : null
  // Forms, tables and long texts stay still; every other section fades up as it comes into view.
  const still = stillBlocks.includes(section.blockType)
  return (
    <section
      id={target}
      className={[
        styles.section,
        target && styles.anchor,
        still ? '' : landing.revealItems,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={heading ? id : undefined}
    >
      {!still && <RevealOnScroll />}
      {children}
    </section>
  )
}

function SectionContent({
  section,
  index,
  sticker,
  wideNotebook,
  levelTest,
  ticket,
}: {
  section: Section
  index: number
  sticker?: StickerTopic | null
  wideNotebook: boolean
  /** The free test's ticket, under this section (the page's first systems section). */
  levelTest?: LevelTestSlot | null
  /** The page has the ticket: a text's link to the wizard's «Тест за ниво» leads to it instead. */
  ticket: boolean
}) {
  const id = `section-${index}`
  const text = <T,>(data: T): T =>
    ticket ? retargetLinks(data, destinations.levelTest.href, `#${anchors.levelTest}`) : data
  switch (section.blockType) {
    case 'features': {
      const items = section.items ?? []
      if (items.length === 0) return null
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <CardGrid columns={Math.min(Math.max(items.length, 2), 4) as 2 | 3 | 4}>
            {items.map((item, i) => (
              <FeatureCard key={item.id ?? i} index={i + 1} title={item.title} text={item.text} />
            ))}
          </CardGrid>
          {section.callout?.heading && (
            <CalloutBand
              title={section.callout.heading}
              text={section.callout.text}
              headingLevel="h3"
              {...calloutButton(section.callout.cta)}
            />
          )}
        </Wrap>
      )
    }
    case 'textbookSystems':
    case 'systemCards': {
      const cards: (SystemCardData & { id?: string | number | null })[] =
        section.blockType === 'textbookSystems'
          ? objects<TextbookSystem>(section.systems)
          : (section.cards ?? [])
      if (cards.length === 0) return null
      const href = hrefOf(section.link?.destination)
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <div className={styles.systems} data-count={Math.min(cards.length, 3)}>
            {cards.map((card, i) => (
              <SystemCard
                key={card.id ?? i}
                system={card}
                columns={section.columns === 'one' ? 'one' : 'two'}
              />
            ))}
          </div>
          {/* The free test's ticket takes the place of the section's text link (Trello #81). */}
          {section.blockType === 'textbookSystems' && levelTest ? (
            <LevelTestTicket tests={[levelTest]} source="programme" />
          ) : (
            href &&
            section.link?.label && (
              <Button href={href} variant="link" className={styles.after}>
                {section.link.label}
              </Button>
            )
          )}
        </Wrap>
      )
    }
    case 'certificates': {
      const certificates = objects<Certificate>(section.certificates)
      if (certificates.length === 0) return null
      return (
        <Wrap section={section} id={id} anchor={anchors.certificates}>
          <Head section={section} id={id} />
          {/* Four to a row; fewer share the row (БЕЛ's two exams, 299:4758). */}
          <SwipeRow
            columns={Math.min(4, Math.max(2, certificates.length)) as 2 | 3 | 4}
            itemWidth={260}
            gap={{ column: 28 }}
            focusable
            labelledBy={section.heading ? id : undefined}
            className={styles.certificates}
          >
            {certificates.map((certificate, i) => (
              <CertificateCard
                key={certificate.id}
                certificate={certificate}
                tilt={tilts[i % tilts.length]}
              />
            ))}
          </SwipeRow>
        </Wrap>
      )
    }
    case 'professions':
      return <ProfessionsSection section={section} id={id} />
    case 'indexCards': {
      const cards = (section.cards ?? []).filter((card) => (card.rows ?? []).length > 0)
      const checklist = (section.checklist?.items ?? []).map((item) => item.text)
      if (cards.length === 0 && checklist.length === 0) return null
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          {cards.length > 0 && <IndexCardsGrid cards={cards} />}
          {checklist.length > 0 && (
            <ChecklistPanel title={section.checklist?.title} items={checklist} />
          )}
        </Wrap>
      )
    }
    case 'projects':
      return <ProjectsSection section={section} id={id} />
    case 'sendDocument':
      return <SendDocumentSection section={section} id={id} />
    case 'priceFactors':
      return (
        <PriceBand
          id={id}
          anchor={section.anchor}
          heading={section.heading}
          highlight={section.highlight}
          lead={section.lead}
          items={section.items ?? []}
        />
      )
    case 'faqColumns': {
      const columns = (section.columns ?? []).filter((column) => (column.items ?? []).length > 0)
      if (columns.length === 0) return null
      return <DescribedCards columns={columns} />
    }
    case 'locations':
      return <LocationsSection section={section} id={id} />
    case 'teacherProgrammes':
      return <TeacherProgrammesSection section={section} id={id} />
    case 'exams':
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <ExamsTable caption={section.heading ?? ''} />
        </Wrap>
      )
    case 'faq': {
      const items = section.items ?? []
      if (items.length === 0) return null
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <FaqList
            items={items.map((item) => ({
              question: item.question,
              answer: <RichText data={text(item.answer)} disableContainer />,
            }))}
          />
        </Wrap>
      )
    }
    case 'figures': {
      const items = section.items ?? []
      if (items.length === 0) return null
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <CardGrid
            columns={Math.min(Math.max(items.length, 2), 4) as 2 | 3 | 4}
            className={styles.figures}
          >
            {items.map((item, i) => (
              <FigureCard key={item.id ?? i} figure={item.figure} label={item.label} />
            ))}
          </CardGrid>
          {section.note && <p className={styles.figuresNote}>{section.note}</p>}
        </Wrap>
      )
    }
    case 'callout':
      return (
        <section className={styles.section}>
          <CalloutBand
            title={section.heading}
            text={section.text}
            layout={section.layout === 'stack' ? 'stack' : 'row'}
            {...calloutButton(section.cta)}
          />
        </section>
      )
    case 'levels':
    case 'steps': {
      const items = section.items ?? []
      if (items.length === 0) return null
      const callout = section.blockType === 'steps' ? section.callout : null
      // «Стъпки» in a browser window on paper (909:1519, Trello #56): the voucher island.
      if (section.blockType === 'steps' && section.layout === 'window') {
        return <StepsWindow section={section} id={id} />
      }
      // «Стъпки» as rows on a chalkboard, on paper (912:1690, Trello #57): the callout's button is
      // its primary button.
      if (section.blockType === 'steps' && section.layout === 'board') {
        const button = calloutButton(callout?.cta)
        return (
          <FormatsBoard
            id={id}
            anchor={section.anchor}
            heading={section.heading}
            highlight={section.highlight}
            lead={section.lead}
            warning={{ title: callout?.heading, text: callout?.text }}
            steps={items.map((item) => ({ title: item.title ?? '', text: item.text }))}
            note={section.note}
            action={
              button.action ??
              (button.cta && <Button href={button.cta.href}>{button.cta.label}</Button>)
            }
          />
        )
      }
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          {callout?.heading && (
            <CalloutBand
              title={callout.heading}
              text={callout.text}
              headingLevel="h3"
              {...calloutButton(callout.cta)}
            />
          )}
          <ol className={styles.steps}>
            {items.map((item, i) => (
              <li key={item.id ?? i} className={styles.listItem}>
                <span className={styles.number}>
                  {section.blockType === 'levels' && 'level' in item ? item.level : i + 1}
                </span>
                <span>
                  {item.title && <strong className={styles.itemTitle}>{item.title}</strong>}
                  {item.text && <span className={styles.itemText}>{item.text}</span>}
                </span>
              </li>
            ))}
          </ol>
          {section.blockType === 'steps' && section.note && (
            <p className={styles.note}>{section.note}</p>
          )}
        </Wrap>
      )
    }
    case 'stickers':
      // «Програми по информационни технологии» left the page (the user, 10.12.2026, Trello #56:
      // it belongs inside the course pages, not designed yet). The section and its stickers stay
      // in the CMS, and the hero's bubble still counts them (`hiddenSections`, src/lib/programs.ts).
      return null
    case 'richText':
      if (!section.body) return null
      // The text on the notebook, alone and centred (818:6341) or as the wide sheet across the
      // page (902:1803, Trello #56: «Компютърно обучение»), with the
      // programme's sticker on its corner: the hero's, so the same meaning. Or the section's
      // own, with a meaning of its own (the teachers' books beside the hero's globe, 827:6621).
      if (section.layout === 'notebook') {
        return (
          <AboutSection
            labelledBy={id}
            wide={wideNotebook}
            notebook={
              <Notebook
                text={section.body}
                topic={section.sticker ?? sticker}
                headingId={id}
                wide={wideNotebook}
              />
            }
          />
        )
      }
      return (
        <Wrap section={section} id={id}>
          <Head section={section} id={id} />
          <div className={styles.prose}>
            <RichText data={text(section.body)} disableContainer />
          </div>
        </Wrap>
      )
    default:
      return null
  }
}

export function ProgramSections({
  sections,
  sticker,
  wideNotebook = false,
  levelTest = null,
}: {
  sections: Program['sections']
  /** The programme's sticker (its hero's), for a notebook's corner. */
  sticker?: StickerTopic | null
  /** A notebook section is the wide sheet across the page. */
  wideNotebook?: boolean
  /** The free entry-level test, on an adults' language page that has one. */
  levelTest?: LevelTestSlot | null
}) {
  // Under the first systems section only: the ticket has the page's one `#vhoden-test`.
  const systemsIndex = (sections ?? []).findIndex(
    (section) => section.blockType === 'textbookSystems',
  )
  return (
    <>
      {(sections ?? []).map((section, i) => (
        <SectionContent
          key={section.id ?? i}
          section={section}
          index={i}
          sticker={sticker}
          wideNotebook={wideNotebook}
          levelTest={i === systemsIndex ? levelTest : null}
          ticket={Boolean(levelTest) && systemsIndex >= 0}
        />
      ))}
    </>
  )
}
