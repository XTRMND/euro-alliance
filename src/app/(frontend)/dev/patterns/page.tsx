import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { HistoryJourney } from '@/components/about/HistoryJourney'
import { CalloutBand } from '@/components/patterns/CalloutBand'
import { CardGrid } from '@/components/patterns/CardGrid'
import { CountBubble } from '@/components/patterns/CountBubble'
import { DataTable } from '@/components/patterns/DataTable'
import { FigureCard } from '@/components/patterns/FigureCard'
import { FigureGrid } from '@/components/patterns/FigureGrid'
import { IndexCard } from '@/components/patterns/IndexCard'
import { List } from '@/components/patterns/List'
import { Polaroid } from '@/components/patterns/Polaroid'
import { ProjectCard } from '@/components/patterns/ProjectCard'
import { ProjectCarousel } from '@/components/projects/ProjectCarousel'
import { ProjectDetails, ProjectPhoto } from '@/components/projects/ProjectDetails'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { TornWindow } from '@/components/patterns/TornWindow'
import type { FundedProject, Media } from '@/payload-types'
import fixtureTint from './_fixtures/fixture-about.jpg'
import fixtureColour from './_fixtures/fixture-colour.jpg'
import styles from './page.module.css'

// The pattern components (PR 6) in their Figma variants. Development only: served with
// DEV_PAGES=true and never indexed. Copy is the Figma components' own; the photo is a generated
// test fixture, tinted by the real pipeline.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Шаблони',
  robots: { index: false, follow: false },
}

const fixturePhoto = {
  url: fixtureColour.src,
  width: fixtureColour.width,
  height: fixtureColour.height,
  alt: 'Тестова снимка',
  tints: { docs: [{ tint: 'about', url: fixtureTint.src }] },
} as unknown as Media

// A project's details with obviously fake values (CLAUDE.md § 3); the file addresses go nowhere.
const paragraph = (text: string) => ({
  type: 'paragraph',
  version: 1,
  direction: null,
  format: '',
  indent: 0,
  textFormat: 0,
  children: [{ type: 'text', version: 1, text, format: 0, style: '', mode: 'normal', detail: 0 }],
})
const testProject = {
  description: {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [paragraph('Тестов текст за проекта: какво се прави, за кого и с какъв резултат.')],
    },
  },
  documents: [
    {
      id: 'a',
      title: 'Тестов документ',
      file: {
        relationTo: 'files',
        value: { url: '/dev/patterns#a', mimeType: 'application/pdf', filesize: 245760 },
      },
    },
    {
      id: 'b',
      title: 'Друг тестов документ с по-дълго заглавие',
      file: {
        relationTo: 'media',
        value: { url: '/dev/patterns#b', mimeType: 'application/pdf', filesize: 1153434 },
      },
    },
  ],
  disclaimer: 'Тестов текст за публичност на програмата.',
} as unknown as FundedProject

const rows = ['Текст на реда', 'Текст на реда', 'Текст на реда', 'Текст на реда'].map((text) => ({
  text,
}))

type Exam = { kind: string; profession: string; part: string; date: string; place: string }

// Fake figures of every awkward shape: a range that can't break, a number with a space, words,
// and a label with a long word.
const longFigures = [
  ['1900', 'тестова година'],
  ['12', 'тестови офиса: Тест и Тест'],
  ['6–12', 'тестови лица в група'],
  ['2010-2016', '4000 тестови лица по тестова програма «Тестване»'],
  ['над 40 000', 'тестови удостоверения'],
  ['тестови хиляди', 'тестови деца и възрастни'],
  ['100%', 'тестови свидетелства за правоспособност'],
] as const

