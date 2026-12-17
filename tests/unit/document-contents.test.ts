import { describe, expect, it } from 'vitest'
import {
  inspectFile,
  partLimits,
  remote,
  safeLink,
  unsafeFields,
  unsafeOpenDocument,
  unsafeRelationships,
  zipEntries,
  zipEntryData,
} from '@/lib/upload-checks'
import { docx, docxType, odt, odtType, zip } from '../zip'

// Security audit M1 (17.12.2026): what a Word or OpenDocument file fetches or runs, read from
// its own text. Values are obviously fake.

const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const rel = (type: string, target: string, external = true) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/${type}" Target="${target}"${external ? ' TargetMode="External"' : ''}/></Relationships>`
const field = (code: string) =>
  `<w:document><w:body><w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve">${code}</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>x</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:body></w:document>`

describe('a link', () => {
  it('is a web page, an e-mail, a phone number or a place in the document', () => {
    for (const ok of [
      'https://example.test/a?b=1&amp;c=2',
      'http://example.test',
      'mailto:a@example.test',
      'tel:+359000',
      '#top',
      'other.docx',
    ])
      expect(safeLink(ok), ok).toBe(true)
  })

  it('isn’t a share, a file, or a scheme that starts a program, however it’s written', () => {
    for (const bad of [
      'file:///C:/Windows/System32/calc.exe',
      '\\\\host.example.test\\share\\a.docx',
      '//host.example.test/share',
      'ms-msdt:/id PCWDiagnostic',
      'search-ms:query=x',
      ' ms-msdt:x',
      'ms-\tmsdt:x',
    ])
      expect(safeLink(bad), bad).toBe(false)
  })
})

describe('a target on another computer', () => {
  it('is a share or an address, not a path on the disk that opens the file', () => {
    for (const far of [
      '\\\\host\\share\\t.dotm',
      '//host/t.dotm',
      'file://host/t.dotm',
      'file:////host/t',
      'https://example.test/t.dotm',
    ])
      expect(remote(far), far).toBe(true)
    for (const near of [
      'file:///C:/Users/a/Templates/t.dotx',
      'C:\\Users\\a\\t.dotx',
      '/Users/a/t.dotx',
      '../Templates/t.ott',
      'Pictures/a.png',
    ])
      expect(remote(near), near).toBe(false)
  })
})

describe('a Word file’s relationships', () => {
  it('keep links, pictures, a template on the sender’s disk and a chart’s workbook', () => {
    expect(unsafeRelationships(rel('hyperlink', 'https://example.test/'))).toBe(false)
    expect(unsafeRelationships(rel('image', 'media/image1.png', false))).toBe(false)
    expect(unsafeRelationships(rel('image', 'https://example.test/a.png'))).toBe(false)
    expect(
      unsafeRelationships(rel('attachedTemplate', 'file:///C:\\Users\\a\\Templates\\Firm.dotx')),
    ).toBe(false)
    expect(
      unsafeRelationships(rel('package', '../embeddings/Microsoft_Excel_Worksheet.xlsx', false)),
    ).toBe(false)
  })

  it('refuse a template, an object or a frame from elsewhere, and a link that runs something', () => {
    expect(unsafeRelationships(rel('attachedTemplate', 'https://example.test/t.dotm'))).toBe(true)
    expect(unsafeRelationships(rel('attachedTemplate', '\\\\host\\share\\t.dotm'))).toBe(true)
    // CVE-2022-30190's shape.
    expect(
      unsafeRelationships(
        rel('oleObject', 'mhtml:https://example.test/x.html!x-usc:https://example.test/x.html'),
      ),
    ).toBe(true)
    expect(unsafeRelationships(rel('frame', 'https://example.test/'))).toBe(true)
    expect(unsafeRelationships(rel('image', '\\\\host\\share\\a.png'))).toBe(true)
    expect(unsafeRelationships(rel('hyperlink', 'ms-msdt&#58;/id PCWDiagnostic'))).toBe(true)
    expect(unsafeRelationships(rel('hyperlink', 'file:///C:/a.exe'))).toBe(true)
  })

  it('refuse an object, a control or another format inside the file, wherever it’s kept', () => {
    expect(unsafeRelationships(rel('oleObject', 'embeddings/oleObject1.bin', false))).toBe(true)
    expect(unsafeRelationships(rel('oleObject', '../x/notes.png', false))).toBe(true)
    expect(unsafeRelationships(rel('control', 'activeX/activeX1.xml', false))).toBe(true)
    expect(unsafeRelationships(rel('aFChunk', 'afchunk.rtf', false))).toBe(true)
    expect(unsafeRelationships(rel('package', '../embeddings/Document.docm', false))).toBe(true)
  })

  it('read the attributes in any order and either quote', () => {
    const xml = `<Relationship TargetMode='External' Target='https://example.test/t.dotm' Id='rId9' Type='${ns}/attachedTemplate'/>`
    expect(unsafeRelationships(xml)).toBe(true)
  })
})

