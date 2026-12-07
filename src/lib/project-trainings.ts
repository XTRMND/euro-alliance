import type { Course, FundedProject } from '@/payload-types'

// A funded project's «Обучения» line (Trello #27): computed from the courses the project funds and
// their professions, never typed: «част от професията «…», курсове от 150 и 50 учебни часа».

type FundedCourse = Pick<Course, 'fundedProject' | 'profession' | 'scope' | 'hours'>
type Named = { id: number; name: string }

export type Training = {
  profession: string
  /** Every course a part, every course the whole profession, or both kinds. */
  scope: 'part' | 'whole' | 'mixed'
  count: number
  /** The courses' hours in their order, each once; null while a course has none. */
  hours: number[] | null
}

const idOf = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** The project's courses by profession, in the order the courses come in. */
export function projectTrainings(
  project: Pick<FundedProject, 'id'>,
  courses: FundedCourse[],
  professions: Named[],
): Training[] {
  const byProfession = new Map<number, FundedCourse[]>()
  for (const course of courses) {
    const profession = idOf(course.profession)
    if (idOf(course.fundedProject) !== project.id || profession === null) continue
    byProfession.set(profession, [...(byProfession.get(profession) ?? []), course])
  }
  return [...byProfession].flatMap(([id, funded]) => {
    const name = professions.find((profession) => profession.id === id)?.name
    if (!name) return []
    const scopes = new Set(funded.map((course) => course.scope))
    const [only] = scopes
    const hours = funded.map((course) => course.hours?.total)
    return [
      {
        profession: name,
        scope: scopes.size === 1 && (only === 'part' || only === 'whole') ? only : 'mixed',
        count: funded.length,
        hours: hours.every((value): value is number => typeof value === 'number')
          ? [...new Set(hours)]
          : null,
      },
    ]
  })
}

type Fact = { label: string; value: string }

/**
 * The facts with the computed «Обучения» line: in place of a typed fact of that label, else third
 * (where the Project card has it), or last on a shorter list.
 */
export function withTrainingsFact(facts: Fact[], label: string, value: string | null): Fact[] {
  if (!value) return facts
  const same = (fact: Fact) =>
    fact.label.trim().toLocaleLowerCase('bg') === label.toLocaleLowerCase('bg')
  const typed = facts.findIndex(same)
  const rest = facts.filter((fact) => !same(fact))
  const at = typed === -1 ? Math.min(2, rest.length) : typed
  return [...rest.slice(0, at), { label, value }, ...rest.slice(at)]
}