export default function PatternsPage() {
  if (process.env.DEV_PAGES !== 'true') notFound()

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Шаблони</h1>

      <section aria-label="Section heading" className={styles.section}>
        <SectionHeading
          kicker="Надзаглавие"
          title="Заглавие на секцията"
          highlight="секцията"
          lead="Въвеждащ текст в един-два реда."
        />
      </section>

      <section aria-label="List row" className={styles.section}>
        <CardGrid columns={3}>
          <List marker="number" items={rows} />
          <List marker="check" items={rows} />
          <List marker="box" items={rows} />
        </CardGrid>
      </section>

      <section aria-label="Index card" className={styles.section}>
        <CardGrid columns={2}>
          <IndexCard title="Заглавие" marker="number" items={rows} count="4" />
          <IndexCard title="Заглавие" marker="check" items={rows} count="B2" countLabel="Ниво" />
        </CardGrid>
      </section>

      <section aria-label="Figure card and Count bubble" className={styles.section}>
        <CardGrid columns={4}>
          <FigureCard figure="29" label="одобрени програми" />
          <FigureCard figure="20" label="професии" />
          <div className={styles.bubble}>
            <CountBubble number="B2" label="Ниво" />
          </div>
        </CardGrid>
      </section>

      <section aria-label="Figure row" className={styles.section}>
        <FigureGrid count={longFigures.length}>
          {longFigures.map(([figure, label]) => (
            <FigureCard key={figure} figure={figure} label={label} />
          ))}
        </FigureGrid>
      </section>

      <section aria-label="Callout band" className={styles.section}>
        <CalloutBand
          title="Безплатно с ваучер"
          text="Курсове по дигитални умения (DigComp), базово и средно ниво, с ваучер от Агенцията по заетостта."
          cta={{ label: 'Обучение с ваучери', href: '/dev/patterns' }}
        />
        <CalloutBand
          layout="stack"
          title="Безплатно с ваучер"
          text="Курсове по дигитални умения (DigComp), базово и средно ниво, с ваучер от Агенцията по заетостта."
          cta={{ label: 'Обучение с ваучери', href: '/dev/patterns' }}
        />
      </section>

      <section aria-label="Project card" className={styles.section}>
        <CardGrid columns={2}>
          <ProjectCard
            title="Подобряване на производствения капацитет"
            facts={[
              { label: 'Проект', value: '№ BG16RFPR001-1.004-1004' },
              { label: 'Договор', value: '23.05.2025 г.' },
              {
                label: 'Програма',
                value: '«Конкурентоспособност и иновации в предприятията» 2021–2027',
              },
              {
                label: 'Стойност',
                value: '175 958 лв, от които 131 968,51 лв безвъзмездно европейско финансиране',
              },
            ]}
            goals={[
              'Ново оборудване',
              'Производствен капацитет',
              'Ефективност на процесите',
              'По-нисък въглероден отпечатък',
            ]}
          />
          {/* Status and Details variants (564:381) with test values. */}
          <ProjectCard
            title="Тестов проект А"
            stage="finished"
            facts={[{ label: 'Проект', value: '№ TEST-0001' }]}
            // Longer than the card's line on a phone: it wraps inside the card (17.12.2026).
            goals={['Тестова цел', 'Тестова цел, по-дълга от реда на картата на телефон']}
            more={{ href: '/dev/patterns', project: 'test-a' }}
          />
          <ProjectCard
            title="Тестов проект Б"
            stage="current"
            facts={[{ label: 'Проект', value: '№ TEST-0002' }]}
            photo={<ProjectPhoto photo={fixturePhoto} />}
            details={<ProjectDetails project={testProject} />}
          />
        </CardGrid>
      </section>

      {/* The Projects page's carousel (600:6423) with four test cards: arrows and progress. */}
      <ProjectCarousel
        id="test-carousel"
        heading={
          <SectionHeading
            id="test-carousel-title"
            kicker="Тест"
            title="Тестови проекти"
            highlight="проекти"
          />
        }
        count="4 проекта"
        labels={{
          previous: 'Предишни проекти',
          next: 'Следващи проекти',
          progress: 'Показани проекти {from}–{to} от {total}',
        }}
        cards={[1, 2, 3, 4].map((n) => (
          <ProjectCard
            key={n}
            title={`Тестов проект ${n}`}
            stage="finished"
            facts={[{ label: 'Проект', value: `№ TEST-000${n}` }]}
            more={{ href: '/dev/patterns', project: `test-${n}` }}
          />
        ))}
      />

      <section aria-label="Polaroid and Torn window" className={styles.section}>
        <div className={styles.photos}>
          <Polaroid photo={fixturePhoto} caption="Тестов надпис" clearOnHover />
          <TornWindow photo={fixturePhoto} />
        </div>
      </section>

      <section aria-label="Data table" className={styles.section}>
        <DataTable<Exam>
          caption="Изпити"
          columns={[
            { key: 'kind', label: 'Вид изпит', width: '150px', cell: (r) => r.kind },
            { key: 'profession', label: 'Професия / специалност', cell: (r) => r.profession },
            { key: 'part', label: 'Теория / практика', width: '150px', cell: (r) => r.part },
            { key: 'date', label: 'Дата и час', width: '150px', cell: (r) => r.date },
            { key: 'place', label: 'Място', width: '140px', cell: (r) => r.place },
          ]}
          rows={[
            {
              kind: 'Тест А',
              profession: 'Тестова професия',
              part: 'Теория',
              date: '—',
              place: '—',
            },
          ]}
          rowKey={(r) => r.kind}
          empty={{
            title: 'В момента няма обявени изпити.',
            text: 'Новите дати се публикуват тук.',
          }}
        />
        <DataTable<Exam>
          caption="Изпити, празна таблица"
          columns={[
            { key: 'kind', label: 'Вид изпит', width: '150px', cell: (r) => r.kind },
            { key: 'profession', label: 'Професия / специалност', cell: (r) => r.profession },
          ]}
          rows={[]}
          rowKey={(r) => r.kind}
          empty={{
            title: 'В момента няма обявени изпити.',
            text: 'Новите дати се публикуват тук.',
          }}
        />
      </section>

      {/* About's History journey beyond the page's four milestones: six wrap onto a second row
          that runs back; a milestone without a sticker is a dot. Fake text. */}
      <section aria-label="History journey" className={styles.section}>
        <HistoryJourney
          stops={[
            {
              year: '2001',
              sticker: 'key',
              events: [{ title: 'Test milestone A', text: 'Text A' }],
            },
            { year: '2002', sticker: null, events: [{ title: 'Test milestone B' }] },
            {
              year: '2003',
              sticker: 'diploma',
              events: [
                { title: 'Test milestone C', text: 'Text C' },
                { title: 'Test milestone D', text: 'Text D' },
              ],
            },
            { year: '2004', sticker: 'medal', events: [{ title: 'Test milestone E' }] },
            { year: '2005', sticker: 'seedling', events: [{ title: 'Test milestone F' }] },
            {
              year: '2006',
              sticker: null,
              events: [{ title: 'Test milestone G', text: 'Text G' }],
            },
          ]}
        />
        <HistoryJourney
          stops={[
            { year: '2011', sticker: 'key', events: [{ title: 'Test milestone H' }] },
            { year: '2012', sticker: 'medal', events: [{ title: 'Test milestone I' }] },
            { year: '2013', sticker: null, events: [{ title: 'Test milestone J' }] },
            { year: '2014', sticker: 'pennant', events: [{ title: 'Test milestone K' }] },
          ]}
        />
      </section>
    </div>
  )
}
