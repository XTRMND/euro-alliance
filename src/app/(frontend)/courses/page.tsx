import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LanguageListing } from '@/components/listing/LanguageListing'
import { getAllCourses, getLanguagePages } from '@/lib/cms'
import { languageListingMove, legacyCategoryTarget } from '@/lib/listings'
import { routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'

// «Езикови курсове» (Trello #39; the languages since v0.99.0): at the old course listing's address
// (src/components/listing/LanguageListing.tsx). A link to another programme's category of the old
// «Всички курсове» goes to that programme's page; an old view of a language goes to its page, and
// «С ваучер» to «Обучение с ваучери».

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('listing.languages')
  // Every view of the listing points at the whole listing.
  return pageMetadata({ title: t('heading'), description: t('lead'), path: routes.courses() })
}

export default async function LanguageCoursesPage({ searchParams }: PageProps<'/courses'>) {
  const params = await searchParams
  const moved = legacyCategoryTarget(params)
  if (moved) permanentRedirect(moved)
  const [courses, pages] = await Promise.all([getAllCourses(), getLanguagePages()])
  const gone = languageListingMove(params, pages)
  if (gone) permanentRedirect(gone)
  return <LanguageListing courses={courses} pages={pages} params={params} />
}
