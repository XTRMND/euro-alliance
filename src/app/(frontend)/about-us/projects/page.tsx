import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { AboutSubnav } from '@/components/about/AboutSubnav'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { ProjectCard } from '@/components/patterns/ProjectCard'
import { ProjectCarousel } from '@/components/projects/ProjectCarousel'
import { ProjectDetails, ProjectPhoto } from '@/components/projects/ProjectDetails'
import { ProjectDialog } from '@/components/projects/ProjectDialog'
import { ProjectsHero } from '@/components/projects/ProjectsHero'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { aboutShown, projectsSubnav } from '@/lib/about'
import { getAbout, getFundedProjects } from '@/lib/cms'
import { projectFactsById } from '@/lib/project-facts'
import { anchors, queryParams, routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'
import type { FundedProject, Media } from '@/payload-types'

// The Projects page (567:5250 / 568:4867, Trello #37), at the old site's address
// (/About-us/Projects): the hero from the About global's «Проекти» tab, About's subnav with
// «Проекти» as this page, then every published funded project in two carousels, «Текущи» and
// «Приключили», each in the list's drag order. «Повече за проекта» opens the project's dialog
// (?proekt=<slug>); a carousel without projects isn't shown, nor the hero's button to it.

type Params = PageProps<'/about-us/projects'>

export async function generateMetadata(): Promise<Metadata> {
  const [about, t] = await Promise.all([getAbout(), getTranslations('projects')])
  const page = about.projects?.page
  return pageMetadata({
    title: page?.heading || t('breadcrumb'),
    description: page?.lead,
    path: routes.projects(),
  })
}

const media = (value: unknown) =>
  typeof value === 'object' && value !== null ? (value as Media) : null

type Facts = Awaited<ReturnType<typeof projectFactsById>>

const cardProps = (project: FundedProject, facts: Facts) => ({
  title: project.title,
  stage: project.stage,
  // «Обучения» is computed from the project's courses (Trello #27).
  facts: facts.get(project.id) ?? [],
  goals: (project.goals ?? []).map(({ goal }) => goal),
  logoStrip: media(project.logoStrip),
})

export default async function ProjectsPage({ searchParams }: Params) {
  const [about, projects, t, tAbout, tCard, query] = await Promise.all([
    getAbout(),
    getFundedProjects(),
    getTranslations('projects'),
    getTranslations('about'),
    getTranslations('projectCard'),
    searchParams,
  ])
  const page = about.projects?.page
  const facts = await projectFactsById(projects)
  const opened = query[queryParams.project]
  const withSlug = projects.filter((project) => project.slug)
  const groups = (['current', 'finished'] as const)
    .map((stage) => ({
      stage,
      id: stage === 'current' ? anchors.currentProjects : anchors.finishedProjects,
      projects: withSlug.filter((project) => (project.stage ?? 'current') === stage),
    }))
    .filter((group) => group.projects.length > 0)
  const subnav = projectsSubnav(aboutShown(about, projects.length), (section) =>
    tAbout(`subnav.${section}`),
  )

  return (
    <>
      <ProjectsHero
        breadcrumb={[
          { label: tAbout('breadcrumb'), href: routes.about() },
          { label: t('breadcrumb') },
        ]}
        kicker={page?.kicker}
        heading={page?.heading || t('breadcrumb')}
        highlight={page?.highlight}
        lead={page?.lead}
        bubble={
          withSlug.length
            ? { number: String(withSlug.length), label: t('bubble', { count: withSlug.length }) }
            : null
        }
        actions={groups.map((group, i) => (
          <Button key={group.id} href={`#${group.id}`} variant={i === 0 ? 'primary' : 'link'}>
            {t(`${group.stage}.title`)}
          </Button>
        ))}
      />
      <AboutSubnav label={tAbout('subnav.label')} items={subnav} current={subnav.at(-1)?.id} />

      {groups.map((group) => (
        <ProjectCarousel
          key={group.id}
          id={group.id}
          heading={
            <SectionHeading
              id={`${group.id}-title`}
              kicker={t(`${group.stage}.kicker`)}
              title={t(`${group.stage}.title`)}
              highlight={t(`${group.stage}.highlight`)}
            />
          }
          count={t('count', { count: group.projects.length })}
          labels={{ previous: t('previous'), next: t('next'), progress: t.raw('progress') }}
          cards={group.projects.map((project) => (
            <ProjectCard
              key={project.id}
              {...cardProps(project, facts)}
              more={{ href: routes.projects(project.slug!), project: project.slug! }}
            />
          ))}
        />
      ))}

      {withSlug.map((project) => (
        <ProjectDialog
          key={project.id}
          slug={project.slug!}
          initiallyOpen={opened === project.slug}
          titleId={`proekt-${project.id}`}
          closeLabel={tCard('close')}
        >
          <ProjectCard
            {...cardProps(project, facts)}
            headingLevel="h2"
            titleId={`proekt-${project.id}`}
            photo={<ProjectPhoto photo={media(project.photo)} />}
            details={<ProjectDetails project={project} />}
          />
        </ProjectDialog>
      ))}

      <InquiryBand />
    </>
  )
}
