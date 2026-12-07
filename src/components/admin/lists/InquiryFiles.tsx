'use client'

import { useState } from 'react'
import { type Extracted, countCharacters, fileText, standardPages } from '@/lib/page-count'
import list from './list.module.css'
import styles from './inquiries.module.css'

// The files of an open inquiry, with «Преброй страниците» on a translation inquiry (Trello #18):
// the staff member's browser fetches each file (they're signed in) and counts it there, on demand.
// Nothing is parsed on the server and nothing is stored (the decision of 23.11.2026: files from
// strangers aren't opened on the server). 1800 characters with spaces are one standard page, shown
// with one decimal. PDF.js loads only here, only on the click, only for a PDF. A photo, a scan and
// an old .doc can't be counted, and the list says so.

type InquiryFile = { id: number; url: string; name: string; mimeType?: string | null }

type Count = { state: 'counting' } | { state: 'done'; result: Extracted; pages?: number }

const pagesLabel = (pages: number) =>
  `≈ ${pages.toLocaleString('bg-BG', { maximumFractionDigits: 1 })} стр.`

const reasons: Record<Extract<Extracted, { kind: 'uncountable' }>['reason'], string> = {
  image: 'снимка или сканиран документ',
  format: 'форматът не се брои (например стар .doc)',
  unreadable: 'файлът не се чете',
}

async function count(file: InquiryFile): Promise<Extracted> {
  try {
    const response = await fetch(file.url, { credentials: 'same-origin' })
    if (!response.ok) return { kind: 'uncountable', reason: 'unreadable' }
    const blob = await response.blob()
    const type = file.mimeType || blob.type
    const fetched = new File([blob], file.name, { type })
    if (type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const { pdfText } = await import('@/lib/pdf-text')
      return pdfText(fetched)
    }
    return fileText(fetched)
  } catch {
    return { kind: 'uncountable', reason: 'unreadable' }
  }
}

export function InquiryFiles({ files, countable }: { files: InquiryFile[]; countable: boolean }) {
  const [counts, setCounts] = useState<Record<number, Count>>({})
  const busy = Object.values(counts).some((entry) => entry.state === 'counting')
  const done = files.length > 0 && files.every((file) => counts[file.id]?.state === 'done')
  const total = files.reduce((sum, file) => {
    const entry = counts[file.id]
    return entry?.state === 'done' && entry.pages !== undefined ? sum + entry.pages : sum
  }, 0)
  const counted = files.filter((file) => {
    const entry = counts[file.id]
    return entry?.state === 'done' && entry.pages !== undefined
  }).length

  const uncounted = files.length - counted
  const skipped =
    uncounted === 0
      ? ''
      : uncounted === 1
        ? ', без 1 файл, който не се брои'
        : `, без ${uncounted} файла, които не се броят`

  const countAll = async () => {
    setCounts(Object.fromEntries(files.map((file) => [file.id, { state: 'counting' }])))
    // One at a time: a PDF's text takes memory, and the order of the results stays the list's.
    for (const file of files) {
      const result = await count(file)
      setCounts((current) => ({
        ...current,
        [file.id]: {
          state: 'done',
          result,
          pages: result.kind === 'text' ? standardPages(countCharacters(result.text)) : undefined,
        },
      }))
    }
  }

  if (!files.length) return <p className={list.muted}>Няма прикачени файлове.</p>

  return (
    <>
      <ul className={styles.files}>
        {files.map((file) => {
          const entry = counts[file.id]
          return (
            <li key={file.id}>
              <a href={file.url} download={file.name}>
                {file.name}
              </a>
              {entry?.state === 'counting' && <span className={styles.pages}>брои се…</span>}
              {entry?.state === 'done' &&
                (entry.pages !== undefined ? (
                  <span className={styles.pages} data-counted>
                    {pagesLabel(entry.pages)}
                  </span>
                ) : (
                  <span className={styles.pages}>
                    не може да се преброи:{' '}
                    {entry.result.kind === 'uncountable' && reasons[entry.result.reason]}
                  </span>
                ))}
            </li>
          )
        })}
      </ul>
      {countable && (
        <div className={styles.count}>
          <button type="button" className={list.secondary} onClick={countAll} disabled={busy}>
            Преброй страниците
          </button>
          <p role="status" className={styles.countNote}>
            {done &&
              (counted > 0
                ? `${files.length > 1 ? 'Общо ' : ''}${pagesLabel(Math.round(total * 10) / 10)} (по изходния текст)${skipped}. `
                : 'Нито един файл не може да се преброи. ')}
            {done &&
              'Стандартна страница са 1800 знака с интервалите; офертата обикновено е по готовия превод.'}
          </p>
        </div>
      )}
    </>
  )
}