describe('a Word file’s fields', () => {
  it('keep page numbers, links, dates and web pictures', () => {
    expect(unsafeFields(field(' PAGE '))).toBe(false)
    expect(unsafeFields(field(' HYPERLINK "https://example.test/" '))).toBe(false)
    expect(unsafeFields(field(' HYPERLINK \\l "section-2" '))).toBe(false)
    expect(unsafeFields(field(' DATE \\@ "dd.MM.yyyy" '))).toBe(false)
    expect(
      unsafeFields(field(' INCLUDEPICTURE "https://example.test/a.png" \\* MERGEFORMATINET ')),
    ).toBe(false)
  })

  it('refuse DDE and fields that pull in a file, however they’re split or written', () => {
    expect(unsafeFields(field(' DDEAUTO c:\\\\windows\\\\system32\\\\cmd.exe "/k calc" '))).toBe(
      true,
    )
    expect(unsafeFields(field(' dde "a" "b" '))).toBe(true)
    expect(unsafeFields(field(' INCLUDETEXT "https://example.test/a.docx" '))).toBe(true)
    expect(unsafeFields(field(' INCLUDEPICTURE "\\\\\\\\host\\\\share\\\\a.png" '))).toBe(true)
    expect(unsafeFields(field(' HYPERLINK "file:///C:/a.exe" '))).toBe(true)
    // Split across runs, under another prefix, as a simple field, nested in another.
    const split =
      '<w:fldChar w:fldCharType="begin"/><w:instrText>DD</w:instrText><w:instrText>EAUTO x</w:instrText><w:fldChar w:fldCharType="end"/>'
    expect(unsafeFields(split)).toBe(true)
    expect(
      unsafeFields(
        '<x:fldChar x:fldCharType="begin"/><x:instrText>DDE a</x:instrText><x:fldChar x:fldCharType="end"/>',
      ),
    ).toBe(true)
    expect(unsafeFields('<w:fldSimple w:instr=" DDEAUTO a b "><w:r/></w:fldSimple>')).toBe(true)
    const nested =
      '<w:fldChar w:fldCharType="begin"/><w:instrText>IF 1 = 1 "</w:instrText><w:fldChar w:fldCharType="begin"/><w:instrText>INCLUDETEXT a</w:instrText><w:fldChar w:fldCharType="end"/><w:instrText>"</w:instrText><w:fldChar w:fldCharType="end"/>'
    expect(unsafeFields(nested)).toBe(true)
    expect(unsafeFields(field('&#68;DEAUTO x'))).toBe(true)
  })
})

