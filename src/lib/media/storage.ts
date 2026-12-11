import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { UploadConfig } from 'payload'

// Uploads live on a local volume (MEDIA_DIR; /app/media in Docker). Moving to S3-compatible
// storage means adding Payload's storage plugin in payload.config.ts and reading originals from
// the bucket in readUpload; nothing else touches the disk.

// A runtime data folder, not code: keep Turbopack from tracing the whole project into the build.
const root = path.resolve(/* turbopackIgnore: true */ process.env.MEDIA_DIR ?? 'media')

export const uploadDirs = {
  media: path.join(root, 'media'),
  tints: path.join(root, 'tints'),
  /** Translation documents from inquiries: private, served only to logged-in staff. */
  inquiries: path.join(root, 'inquiries'),
  /** Documents a text links to («Файлове»): public. */
  files: path.join(root, 'files'),
}

export function readUpload(dir: keyof typeof uploadDirs, filename: string): Promise<Buffer> {
  return readFile(path.join(uploadDirs[dir], filename))
}

type UploadHandler = NonNullable<UploadConfig['handlers']>[number]

/**
 * An upload handler that answers 404 for an address whose file isn't on the disk (a deleted
 * record's, or a mistyped one), where Payload answers 500 when the collection is public (it reads
 * the disk without looking the record up). Any other request falls through to Payload's own
 * serving, which also refuses a path outside the folder.
 */
export function missingFileIs404(dir: keyof typeof uploadDirs): UploadHandler {
  // Payload's type is `Promise<Response> | Promise<void>`; it checks `instanceof Response`.
  const handler = async (
    _req: Parameters<UploadHandler>[0],
    { params }: Parameters<UploadHandler>[1],
  ): Promise<Response | undefined> => {
    const folder = path.resolve(uploadDirs[dir])
    const file = path.resolve(folder, params.filename)
    if (!file.startsWith(folder + path.sep)) return
    try {
      if ((await stat(file)).isFile()) return
    } catch {
      // Not there: the 404 below.
    }
    return new Response('Not found', { status: 404 })
  }
  return handler as UploadHandler
}
