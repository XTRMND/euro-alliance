import type { CSSProperties } from 'react'
import { getTranslations } from 'next-intl/server'
import { NewsCard } from '@/components/cards/NewsCard'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { SwipeRow } from '@/components/patterns/SwipeRow'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Img } from '@/components/ui/Img'
import { DuotoneImage } from '@/components/visuals/DuotoneImage'
import { formatDateLong } from '@/lib/format'
import { bannerShows } from '@/lib/media/slots'
import { newsOutline, nodeText, readingMinutes, type LexicalBody } from '@/lib/news'
import { routes } from '@/lib/routes'
import type { Media, News } from '@/payload-types'
import landing from '@/styles/landing.module.css'
import { ArticleBody } from './ArticleBody'
import { ArticleContents } from './ArticleContents'
import { ArticleSidebar } from './ArticleSidebar'
import styles from './NewsArticle.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// A news article (183:2574 / 188:2385): the hero (breadcrumb, date chip, H1, then the cover), the
// contents rail, the text and the sidebar side by side from 1280px (the sidebar under the text
// from 1024, everything stacked below with the contents box), and «Още новини».
// Every cover shows at the top, as an article on Medium has its picture (the user, 11.12.2026):
// in Figma's wide banner, in its 30% tint, when it fills the banner and has no text in it
// (src/lib/media/slots.ts); otherwise whole, in its own shape, never enlarged, a poster or a card
// with text in it untinted so its text stays legible (not in Figma).
// Landing from «Prototype · Новина landing» (188:4957): the copy fades up; the cover, the likely
// LCP element, only rises.

type Card = Pick<News, 'id' | 'title' | 'slug' | 'date' | 'cover'>

type NewsArticleProps = {
  article: News
  latest: Card[]
  more: Card[]
  /** The article's absolute address, for sharing. */
  url: string
}

export async function NewsArticle({ article, latest, more, url }: NewsArticleProps) {
  const t = await getTranslations('news')
  const media = typeof article.cover === 'object' ? (article.cover as Media | null) : null
  const banner = media?.url && bannerShows(media) ? media : null
  const whole = media?.url && !banner ? media : null
  const outline = newsOutline(article.body as LexicalBody)
  const minutes = readingMinutes(
    article.lead,
    article.body ? nodeText((article.body as NonNullable<LexicalBody>).root) : null,
  )
  const textId = 'article-text'
  // With fewer than two headings there's no rail: the reading time sits beside the date, and the
  // text starts under the title (v0.92.2).
  const contents = outline.length > 1
  const readingTime = t('readingTime', { minutes })

  return (
    <>
      <div className={styles.hero}>
        <div className={[styles.heroCopy, landing.copy].join(' ')}>
          <Breadcrumb
            items={[
              { label: t('breadcrumb'), href: routes.news() },
              { label: article.shortTitle || article.title },
            ]}
            className={styles.breadcrumb}
          />
          <p className={styles.meta}>
            <time dateTime={article.date} className={styles.date}>
              {formatDateLong(article.date)}
            </time>
            {!contents && <span className={styles.readingTime}>{readingTime}</span>}
          </p>
        </div>
        <h1 className={[styles.title, landing.rise].join(' ')}>{article.title}</h1>
        {banner && (
          <div className={[styles.cover, landing.rise].join(' ')}>
            <DuotoneImage
              media={banner}
              tint="news"
              sizes="(min-width: 1440px) 1280px, 92vw"
              eager
            />
          </div>
        )}
        {whole && <WholeCover media={whole} />}
      </div>
      <div className={styles.layout} data-contents={contents ? undefined : 'none'}>
        {contents ? (
          <div className={styles.contents}>
            <ArticleContents
              items={outline}
              articleId={textId}
              labels={{ contents: t('contents'), readingTime }}
            />
          </div>
        ) : (
          <ArticleContents items={[]} articleId={textId} labels={{ contents: t('contents') }} />
        )}
        <ArticleBody
          id={textId}
          lead={article.lead}
          body={article.body}
          headingIds={outline.map((item) => item.id)}
        />
        <div className={styles.sidebar}>
          <ArticleSidebar latest={latest} url={url} />
        </div>
      </div>
      {more.length > 0 && (
        <section
          className={[styles.more, landing.revealItems].join(' ')}
          aria-labelledby="more-news"
        >
          <RevealOnScroll />
          <h2 id="more-news" className={styles.moreTitle}>
            {t('related')}
          </h2>
          <SwipeRow columns={3} itemWidth={280} gap={{ column: 32 }}>
            {more.map((news) => (
              <NewsCard
                key={news.id}
                news={news}
                tint="news"
                sizes="(min-width: 1024px) 405px, 280px"
              />
            ))}
          </SwipeRow>
        </section>
      )}
      <InquiryBand />
    </>
  )
}

/** A cover in its own shape: as wide as the page allows, no wider than its file, not too tall. */
function WholeCover({ media }: { media: Media }) {
  const width = media.width || 1200
  const height = media.height || 800
  const sizes = `(min-width: ${Math.ceil(width / 0.92)}px) ${width}px, 92vw`
  const shape = {
    '--cover-width': `${width}px`,
    '--cover-ratio': width / height,
    aspectRatio: `${width} / ${height}`,
  } as CSSProperties
  return (
    <div className={[styles.whole, landing.rise].join(' ')} style={shape}>
      {media.textInImage ? (
        <Img
          src={media.url as string}
          alt={media.alt}
          fill
          sizes={sizes}
          loading="eager"
          fetchPriority="high"
          preload
        />
      ) : (
        <DuotoneImage media={media} tint="news" sizes={sizes} eager />
      )}
    </div>
  )
}
