import type { About, Media } from '@/payload-types'
import { type AboutSection, aboutSections, routes } from './routes'

// Which of About's sections show (an empty one hides itself and its subnav item), shared by the
// About page and the Projects page, whose subnav links back to About's sections (Trello #37).

const filled = (values: unknown[] | null | undefined) =>
  (values ?? []).some((value) => typeof value === 'object' && value !== null)

export function aboutShown(about: About, projectCount: number): Record<AboutSection, boolean> {
  const { history, standards, licences, documents, projects } = about
  return {
    history: Boolean(history?.heading && history.items?.length),
    standards: Boolean(standards?.heading && standardsTiles(standards).length),
    licences: Boolean(licences?.heading && filled(licences.documents)),
    documents: Boolean(documents?.heading && documents.items?.length),
    projects: Boolean(projects?.heading && projectCount),
  }
}

export const subnavSections = ['history', 'standards', 'documents', 'projects'] as const

/** The subnav's items on the Projects page: About's sections, and «Проекти» this page. */
export function projectsSubnav(
  shown: Record<AboutSection, boolean>,
  label: (section: (typeof subnavSections)[number]) => string,
) {
  return subnavSections
    .filter((section) => section === 'projects' || shown[section])
    .map((section) => ({
      id: aboutSections[section],
      label: label(section),
      href: section === 'projects' ? routes.projects() : routes.about(section),
    }))
}

export const standardsTileNames = [
  'groups',
  'languages',
  'centres',
  'programmes',
  'licence',
  'approach',
  'payment',
] as const

/** The «Стандарти» tiles that show: those with a title or a figure (Trello #40). */
export function standardsTiles(standards: NonNullable<About['standards']>) {
  return standardsTileNames.filter((name) => {
    const tile = standards[name] as { title?: string | null; figure?: string | null } | undefined
    return Boolean(tile?.title || tile?.figure)
  })
}

/** «6–12» → 6 and 12: the seats taken and the seats at the table of the groups tile. */
export function seatRange(figure?: string | null): { min: number; max: number } | null {
  const match = figure?.match(/(\d+)\s*[–—-]\s*(\d+)/)
  if (!match) return null
  const [min, max] = [Number(match[1]), Number(match[2])]
  return min > 0 && max >= min && max <= 20 ? { min, max } : null
}

export type HistoryYearData = {
  year: string
  caption: string
  events: { title: string; text?: string | null }[]
  image: Media | null
}

/**
 * History's events grouped by year, in the order the years first appear (Trello #40): the
 * rail's caption is the year's titles, the picture the first one an event of the year has.
 */
export function historyYears(items: NonNullable<About['history']>['items']): HistoryYearData[] {
  const years = new Map<string, HistoryYearData>()
  for (const item of items ?? []) {
    const year = item.year.trim()
    if (!year) continue
    const entry = years.get(year) ?? { year, caption: '', events: [], image: null }
    entry.events.push({ title: item.title, text: item.text })
    if (!entry.image && typeof item.image === 'object' && item.image?.url) entry.image = item.image
    years.set(year, entry)
  }
  return [...years.values()].map((entry) => ({
    ...entry,
    caption: entry.events.map((event) => event.title).join(' · '),
  }))
}
