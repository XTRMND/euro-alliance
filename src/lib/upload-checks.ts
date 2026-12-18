// What a file sent with an inquiry really is, beyond its first bytes (src/lib/inquiries.ts
// `sniffType`). Nothing here runs the file: a ZIP's list of entries is read from its directory,
// an old Word file's from its own directory, and only a document's text parts are unpacked, each
// to a set size. The office opens these files, so a document that carries macros or another file
// is refused, and so is one that fetches something when it opens, an archive or an installer
// wearing a document's type, and a PDF that runs something or is also a web page.
import { inflateRawSync } from 'node:zlib'

export type FileVerdict = 'ok' | 'fileType' | 'fileUnsafe' | 'fileActivePdf'

const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const odt = 'application/vnd.oasis.opendocument.text'

/** An unpacked document larger than this, or this many times its file, is a decompression bomb. */
export const zipLimits = { entries: 5000, unpackedBytes: 500 * 1024 * 1024, ratio: 200 }

type ZipEntry = { name: string; method: number; offset: number; packed: number; unpacked: number }

const u16 = (bytes: Uint8Array, at: number) => bytes[at]! | (bytes[at + 1]! << 8)
const u32 = (bytes: Uint8Array, at: number) =>
  (bytes[at]! | (bytes[at + 1]! << 8) | (bytes[at + 2]! << 16) | (bytes[at + 3]! << 24)) >>> 0

const ascii = (bytes: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...bytes.subarray(from, to))

/**
 * The entries of a ZIP archive, from its central directory, without unpacking anything.
 * Undefined when the archive can't be read (cut short, ZIP64, more entries than the limit).
 */
export function zipEntries(bytes: Uint8Array): ZipEntry[] | undefined {
  // The end record is in the last 22 bytes, or before a comment of up to 64 KB.
  let end = -1
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 0xffff); at--) {
    if (u32(bytes, at) === 0x06054b50) {
      end = at
      break
    }
  }
  if (end < 0) return undefined
  const count = u16(bytes, end + 10)
  let at = u32(bytes, end + 16)
  if (count === 0xffff || at === 0xffffffff || count > zipLimits.entries) return undefined

  const entries: ZipEntry[] = []
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) return undefined
    const nameLength = u16(bytes, at + 28)
    const next = at + 46 + nameLength + u16(bytes, at + 30) + u16(bytes, at + 32)
    if (next > bytes.length) return undefined
    entries.push({
      name: ascii(bytes, at + 46, at + 46 + nameLength),
      method: u16(bytes, at + 10),
      offset: u32(bytes, at + 42),
      packed: u32(bytes, at + 20),
      unpacked: u32(bytes, at + 24),
    })
    at = next
  }
  return entries
}

/**
 * An entry's bytes, unpacked: undefined when they can't be read (cut short, a compression Word
 * doesn't use) and 'tooLarge' past `max`, before more than that is held.
 */
export function zipEntryData(
  bytes: Uint8Array,
  entry: ZipEntry,
  max: number,
): Buffer | 'tooLarge' | undefined {
  const at = entry.offset
  if (at + 30 > bytes.length || u32(bytes, at) !== 0x04034b50) return undefined
  const start = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28)
  if (start + entry.packed > bytes.length) return undefined
  const packed = Buffer.from(bytes.buffer, bytes.byteOffset + start, entry.packed)
  if (entry.method === 0) return entry.packed > max ? 'tooLarge' : packed
  if (entry.method !== 8) return undefined
  try {
    return inflateRawSync(packed, { maxOutputLength: max })
  } catch (error) {
    return (error as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'tooLarge' : undefined
  }
}

/** How much of a document's text parts is unpacked to read them, and of one part. */
export const partLimits = { part: 16 * 1024 * 1024, total: 64 * 1024 * 1024 }

/** XML's character references and named entities, as a reader decodes them. */
export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, name: string) => {
    const lower = name.toLowerCase()
    if (lower.startsWith('#')) {
      const code = lower[1] === 'x' ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10)
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[lower] ?? whole
  })
}

