// A ZIP archive made in memory for tests, its entries stored without compression unless
// `deflate` (as Word stores them). `unpacked` lets a test claim a size the entry doesn't have, as
// a decompression bomb's directory does.
import { deflateRawSync } from 'node:zlib'

type Entry = { name: string; data?: string; unpacked?: number; deflate?: boolean }

export function zip(entries: Entry[], { comment = '' } = {}): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const { name, data = '', unpacked, deflate = false } of entries) {
    const raw = Buffer.from(data)
    const body = deflate ? deflateRawSync(raw) : raw
    const file = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(deflate ? 8 : 0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(unpacked ?? raw.length, 22)
    local.writeUInt16LE(file.length, 26)
    locals.push(local, file, body)

    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50, 0)
    record.writeUInt16LE(20, 4)
    record.writeUInt16LE(20, 6)
    record.writeUInt16LE(deflate ? 8 : 0, 10)
    record.writeUInt32LE(body.length, 20)
    record.writeUInt32LE(unpacked ?? raw.length, 24)
    record.writeUInt16LE(file.length, 28)
    record.writeUInt32LE(offset, 42)
    central.push(record, file)
    offset += 30 + file.length + body.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(Buffer.byteLength(comment), 20)
  return Buffer.concat([...locals, directory, end, Buffer.from(comment)])
}

export const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const odtType = 'application/vnd.oasis.opendocument.text'

export const docx = (extra: Entry[] = []) =>
  zip([
    { name: '[Content_Types].xml', data: '<Types/>' },
    { name: 'word/document.xml', data: '<w:document/>' },
    ...extra,
  ])

export const odt = (extra: Entry[] = []) =>
  zip([{ name: 'mimetype', data: odtType }, { name: 'content.xml', data: '<office/>' }, ...extra])

/** Old Office files' root classes, as their bytes are stored. */
export const cfbClasses = {
  word: '0609020000000000c000000000000046',
  excel: '2008020000000000c000000000000046',
  none: '00000000000000000000000000000000',
}

/**
 * An old Office file («Compound File», 512-byte sectors): the header, one sector of its
 * allocation table, then its directory, four entries a sector, chained. `loop` points the
 * directory's last sector back at itself.
 */
export function cfb(
  entries: { name: string; type?: number }[],
  { root = cfbClasses.none, loop = false } = {},
): Buffer {
  const all = [{ name: 'Root Entry', type: 5 }, ...entries.map((entry) => ({ type: 2, ...entry }))]
  const dirSectors = Math.ceil(all.length / 4)
  const header = Buffer.alloc(512)
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(header)
  header.writeUInt16LE(0x3e, 24)
  header.writeUInt16LE(3, 26)
  header.writeUInt16LE(0xfffe, 28)
  header.writeUInt16LE(9, 30)
  header.writeUInt16LE(6, 32)
  header.writeUInt32LE(1, 44)
  header.writeUInt32LE(1, 48)
  header.writeUInt32LE(4096, 56)
  header.writeUInt32LE(0xfffffffe, 60)
  header.writeUInt32LE(0xfffffffe, 68)
  for (let i = 0; i < 109; i++) header.writeUInt32LE(i === 0 ? 0 : 0xffffffff, 76 + 4 * i)
  const fat = Buffer.alloc(512, 0xff)
  fat.writeUInt32LE(0xfffffffd, 0)
  for (let i = 1; i <= dirSectors; i++)
    fat.writeUInt32LE(i < dirSectors ? i + 1 : loop ? i : 0xfffffffe, 4 * i)
  const directory = Buffer.alloc(dirSectors * 512)
  all.forEach((entry, i) => {
    const at = i * 128
    const name = Buffer.from(`${entry.name}\u0000`, 'utf16le')
    name.copy(directory, at, 0, Math.min(name.length, 64))
    directory.writeUInt16LE(Math.min(name.length, 64), at + 64)
    directory.writeUInt8(entry.type, at + 66)
    directory.writeUInt32LE(0xffffffff, at + 68)
    directory.writeUInt32LE(0xffffffff, at + 72)
    directory.writeUInt32LE(0xffffffff, at + 76)
    if (i === 0) Buffer.from(root, 'hex').copy(directory, at + 80)
    directory.writeUInt32LE(0xfffffffe, at + 116)
  })
  return Buffer.concat([header, fat, directory])
}

/** An old Office file with these streams and no class (as some programs write a .doc). */
export const oldOffice = (...streams: string[]) => cfb(streams.map((name) => ({ name })))
