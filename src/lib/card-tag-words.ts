import { getTranslations } from 'next-intl/server'
import { getTeacherProgrammes } from '@/lib/cms'
import type { CardTag } from '@/lib/course-levels'

/**
 * The chosen second tags' words for these courses (courses.cardTag in messages/*.json). The
 * teachers' tag counts the published programmes, so «29 програми» can't go stale (v0.89.0); it
 * reads them only when one of the courses has that tag.
 */
export async function cardTagWords(
  courses: { cardTag?: CardTag | null }[],
): Promise<Partial<Record<CardTag, string>>> {
  const t = await getTranslations('courses.cardTag')
  const words: Partial<Record<CardTag, string>> = {
    groupAndIndividual: t('groupAndIndividual'),
    validation: t('validation'),
  }
  if (courses.some((course) => course.cardTag === 'teacherProgrammes'))
    words.teacherProgrammes = t('teacherProgrammes', {
      count: (await getTeacherProgrammes()).length,
    })
  return words
}