/** A target as Windows reads it: no spaces or control characters anywhere in it. */
const plain = (target: string) => target.replace(/[\u0000- \u007f]/g, '')

/**
 * A link that a click opens: a web page, an e-mail, a phone number, or a place in the document.
 * Not a file on the office's computer or network, nor a scheme that starts a program
 * (`ms-msdt:`, `search-ms:`), which Office passes to Windows.
 */
export function safeLink(target: string): boolean {
  const link = plain(target)
  if (/^(\\\\|\/\/)/.test(link)) return false
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(link)?.[1]?.toLowerCase()
  return scheme === undefined || ['http', 'https', 'mailto', 'tel'].includes(scheme)
}

/** A picture from a web page. */
const webPicture = (target: string) => /^https?:\/\/[^\\/]/i.test(plain(target))

/**
 * A target on another computer: a share (`\\host`, `//host`, `file://host`) or any address but a
 * path. A path (`C:\…`, `/Users/…`, `file:///…`, `../…`) reads the disk of whoever opens the
 * file, which holds nothing the sender put there; a share hands Windows' sign-in to its host.
 */
export function remote(target: string): boolean {
  const path = plain(target)
  if (/^(\\\\|\/\/)/.test(path)) return true
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(path)?.[1]?.toLowerCase()
  if (scheme === undefined || scheme.length === 1) return false
  return scheme !== 'file' || !/^file:\/\/\/(?![\\/])/i.test(path)
}

const attribute = (tag: string, name: string) => {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)
  return match ? decodeXml(match[1] ?? match[2] ?? '') : undefined
}

/** Relationships to a part that is code or another program's object, wherever it's kept. */
const activeParts = new Set([
  'oleobject',
  'control',
  'activexcontrolbinary',
  'vbaproject',
  'subdocument',
  'frame',
  'afchunk',
])

/**
 * A Word file's relationships: what its parts point at. Refused: an object of another program,
 * an ActiveX control, a frame or a sub-document (from the file or outside it; the way of
 * CVE-2022-30190), a part of another format pulled in whole (altChunk, HTML or RTF), a template
 * on another computer (the way templates bring macros; one on the sender's own disk, as every
 * file made from a company template names, stays), anything else outside the file but a link or
 * a picture, and a link that isn't a web page or e-mail. An embedded package only as a chart's
 * workbook (.xlsx).
 */
export function unsafeRelationships(xml: string): boolean {
  for (const [tag] of xml.matchAll(/<(?:[\w.-]+:)?Relationship\s[^>]*>/g)) {
    const type = (attribute(tag, 'Type') ?? '').split('/').pop()?.toLowerCase() ?? ''
    const target = attribute(tag, 'Target') ?? ''
    if (activeParts.has(type)) return true
    if (type === 'package' && !/\.xlsx$/i.test(plain(target))) return true
    if (attribute(tag, 'TargetMode')?.toLowerCase() !== 'external') continue
    if (type === 'hyperlink') {
      if (!safeLink(target)) return true
    } else if (type === 'image') {
      if (!webPicture(target) && remote(target)) return true
    } else if (type !== 'attachedtemplate' || remote(target)) return true
  }
  return false
}

/** Field codes that pull a file or a program's data in when the document opens or updates. */
const pulling = new Set(['INCLUDETEXT', 'INCLUDE', 'LINK', 'IMPORT', 'DDE', 'DDEAUTO'])

/** Whether a field code (the text between its braces) fetches or runs something. */
export function unsafeField(instruction: string): boolean {
  const code = decodeXml(instruction).trim()
  const keyword = (/^[^\s"]+/.exec(code)?.[0] ?? '').toUpperCase()
  if (pulling.has(keyword)) return true
  const rest = code.slice(keyword.length)
  const target = /"([^"]*)"/.exec(rest)?.[1] ?? /^\s*([^\s\\]\S*)/.exec(rest)?.[1] ?? ''
  // A picture from a web page (Word for Mac pastes them so) or a disk stays; from a share, no.
  if (keyword === 'INCLUDEPICTURE') {
    const path = target.replace(/\\\\/g, '\\')
    return !webPicture(path) && remote(path)
  }
  // A link to a place in the document (\l) has no target to check.
  if (keyword === 'HYPERLINK' && !/^\s*\\l\b/.test(rest)) return target !== '' && !safeLink(target)
  return false
}

