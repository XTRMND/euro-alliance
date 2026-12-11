import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ProfessionListing } from '@/components/listing/ProfessionListing'
import {
  getAllCourses,
  getHiddenProgramDestinations,
  getProfessions,
  getTeacherProgrammes,
} from '@/lib/cms'
import { routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'

// «Професионално обучение» (236:3667 / 249:3659, Trello #67): the professions, where the old
// «Професии и специалности» page was (src/components/listing/ProfessionListing.tsx).

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('listing.professions')
  return pageMetadata({
    title: t('heading'),
    description: t('leadPlain'),
    path: routes.professions(),
  })
}

export default async function ProfessionsPage() {
  const [courses, professions, teacherProgrammes, hiddenPrograms] = await Promise.all([
    getAllCourses(),
    getProfessions(),
    getTeacherProgrammes(),
    getHiddenProgramDestinations(),
  ])
  return (
    <ProfessionListing
      courses={courses}
      professions={professions}
      teacherProgrammes={teacherProgrammes.length}
      hiddenPrograms={hiddenPrograms}
    />
  )
}