describe('an OpenDocument part', () => {
  it('keeps links, its own pictures and objects, a web picture and a template on the disk', () => {
    expect(
      unsafeOpenDocument(
        '<text:a xlink:type="simple" xlink:href="https://example.test/">a</text:a>',
      ),
    ).toBe(false)
    expect(
      unsafeOpenDocument('<draw:image xlink:href="Pictures/a.png" xlink:type="simple"/>'),
    ).toBe(false)
    expect(unsafeOpenDocument('<draw:image xlink:href="https://example.test/a.png"/>')).toBe(false)
    expect(unsafeOpenDocument('<draw:object xlink:href="./Object 1" xlink:type="simple"/>')).toBe(
      false,
    )
    expect(
      unsafeOpenDocument('<meta:template xlink:href="../Templates/firm.ott" xlink:title="firm"/>'),
    ).toBe(false)
  })

  it('refuses macros, DDE, OLE objects, and what it reads from another computer', () => {
    expect(
      unsafeOpenDocument(
        '<office:event-listeners><script:event-listener/></office:event-listeners>',
      ),
    ).toBe(true)
    expect(
      unsafeOpenDocument(
        '<text:a xlink:href="vnd.sun.star.script:Standard.Module1.Main?language=Basic&amp;location=application">a</text:a>',
      ),
    ).toBe(true)
    expect(
      unsafeOpenDocument('<text:a xlink:href="macro:///Standard.Module1.Main">a</text:a>'),
    ).toBe(true)
    expect(
      unsafeOpenDocument('<text:dde-connection text:connection-name="a">x</text:dde-connection>'),
    ).toBe(true)
    expect(unsafeOpenDocument('<draw:object-ole xlink:href="./Object 1"/>')).toBe(true)
    expect(
      unsafeOpenDocument('<text:section-source xlink:href="https://example.test/a.odt"/>'),
    ).toBe(true)
    expect(unsafeOpenDocument('<draw:image xlink:href="\\\\host\\share\\a.png"/>')).toBe(true)
    expect(unsafeOpenDocument('<text:a xlink:href="file:///C:/a.exe">a</text:a>')).toBe(true)
    expect(unsafeOpenDocument('<meta:template xlink:href="https://example.test/t.ott"/>')).toBe(
      true,
    )
  })
})

describe('a whole file', () => {
  const unsafeDocx = (extra: Parameters<typeof docx>[0]) => inspectFile(docxType, docx(extra))

  it('is read in every text part, compressed as Word stores them', () => {
    expect(
      unsafeDocx([
        {
          name: 'word/_rels/document.xml.rels',
          data: rel('hyperlink', 'https://example.test/'),
          deflate: true,
        },
      ]),
    ).toBe('ok')
    expect(
      unsafeDocx([
        {
          name: 'word/_rels/settings.xml.rels',
          data: rel('attachedTemplate', 'https://example.test/t.dotm'),
          deflate: true,
        },
      ]),
    ).toBe('fileUnsafe')
    expect(
      unsafeDocx([{ name: 'word/footer1.xml', data: field('DDEAUTO a b'), deflate: true }]),
    ).toBe('fileUnsafe')
    // A main document kept outside word/, as _rels/.rels may name it.
    expect(unsafeDocx([{ name: 'x/main.xml', data: field('DDEAUTO a b') }])).toBe('fileUnsafe')
    expect(
      inspectFile(
        odtType,
        odt([{ name: 'styles.xml', data: '<text:dde-connection/>', deflate: true }]),
      ),
    ).toBe('fileUnsafe')
  })

  it('refuses ActiveX, objects of another program, two entries of one name', () => {
    expect(unsafeDocx([{ name: 'word/activeX/activeX1.bin' }])).toBe('fileUnsafe')
    expect(unsafeDocx([{ name: 'word/embeddings/oleObject1.bin' }])).toBe('fileUnsafe')
    expect(unsafeDocx([{ name: 'word/embeddings/Microsoft_Excel_Worksheet.xlsx' }])).toBe('ok')
    expect(unsafeDocx([{ name: 'word/document.xml', data: field('DDEAUTO a b') }])).toBe(
      'fileUnsafe',
    )
    expect(inspectFile(odtType, odt([{ name: 'Object 1' }]))).toBe('fileUnsafe')
  })

  it('unpacks no part past its limit, and refuses one that won’t unpack', () => {
    const big = docx([
      { name: 'word/styles.xml', data: ' '.repeat(partLimits.part + 1), deflate: true },
    ])
    expect(inspectFile(docxType, big)).toBe('fileUnsafe')
    const entry = zipEntries(big)!.find((e) => e.name === 'word/styles.xml')!
    expect(zipEntryData(big, entry, 1024)).toBe('tooLarge')
    const broken = zip([
      { name: '[Content_Types].xml' },
      { name: 'word/document.xml', data: 'abc' },
    ])
    // LZMA, in the directory's record of the entry.
    broken.writeUInt16LE(14, broken.lastIndexOf(Buffer.from('word/document.xml')) - 46 + 10)
    expect(inspectFile(docxType, broken)).toBe('fileType')
  })
})
