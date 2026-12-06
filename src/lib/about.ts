import type { About } from '@/payload-types'
import { type AboutSection, aboutSections, routes } from './routes'

// Which of About's sections show (an empty one hides itself and its subnav item), shared by the
// About page and the Projects page, whose subnav links back to About's sections (Trello #37).

const filled = (values: unknown[] | null | undefined) =>
  (values ?? []).some((value) => typeof value === 'object' && value !== null)

export function aboutShown(about: About, projectCount: number): Record<AboutSection, boolean> {
  const { history, standards, licences, documents, projects } = about
  return {
    history: Boolean(history?.heading && history.items?.length),
    standards: Boolean(standards?.heading && standards.groups?.length),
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
