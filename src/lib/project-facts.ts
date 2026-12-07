import { getTranslations } from 'next-intl/server'
import { getAllCourses, getProfessions } from '@/lib/cms'
import { projectTrainings, withTrainingsFact } from '@/lib/project-trainings'
import type { FundedProject } from '@/payload-types'

/**
 * A project's facts for its card, with «Обучения» computed from the running courses it funds
 * (Trello #27); a project without courses shows its facts as typed.
 */
export async function projectFacts(project: Pick<FundedProject, 'id' | 'facts'>) {
  const facts = (project.facts ?? []).map(({ label, value }) => ({ label, value }))
  const [courses, professions, t] = await Promise.all([
    getAllCourses(),
    getProfessions(),
    getTranslations('projectCard.trainings'),
  ])
  const line = projectTrainings(project, courses, professions)
    .map((training) =>
      [
        t(training.scope, { name: training.profession }),
        training.hours
          ? t('courses', {
              count: training.count,
              hours: new Intl.ListFormat('bg', { type: 'conjunction' }).format(
                training.hours.map(String),
              ),
            })
          : t('count', { count: training.count }),
      ].join(', '),
    )
    .join('; ')
  return withTrainingsFact(facts, t('label'), line || null)
}

/** The cards' facts for a list of projects, by project id. */
export async function projectFactsById(projects: Pick<FundedProject, 'id' | 'facts'>[]) {
  return new Map(
    await Promise.all(
      projects.map(async (project) => [project.id, await projectFacts(project)] as const),
    ),
  )
}
