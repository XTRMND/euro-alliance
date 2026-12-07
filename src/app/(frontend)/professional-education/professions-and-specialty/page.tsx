import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ProfessionListing } from '@/components/listing/ProfessionListing'
import { getAllCourses, getProfessions } from '@/lib/cms'
import { routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'

// «Професии» (236:3667 / 249:3659, Trello #39): the listing of the professions' courses, where the
// old «Професии и специалности» page was (src/components/listing/ProfessionListing.tsx).

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('listing.professions')
  return pageMetadata({
    title: t('heading'),
    description: t('leadPlain'),
    path: routes.professions(),
  })
}

export default async function ProfessionCoursesPage({
  searchParams,
}: PageProps<'/professional-education/professions-and-specialty'>) {
  const [params, courses, professions] = await Promise.all([
    searchParams,
    getAllCourses(),
    getProfessions(),
  ])
  return <ProfessionListing courses={courses} professions={professions} params={params} />
}
