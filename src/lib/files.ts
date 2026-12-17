import { randomBytes } from 'node:crypto'
import { downloadOnly } from './security-headers'

export { fileAddress } from './file-address'
export { activePdf } from './upload-checks'

// «Файлове» (src/collections/Files.ts): the documents a text may link to.

/** What may be uploaded: the types the upload checks know how to look into. */
export const fileTypes: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.oasis.opendocument.text': 'odt',
}

/** One file: as much as the contact wizard takes from a visitor. */
export const maxFileBytes = 20 * 1024 * 1024

const latin: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sht',
  ъ: 'a',
  ь: 'y',
  ю: 'yu',
  я: 'ya',
}

/**
 * The name a file is stored under: a readable part from the name it came with (Latin letters,
 * digits and dashes only), 32 random hex characters (128 bits, security audit, Lows; 8 until
 * v0.97.12), so an address can't be guessed from another,
 * and the extension of its checked type, never the one it came with («faktura.html» sent as a PDF
 * is stored as «faktura-….pdf»).
 */
export function storedFileName(
  original: string,
  type: string,
  random = randomBytes(16).toString('hex'),
): string {
  const base = original
    .replace(/^.*[/\\]/, '')
    .replace(/\.[^.]*$/, '')
    .toLowerCase()
    .replace(/[а-я]/g, (letter) => latin[letter] ?? '')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  return `${base || 'fayl'}-${random}.${fileTypes[type] ?? 'bin'}`
}

/**
 * How a photo, logo or PDF in «Медия» is served (security audit, Lows): a PDF as in «Файлове»;
 * a picture opened on its own runs nothing and loads nothing (one stored as SVG before the types
 * were narrowed, too). A page that shows it in an <img> isn't affected.
 */
export function mediaHeaders(headers: Headers): Headers {
  if (headers.get('Content-Type') === 'application/pdf') return fileHeaders(headers)
  headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
  headers.set('X-Content-Type-Options', 'nosniff')
  return headers
}

/**
 * How a file is served. A PDF opens in the browser's viewer, with nothing else allowed to load
 * and no page allowed to frame it; a Word or OpenDocument file is only ever a download.
 */
export function fileHeaders(headers: Headers): Headers {
  if (headers.get('Content-Type') !== 'application/pdf') {
    downloadOnly(headers)
    headers.set('Cache-Control', 'public, max-age=300')
    return headers
  }
  headers.set('Content-Disposition', 'inline')
  headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  headers.set('X-Content-Type-Options', 'nosniff')
  return headers
}