/** Whether a WordprocessingML part has a field that fetches or runs something. */
export function unsafeFields(xml: string): boolean {
  const open: string[] = []
  const tokens =
    /<(?:[\w.-]+:)?fldChar\s[^>]*?fldCharType\s*=\s*["'](begin|separate|end)["'][^>]*>|<(?:[\w.-]+:)?instrText(?:\s[^>]*)?>([^<]*)<|<(?:[\w.-]+:)?fldSimple\b[^>]*?\s(?:[\w.-]+:)?instr\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  for (const [, char, text, simple, simpleQuoted] of xml.matchAll(tokens)) {
    if (char === 'begin') open.push('')
    else if (char === 'end') {
      if (unsafeField(open.pop() ?? '')) return true
    } else if (text !== undefined) {
      if (open.length) open[open.length - 1] += text
    } else if (unsafeField(simple ?? simpleQuoted ?? '')) return true
  }
  // A field left open at the end is read as it stands.
  return open.some(unsafeField)
}

/**
 * An OpenDocument part that runs or fetches something: a macro bound to an event or a link, a
 * DDE link, an embedded OLE object (an Office file inside), anything read from another computer
 * (a section, an object, a template, a form's address) but a web picture, or a link that isn't
 * a web page or e-mail.
 */
export function unsafeOpenDocument(xml: string): boolean {
  if (/vnd\.sun\.star\.script:|macro:/i.test(decodeXml(xml))) return true
  if (/<(?:[\w.-]+:)?(event-listeners|dde-source|dde-connection|dde-link|object-ole)\b/.test(xml))
    return true
  for (const [tag, element] of xml.matchAll(/<(?:[\w.-]+:)?([\w-]+)\s[^>]*\bhref\s*=[^>]*>/g)) {
    const href = attribute(tag, '[\\w.-]*:?href') ?? ''
    if (element === 'a') {
      if (!safeLink(href)) return true
    } else if (remote(href) && !(element === 'image' && webPicture(href))) return true
  }
  return false
}

/** The text parts read in a Word or OpenDocument file: every one, wherever it's kept. */
function textParts(
  declared: string,
  entries: ZipEntry[],
): { entry: ZipEntry; check: (xml: string) => boolean }[] {
  return entries.flatMap((entry) => {
    const name = entry.name.toLowerCase()
    if (declared === docx && name.endsWith('.rels')) return [{ entry, check: unsafeRelationships }]
    if (!name.endsWith('.xml')) return []
    return [{ entry, check: declared === docx ? unsafeFields : unsafeOpenDocument }]
  })
}

/** An OpenDocument file starts with a stored entry «mimetype» that holds its type. */
function odtMimetype(bytes: Uint8Array): string | undefined {
  if (u32(bytes, 0) !== 0x04034b50 || u16(bytes, 8) !== 0) return undefined
  const nameLength = u16(bytes, 26)
  if (ascii(bytes, 30, 30 + nameLength) !== 'mimetype') return undefined
  const start = 30 + nameLength + u16(bytes, 28)
  return ascii(bytes, start, start + Math.min(u32(bytes, 18), 100))
}

