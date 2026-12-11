import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProfessionListing } from '@/components/listing/ProfessionListing'
import { devProfessionCourses, devProfessions } from '@/lib/dev-listing'

// «Професионално обучение» (Trello #67) with obviously fake professions and courses: the
// professions with a course as cards, the rest in the licensed list. Development only: served
// with DEV_PAGES=true.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Професионално обучение',
  robots: { index: false, follow: false },
}

export default function ProfessionListingDevPage() {
  if (process.env.DEV_PAGES !== 'true') notFound()
  return (
    <ProfessionListing
      courses={devProfessionCourses}
      professions={devProfessions}
      teacherProgrammes={3}
      hiddenPrograms={[]}
    />
  )
}
