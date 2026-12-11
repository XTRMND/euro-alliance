import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { getProgram, getTeacherProgrammes } from '@/lib/cms'
import type { Program } from '@/payload-types'
import { ProgramActions } from './ProgramActions'
import { ProgramHero } from './ProgramHero'
import { ProgramSections } from './ProgramSections'
import { loadUpcoming, UpcomingCourses } from './UpcomingCourses'
import { pageMetadata } from '@/lib/seo'
import { routes } from '@/lib/routes'
import { withComputedBubble, withCount } from '@/lib/programs'

// The page of a program that isn't a language (Vouchers 236:3391, Professions 236:3667, Teachers
// 237:3686, Farmers 237:3973, Computer courses 258:3937): the course-page hero, the program's
// upcoming courses and its sections. A missing or unpublished program is a 404. «Компютърно
// обучение» (895:1320, Trello #56) has its courses as Course cards under the programme's lead,
// then the wide notebook and the voucher steps in a browser window; its bubble still counts the
// programmes of the sticker shelf, which the page no longer shows. «Педагогически специалисти»
// (911:1515, Trello #57) is built the same way, with a chalkboard where that page has windows:
// Course cards, the wide notebook, the formats on a chalkboard and the sheet of the programmes
// for teachers, which its bubble counts.

type ProgramType = Exclude<Program['type'], 'language'>

const programPaths: Record<ProgramType, string> = {
  vocational: routes.professions(),
  vouchers: routes.vouchers(),
  teachers: routes.teachers(),
  farmers: routes.farmers(),
  computer: routes.computerCourses(),
  translations: routes.translations(),
}

/** The programmes for teachers, when the page lists them: the hero's bubble counts them. */
async function listedOn(program: Program): Promise<number> {
  return (program.sections ?? []).some((section) => section.blockType === 'teacherProgrammes')
    ? getTeacherProgrammes().then((programmes) => programmes.length)
    : 0
}

export async function programMetadata(type: ProgramType): Promise<Metadata> {
  const stored = await getProgram(type)
  if (!stored) return {}
  const program = withCount(stored, await listedOn(stored))
  return pageMetadata({
    title: program.hero.heading || program.title,
    description: program.hero.lead,
    path: programPaths[type],
    meta: program.meta,
  })
}

export async function ProgramPage({
  type,
  breadcrumb,
}: {
  type: ProgramType
  /** The crumbs between «Начало» and the page. */
  breadcrumb?: { label: string; href?: string }[]
}) {
  const stored = await getProgram(type)
  if (!stored) notFound()
  const [upcoming, t, listed] = await Promise.all([
    loadUpcoming(stored),
    getTranslations(),
    listedOn(stored),
  ])
  // «{брой}» in the texts is the bubble's number (src/lib/programs.ts).
  const program = withCount(stored, listed)

  // The two pages rebuilt on 10.12.2026 (Trello #56, #57): the wide notebook, and the dashed card
  // after any number of course cards that doesn't fill a row.
  const v2 = type === 'computer' || type === 'teachers'

  return (
    <>
      <ProgramHero
        program={withComputedBubble(program, listed)}
        breadcrumb={[...(breadcrumb ?? []), { label: t(`program.pages.${type}`) }]}
        actions={<ProgramActions program={program} upcoming={upcoming} />}
      />
      <UpcomingCourses program={program} upcoming={upcoming} fill={v2} />
      <ProgramSections
        sections={program.sections}
        sticker={program.hero.sticker}
        wideNotebook={v2}
      />
      <InquiryBand />
    </>
  )
}