function zipDocument(declared: string, bytes: Uint8Array): FileVerdict {
  const entries = zipEntries(bytes)
  if (!entries) return 'fileType'
  const names = new Set(entries.map((entry) => entry.name))

  if (declared === docx) {
    if (!names.has('[Content_Types].xml') || !names.has('word/document.xml')) return 'fileType'
  } else if (declared === odt) {
    if (odtMimetype(bytes) !== odt || !names.has('content.xml')) return 'fileType'
  } else return 'fileType'

  // Two entries of one name: which one a reader takes is up to the reader (audit M1).
  if (new Set(entries.map((entry) => entry.name.toLowerCase())).size !== entries.length)
    return 'fileUnsafe'

  // Macros: a .docm saved as .docx, or an OpenDocument file with its Basic or script folders.
  // ActiveX controls and objects of another program (word/embeddings, «Object 1» in an
  // OpenDocument file) are files inside the file: refused too (audit M1), except the workbook
  // Word keeps behind each chart, an .xlsx, which has no macros by its type.
  const active = entries.some(
    ({ name }) =>
      /(^|\/)vbaProject\.bin$/i.test(name) ||
      /^(Basic|Scripts)\//.test(name) ||
      /\.(exe|dll|js|vbs|bat|cmd|ps1|scr)$/i.test(name) ||
      /^word\/activex\//i.test(name) ||
      (/^word\/embeddings\/[^/]/i.test(name) && !/\.xlsx$/i.test(name)) ||
      /^Object \d+$/.test(name),
  )
  if (active) return 'fileUnsafe'

  const unpacked = entries.reduce((sum, entry) => sum + entry.unpacked, 0)
  if (unpacked > zipLimits.unpackedBytes || unpacked > bytes.length * zipLimits.ratio)
    return 'fileUnsafe'

  // What its text says it fetches or runs (audit M1), each part unpacked to a set size.
  let read = 0
  for (const { entry, check } of textParts(declared, entries)) {
    const data = zipEntryData(bytes, entry, Math.min(partLimits.part, partLimits.total - read))
    if (data === 'tooLarge') return 'fileUnsafe'
    if (!data) return 'fileType'
    read += data.length
    if (check(data.toString('utf8'))) return 'fileUnsafe'
  }
  return 'ok'
}

/** Whether the bytes hold this name as UTF-16, as an old Office file writes its stream names. */
function hasStream(bytes: Uint8Array, name: string): boolean {
  const needle = Buffer.from(name, 'utf16le')
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).includes(needle)
}

/** An old Office file's directory entry: its name, its kind (1 a folder, 2 a stream, 5 the root). */
type CfbEntry = { name: string; type: number }

const endOfChain = 0xfffffffe

/**
 * The directory of an old Office file (the «Compound File» container), read by following its
 * sector chains: the root entry's class, which says which program wrote it, and every entry's
 * name and kind. Undefined when the bytes don't read as one. Nothing is unpacked.
 */
export function cfbDirectory(bytes: Uint8Array): { root: string; entries: CfbEntry[] } | undefined {
  const signature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
  if (bytes.length < 512 || !signature.every((byte, i) => bytes[i] === byte)) return undefined
  const shift = u16(bytes, 30)
  if (shift !== 9 && shift !== 12) return undefined
  const size = 1 << shift
  const sectors = Math.floor(bytes.length / size) - 1
  const at = (sector: number) => (sector + 1) * size
  const perSector = size / 4

  // The sectors that hold the allocation table: 109 in the header, the rest in a chain of its own.
  const fat: number[] = []
  for (let i = 0; i < 109; i++) {
    const sector = u32(bytes, 76 + 4 * i)
    if (sector < sectors) fat.push(sector)
  }
  for (
    let next = u32(bytes, 68), steps = 0;
    next < sectors && steps < sectors;
    next = u32(bytes, at(next) + size - 4), steps++
  ) {
    for (let i = 0; i < perSector - 1; i++) {
      const sector = u32(bytes, at(next) + 4 * i)
      if (sector < sectors) fat.push(sector)
    }
  }
  const following = (sector: number) => {
    const page = fat[Math.floor(sector / perSector)]
    return page === undefined ? endOfChain : u32(bytes, at(page) + 4 * (sector % perSector))
  }

  const entries: CfbEntry[] = []
  let root = ''
  const seen = new Set<number>()
  for (let sector = u32(bytes, 48); sector < sectors && !seen.has(sector);) {
    seen.add(sector)
    for (let offset = at(sector); offset < at(sector) + size; offset += 128) {
      const type = bytes[offset + 66]!
      if (type === 0) continue
      const length = Math.min(u16(bytes, offset + 64), 64)
      const name = Buffer.from(bytes.subarray(offset, offset + Math.max(length - 2, 0))).toString(
        'utf16le',
      )
      if (type === 5 && !entries.length)
        root = Buffer.from(bytes.subarray(offset + 80, offset + 96)).toString('hex')
      entries.push({ name, type })
      if (entries.length > zipLimits.entries) return undefined
    }
    sector = following(sector)
  }
  return entries[0]?.type === 5 ? { root, entries } : undefined
}

