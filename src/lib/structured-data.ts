import type { SiteCourse } from './course-state'
import type { Media, News, Office, Site } from '@/payload-types'
import { currentGroups } from './course-state'
import { openingHoursSpecification } from './office-hours'
import { resolvePrice } from './price'
import { routes } from './routes'
import { siteUrl } from './seo'

// schema.org data for search engines (PR 22), only from what the CMS holds: a field that's empty
// is left out, never guessed.

const absolute = (path: string) => `${siteUrl()}${path}`

type Ld = Record<string, unknown>

/** Drops empty values, so a missing field leaves no trace. */
function compact<T extends Ld>(data: T): T {
  return Object.fromEntries(
    Object.entries(data).filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        value !== '' &&
        !(Array.isArray(value) && value.length === 0),
    ),
  ) as T
}

const school = (site: Site) => ({
  '@type': 'EducationalOrganization',
  '@id': absolute('/#organization'),
  name: site.name,
  url: absolute(routes.home()),
})

/** The school (EducationalOrganization), with each office's address, phones and emails. */
export function organizationLd(site: Site, offices: Office[]): Ld {
  return compact({
    '@context': 'https://schema.org',
    ...school(site),
    legalName: site.legalName,
    logo: absolute('/logos/euro-alliance.png'),
    foundingDate: site.foundedOn?.slice(0, 10),
    identifier: site.companyId
      ? { '@type': 'PropertyValue', propertyID: 'ЕИК', value: site.companyId }
      : undefined,
    sameAs: site.facebook ? [site.facebook] : undefined,
    location: offices.map((office) =>
      compact({
        '@type': 'Place',
        name: office.name,
        address: { '@type': 'PostalAddress', streetAddress: office.address, addressCountry: 'BG' },
        telephone: office.phones?.[0]?.number,
        email: office.emails?.[0]?.email,
        openingHoursSpecification: openingHoursSpecification(office.hours),
      }),
    ),
  })
}

/**
 * A course (Course), with one instance per upcoming or running group and the shown group's offer,
 * only where the CMS has them.
 */
export function courseLd(course: SiteCourse, today: string, site: Site): Ld {
  const groups = currentGroups(course, today).map(({ group }) => group)
  // The first current group with a price (its own, or the course's base price), else the base.
  const offer =
    groups.map((group) => resolvePrice(course.prices, group)).find(Boolean) ??
    resolvePrice(course.prices)
  return compact({
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.description,
    url: course.slug ? absolute(routes.course(course.slug)) : undefined,
    provider: school(site),
    isAccessibleForFree: course.free || undefined,
    hasCourseInstance: groups.length
      ? groups.map((group) => {
          const format = group.format ?? course.format
          const office = typeof group.office === 'object' ? group.office : null
          return compact({
            '@type': 'CourseInstance',
            courseMode: format === 'online' ? 'online' : format ? 'onsite' : undefined,
            startDate: group.start.slice(0, 10),
            endDate: group.end?.slice(0, 10),
            location: office
              ? { '@type': 'Place', name: office.name, address: office.address }
              : undefined,
          })
        })
      : undefined,
    offers: course.free
      ? { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'EUR' }
      : offer
        ? {
            '@type': 'Offer',
            category: 'Paid',
            price: offer.price,
            priceCurrency: offer.currency,
          }
        : undefined,
  })
}

/** Only describe complete grids, in visible card order. */
export function courseListLd(courses: SiteCourse[]): Ld | null {
  const urls = courses.flatMap((course) =>
    course.slug && course.description ? [absolute(routes.course(course.slug))] : [],
  )
  if (urls.length < 3 || urls.length !== courses.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: urls.map((url, i) => ({ '@type': 'ListItem', position: i + 1, url })),
  }
}

/** A news article (NewsArticle). */
export function newsArticleLd(article: News, site: Site): Ld {
  const cover = typeof article.cover === 'object' ? (article.cover as Media | null) : null
  return compact({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.title,
    description: article.excerpt,
    datePublished: article.date,
    dateModified: article.updatedAt,
    image: cover?.url ? [absolute(cover.url)] : undefined,
    url: article.slug ? absolute(routes.newsArticle(article.slug)) : undefined,
    author: school(site),
    publisher: school(site),
  })
}

/** A breadcrumb trail (BreadcrumbList); the current page has no link. */
export function breadcrumbLd(items: { label: string; href?: string }[]): Ld {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) =>
      compact({
        '@type': 'ListItem',
        position: i + 1,
        name: item.label,
        item: item.href ? absolute(item.href) : undefined,
      }),
    ),
  }
}
