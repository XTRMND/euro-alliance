import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { NewsArticle } from '@/components/news/NewsArticle'
import { getNewsArticle, getNewsList, getSite } from '@/lib/cms'
import { newsAround } from '@/lib/news'
import { formatDateNumeric } from '@/lib/format'
import { routes } from '@/lib/routes'
import { pageMetadata } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { newsArticleLd } from '@/lib/structured-data'

// A news article (183:2574 / 188:2385). Unpublished or missing articles are a 404.

type Params = PageProps<'/news/[slug]'>

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = await getNewsArticle((await params).slug)
  if (!article) return {}
  const date = article.date ? formatDateNumeric(article.date) : undefined
  return pageMetadata({
    title: [article.title, date].filter(Boolean).join(' · '),
    description: [date, article.excerpt || article.lead || article.title]
      .filter(Boolean)
      .join(' · '),
    path: routes.newsArticle(article.slug ?? (await params).slug),
    image: article.cover,
    meta: article.meta,
    type: 'article',
  })
}

export default async function NewsArticlePage({ params }: Params) {
  const { slug } = await params
  const [article, all, organization] = await Promise.all([
    getNewsArticle(slug),
    getNewsList(),
    getSite(),
  ])
  if (!article) notFound()
  // The related articles as listed, with their covers' tints.
  const related = (article.related ?? [])
    .map((news) => all.find((item) => item.id === (typeof news === 'object' ? news.id : news)))
    .filter((news) => news !== undefined)
  const { latest, more } = newsAround(all, article, related)
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? ''

  return (
    <>
      <JsonLd data={newsArticleLd(article, organization)} />
      <NewsArticle
        article={article}
        latest={latest}
        more={more}
        url={`${site}${routes.newsArticle(slug)}`}
      />
    </>
  )
}
