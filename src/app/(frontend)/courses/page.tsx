import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LanguageListing } from '@/components/listing/LanguageListing'
import { getAllCourses, getProgramLanguages } from '@/lib/cms'
import { legacyCategoryTarget } from '@/lib/listings'
import { routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'

// «Езици» (80:880 / 116:557, Trello #39): the language courses' listing, at the old course
// listing's address (src/components/listing/LanguageListing.tsx). A link to another programme's
// category of the old «Всички курсове» goes to that programme's page.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('listing.languages')
  // Every view of the listing points at the whole listing.
  return pageMetadata({ title: t('heading'), description: t('lead'), path: routes.courses() })
}

export default async function LanguageCoursesPage({ searchParams }: PageProps<'/courses'>) {
  const params = await searchParams
  const moved = legacyCategoryTarget(params)
  if (moved) permanentRedirect(moved)
  const [courses, taught] = await Promise.all([getAllCourses(), getProgramLanguages()])
  return <LanguageListing courses={courses} taught={taught} params={params} />
}