/**
 * The classes an old Word file's root may have: Word 97–2003, Word 6 and 95, and none (some
 * programs that write .doc leave it empty). Excel, PowerPoint, an installer each have their own.
 */
export const wordClasses = new Set([
  '0609020000000000c000000000000046',
  '0009020000000000c000000000000046',
  '00000000000000000000000000000000',
])

/**
 * An old .doc: the same container holds Excel files and installers, so its directory must be
 * Word's. Refused: macros, and a «Package» object (Ole10Native), which can carry any program.
 */
function oldWord(bytes: Uint8Array): FileVerdict {
  const directory = cfbDirectory(bytes)
  if (!directory || !wordClasses.has(directory.root)) return 'fileType'
  const names = directory.entries.map((entry) => entry.name)
  if (!directory.entries.some((entry) => entry.type === 2 && entry.name === 'WordDocument'))
    return 'fileType'
  // Every file with VBA has these; «Macros» is the folder Word keeps them in.
  if (names.some((name) => /^(_VBA_PROJECT(_CUR)?|Macros|VBA)$/i.test(name))) return 'fileUnsafe'
  if (hasStream(bytes, '_VBA_PROJECT')) return 'fileUnsafe'
  if (names.includes('\u0001Ole10Native')) return 'fileUnsafe'
  return 'ok'
}

/**
 * Whether a PDF can do something when it's opened: run a script, start a program, or carry
 * another file inside it. A search of the file's bytes for the names PDF gives these, also when
 * written with «#» codes. It doesn't open compressed parts of the file, so it catches the plain
 * cases, not a file built to hide them: that's a virus scanner's work (ClamAV, not installed).
 */
export function activePdf(bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    .toString('latin1')
    .replace(/#([0-9a-f]{2})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
  return /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia)(?![A-Za-z])/.test(text)
}

/**
 * A PDF that is also a web page or an HTML application: saved under another name, it would run as
 * one. A real PDF has no reason to hold these tags.
 */
export function htmlInPdf(bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('latin1')
  return /<(script|hta:application)\b/i.test(text)
}

function pdf(bytes: Uint8Array): FileVerdict {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (ascii(bytes, 0, 5) !== '%PDF-' || !buffer.includes('%%EOF')) return 'fileType'
  return activePdf(bytes) || htmlInPdf(bytes) ? 'fileActivePdf' : 'ok'
}

/**
 * A closer look at a file whose first bytes already match its declared type (`acceptedFile`).
 * Images aren't looked at here: they're decoded and written again before they're stored.
 */
export function inspectFile(declared: string, bytes: Uint8Array): FileVerdict {
  if (declared === 'application/pdf') return pdf(bytes)
  if (declared === 'application/msword') return oldWord(bytes)
  if (declared === docx || declared === odt) return zipDocument(declared, bytes)
  return 'ok'
}

/** The extension a stored file gets: from its checked type, never from the name it came with. */
export function storedExtension(type: string, types: Record<string, string>): string {
  return types[type] ?? 'bin'
}

/**
 * The types Payload may read a file as, for a list of accepted types. Payload reads an old Word
 * file as `application/x-cfb`, as any Compound File (an Excel file, an installer), and refused
 * every .doc until v0.97.11: our own check (`oldWord`) has already told a Word file from the rest
 * when Payload looks, and the file is stored with the type our check gave it.
 */
export const payloadTypes = (types: string[]) =>
  types.includes('application/msword') ? [...types, 'application/x-cfb'] : types
