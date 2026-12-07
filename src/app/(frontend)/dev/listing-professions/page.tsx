import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProfessionListing } from '@/components/listing/ProfessionListing'
import { devProfessionCourses, devProfessions } from '@/lib/dev-listing'
import { devRoutes } from '@/lib/routes'

// «Професии» (Trello #39) with obviously fake courses and professions: its tabs, chips and sort
// change the address of this page. Development only: served with DEV_PAGES=true.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Професии', robots: { index: false, follow: false } }

export default async function ProfessionListingDevPage({
  searchParams,
}: PageProps<'/dev/listing-professions'>) {
  if (process.env.DEV_PAGES !== 'true') notFound()
  return (
    <ProfessionListing
      courses={devProfessionCourses}
      professions={devProfessions}
      params={await searchParams}
      path={devRoutes.listingProfessions}
    />
  )
}
