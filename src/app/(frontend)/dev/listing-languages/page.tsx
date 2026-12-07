import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LanguageListing } from '@/components/listing/LanguageListing'
import { devLanguageCourses, devLanguages } from '@/lib/dev-listing'
import { devRoutes } from '@/lib/routes'

// «Езици» (Trello #39) with obviously fake courses: its tabs, chips and sort change the address of
// this page. Development only: served with DEV_PAGES=true (CI's database has no courses).

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Езици', robots: { index: false, follow: false } }

export default async function LanguageListingDevPage({
  searchParams,
}: PageProps<'/dev/listing-languages'>) {
  if (process.env.DEV_PAGES !== 'true') notFound()
  return (
    <LanguageListing
      courses={devLanguageCourses}
      taught={[...devLanguages]}
      params={await searchParams}
      path={devRoutes.listingLanguages}
      professions={[]}
    />
  )
}
