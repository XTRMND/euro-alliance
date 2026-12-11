// Trello #28: courses and professions that aren't running, switched off without deleting them
// and apart from publishing. «Скрий» in the admin offers both ways (the user, 04.12.2026):
// - paused: the page stays at its address with «В момента не се провежда» and an inquiry, out of
//   every list, the search and the sitemap, with `noindex`;
// - hidden: gone from the site as if unpublished (its page is a 404, its old addresses stop
//   redirecting, links to it drop out), but still published in the admin.

export const availabilities = ['running', 'paused', 'hidden'] as const
export type Availability = (typeof availabilities)[number]

export const availabilityLabels: Record<Availability, string> = {
  running: 'Провежда се',
  paused: 'Не се провежда',
  hidden: 'Скрит',
}

/** The two ways of switching off, as the admin's dialog offers them. */
export const switchOffOptions: {
  value: Exclude<Availability, 'running'>
  label: string
  help: string
}[] = [
  {
    value: 'paused',
    label: 'Остави страницата с бележка',
    help: 'Страницата остава на адреса си с «В момента не се провежда» и бутон за запитване. Не се показва в списъците, търсенето и картата на сайта.',
  },
  {
    value: 'hidden',
    label: 'Скрий напълно',
    help: 'Изчезва от сайта, все едно не е публикуван: страницата му не се намира, а старите адреси и връзките към него спират да водят до него.',
  },
]

/**
 * What «Провежда се» can switch (Trello #28, #61): a course and a ЦПО profession in both ways; a
 * programme's page and a programme for teachers only altogether, since neither has a page of its
 * own to leave with a notice.
 */
export const switchables = ['courses', 'professions', 'programs', 'teacher-programmes'] as const
export type Switchable = (typeof switchables)[number]

export const isSwitchable = (value: unknown): value is Switchable =>
  typeof value === 'string' && (switchables as readonly string[]).includes(value)

const hideOnly: Switchable[] = ['programs', 'teacher-programmes']

/** The ways of switching off a kind of record offers. */
export const switchOffOptionsFor = (collection: Switchable) =>
  switchOffOptions.filter((option) => option.value === 'hidden' || !hideOnly.includes(collection))

/**
 * The programme pages that are a «profession» in the user's sense (10.12.2026): a page with its
 * own courses, which can be hidden once they all are. The other pages can't be hidden.
 */
export const hideablePrograms = ['teachers', 'computer', 'farmers'] as const
export type HideableProgram = (typeof hideablePrograms)[number]

export const isHideableProgram = (type: unknown): type is HideableProgram =>
  typeof type === 'string' && (hideablePrograms as readonly string[]).includes(type)

export const isAvailability = (value: unknown): value is Availability =>
  typeof value === 'string' && (availabilities as readonly string[]).includes(value)

/** A stored value as the site reads it: a record from before the switch is running. */
export const availabilityOf = (doc: { availability?: string | null }): Availability =>
  isAvailability(doc.availability) ? doc.availability : 'running'

/** In the site's lists, the search and the sitemap. */
export const isListed = (doc: { availability?: string | null }) => availabilityOf(doc) === 'running'
