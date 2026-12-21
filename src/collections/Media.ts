import { APIError, type CollectionBeforeOperationHook, type CollectionConfig } from 'payload'
import { anyone, isAdmin, isStaff } from '@/access'
import { revalidateCollection } from '@/hooks/revalidate'
import { keepSharedFile, mediaUsageEndpoint } from '@/hooks/shared-media'
import { regenerateTints, removeTints } from '@/hooks/tints'
import { mediaHeaders } from '@/lib/files'
import { sniffType } from '@/lib/inquiries'
import { missingFileIs404, uploadDirs } from '@/lib/media/storage'
import { inspectFile } from '@/lib/upload-checks'

export const mediaTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'application/pdf',
]

/**
 * A PDF in «Медия» is checked as one in «Файлове» is (security audit, Lows): one that runs a
 * script, carries a file or starts a program, or is also a web page, isn't stored.
 */
const checkMediaFile: CollectionBeforeOperationHook = ({ req, operation, args }) => {
  const file = req.file
  if (!file || (operation !== 'create' && operation !== 'update')) return args
  if (sniffType(file.data) !== 'application/pdf') return args
  const verdict = inspectFile('application/pdf', file.data)
  if (verdict === 'fileActivePdf')
    throw new APIError(
      'Този PDF съдържа скрипт, прикачен файл или команда за стартиране и не може да бъде публикуван. Запазете го наново като обикновен PDF («Печат → Запази като PDF») и опитайте пак.',
      400,
    )
  if (verdict !== 'ok') throw new APIError('Файлът не е PDF или е повреден.', 400)
  return args
}

// docs/cms-schema.md § 4. Photos get four duotone tints (media-tints). Logos are stored and served
// byte for byte as uploaded (EU publicity rules); the admin thumbnail is a separate file.
export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Файл', plural: 'Медия' },
  // No «Медия» menu item or library (docs/admin-redesign.md, decision 8): a file is uploaded, and
  // its alternative text filled in, from the photo field that uses it.
  admin: {
    hideAPIURL: true,
    hidden: true,
    useAsTitle: 'alt',
    defaultColumns: ['filename', 'alt', 'kind', 'altReviewed'],
  },
  access: { read: anyone, create: isStaff, update: isStaff, delete: isAdmin },
  upload: {
    staticDir: uploadDirs.media,
    handlers: [missingFileIs404('media')],
    // Pictures the site can draw and tint, and PDFs: not SVG, which can carry a script, nor a
    // format sharp can't read (security audit, Lows).
    mimeTypes: mediaTypes,
    modifyResponseHeaders: ({ headers }) => mediaHeaders(headers),
    imageSizes: [
      {
        name: 'thumbnail',
        width: 480,
        formatOptions: { format: 'webp', options: { quality: 80 } },
      },
    ],
    adminThumbnail: 'thumbnail',
  },
  endpoints: [mediaUsageEndpoint],
  hooks: {
    // A file used in more than one place keeps its file (src/hooks/shared-media.ts).
    beforeOperation: [keepSharedFile, checkMediaFile],
    // Pages that show a photo or logo read it with its tints, tagged with this collection.
    afterChange: [regenerateTints, revalidateCollection],
    afterDelete: [revalidateCollection],
    beforeDelete: [removeTints],
  },
  fields: [
    {
      // Where else the file is, and why it can't change here when it's shared.
      name: 'usage',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/edit/MediaUsage#MediaUsage' } },
    },
    {
      name: 'alt',
      type: 'text',
      label: 'Алтернативен текст',
      required: true,
      localized: true,
      admin: { description: 'Какво показва изображението, за хора, които не го виждат.' },
    },
    {
      name: 'altReviewed',
      type: 'checkbox',
      label: 'Текстът е проверен',
      defaultValue: true,
      admin: {
        description: 'Изключено, когато текстът е чернова от импорта.',
        // In a list: «Текстът е проверен» / «не е проверен», not «вярно» / «невярно».
        components: { Cell: '@/components/admin/ReviewedCell#ReviewedCell' },
      },
    },
    {
      name: 'kind',
      type: 'select',
      label: 'Вид',
      required: true,
      defaultValue: 'photo',
      options: [
        { label: 'Снимка', value: 'photo' },
        { label: 'Илюстрация', value: 'art' },
        { label: 'Сканиран документ', value: 'scan' },
        { label: 'Лого', value: 'logo' },
      ],
    },
    { name: 'credit', type: 'text', label: 'Автор', localized: true },
    {
      // A poster or a photo with a caption in it: cropped to the article banner's wide slot, the
      // text would be cut, so it shows only on cards (src/lib/media/slots.ts).
      name: 'textInImage',
      type: 'checkbox',
      label: 'Има текст в изображението',
      defaultValue: false,
      admin: {
        description:
          'Плакат или снимка с надпис: не се показва като широк банер в новина, където текстът би се изрязал.',
        condition: (data) => data?.kind === 'photo',
      },
    },
    {
      // The four tints of a photo, so a page gets them with the photo (DuotoneImage).
      name: 'tints',
      type: 'join',
      collection: 'media-tints',
      on: 'source',
      admin: { hidden: true },
    },
  ],
}
